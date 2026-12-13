// server.mjs — TikTok Affiliate Remotion Web Server
// Native Node.js Server with SSE, Direct Node Rendering, Video Streaming & Product Management

import http from 'node:http';
import https from 'node:https';
import fs from 'node:fs';
import crypto from 'node:crypto';
import path from 'node:path';
import { exec, execFile, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  loadConfig,
  listProducts,
  loadProduct,
  saveProduct,
  deleteProduct,
  validateProduct,
  getVideoDurationSec,
  listFrameProjects,
  loadFrameProject,
  saveFrameProject,
  deleteFrameProject,
} from './scripts/product-helper.mjs';
import os from 'os';
import { renderProductVariant, renderProductStill, renderProductCover, syncPublicToBundle, syncSingleFileToCachedBundle, getOrBuildBundle, makeCancelSignal, cleanupRemotionTemp, warmupRemotionBrowser, closeRemotionBrowser } from './render.mjs';
import { alignWhisperWithScript } from './scripts/align-captions.mjs';
import { detectBestCoverFrame } from './scripts/smart-cover-frame.mjs';
import {
  DEFAULT_AI_BASE_URL,
  DEFAULT_AI_MODEL,
  DEFAULT_LINK_IN_BIO_CATEGORIES,
  maskApiKey,
  buildFrameTextOnlyPrompt,
  normalizeBioCategory,
  inferBioCategoryFromProduct,
  applyBioCategoryToCaption,
  sanitizeCaptionGeneralHashtags,
  applyVideoNoToCaption,
  enforceShopeeCaptionLimit,
  generateFrameAiCopy,
} from './scripts/frame-ai-helper.mjs';
import Tiktok from '@tobyg74/tiktok-api-dl';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const config = loadConfig();

// Pratinjau langsung: antrean render satu-per-satu + cache hasil (maks 24 frame terakhir).
const LIVE_CACHE_MAX = 24;
const liveCache = new Map();
let liveChain = Promise.resolve();
const PORT = parseInt(process.env.PORT || config.webPort || '3100', 10);
const PUBLIC_DIR = path.join(__dirname, 'public');
const UPLOAD_HISTORY_PATH = path.join(__dirname, 'config', 'upload-history.json');
function loadUploadHistory() {
  try {
    if (!fs.existsSync(UPLOAD_HISTORY_PATH)) return {};
    const raw = fs.readFileSync(UPLOAD_HISTORY_PATH, 'utf-8');
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveUploadHistoryEntry(filename, entry) {
  if (!filename) return;
  try {
    const dir = path.dirname(UPLOAD_HISTORY_PATH);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    const history = loadUploadHistory();
    history[filename] = {
      ...(history[filename] || {}),
      ...entry,
      uploadedAt: entry.uploadedAt || new Date().toISOString()
    };
    fs.writeFileSync(UPLOAD_HISTORY_PATH, JSON.stringify(history, null, 2), 'utf-8');
  } catch (err) {
    console.warn('[UPLOAD HISTORY] Gagal menyimpan riwayat:', err.message);
  }
}

function removeUploadHistoryEntry(filename) {
  if (!filename) return;
  try {
    const history = loadUploadHistory();
    const baseName = path.basename(String(filename));
    let removed = false;
    for (const key of [filename, baseName]) {
      if (Object.prototype.hasOwnProperty.call(history, key)) {
        delete history[key];
        removed = true;
      }
    }
    if (removed) {
      fs.writeFileSync(UPLOAD_HISTORY_PATH, JSON.stringify(history, null, 2), 'utf-8');
    }
  } catch (err) {
    console.warn('[UPLOAD HISTORY] Gagal menghapus entri riwayat:', err.message);
  }
}

async function unlinkFileWithRetry(filePath, retries = 5, delayMs = 150) {
  let lastErr = null;
  for (let attempt = 0; attempt < retries; attempt++) {
    try {
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
      return;
    } catch (err) {
      lastErr = err;
      if (err && (err.code === 'EBUSY' || err.code === 'EPERM' || err.code === 'EACCES') && attempt < retries - 1) {
        await new Promise(r => setTimeout(r, delayMs * (attempt + 1)));
        continue;
      }
      throw err;
    }
  }
  if (lastErr) throw lastErr;
}

function syncBundlePublic() {
  getOrBuildBundle().then(b => syncPublicToBundle(b)).catch(() => { });
}

function safeReplaceFile(src, dest) {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      fs.copyFileSync(src, dest);
      try { if (fs.existsSync(src)) fs.unlinkSync(src); } catch (_) { }
      return true;
    } catch (_) {
      try {
        fs.renameSync(src, dest);
        return true;
      } catch (_) { }
    }
    if (attempt < 2) {
      const start = Date.now();
      while (Date.now() - start < 100) { }
    }
  }
  return false;
}

const broadcastSSE = broadcast;

function resolvePublicFilePath(rel) {
  const rawRel = String(rel || '').replace(/\\/g, '/').replace(/^(\.\.\/)+/, '');
  const normalized = path.normalize(rawRel).replace(/^(\.\.[\/\\])+/, '');
  let targetPath = path.resolve(PUBLIC_DIR, normalized);
  if (!targetPath.startsWith(PUBLIC_DIR)) {
    throw new Error('Akses di luar folder public ditolak');
  }
  const hasExplicitSubfolder = rawRel.includes('/');
  if (!fs.existsSync(targetPath) && !hasExplicitSubfolder) {
    const baseName = path.basename(normalized);
    const fallback = path.resolve(PUBLIC_DIR, baseName);
    if (fallback.startsWith(PUBLIC_DIR) && fs.existsSync(fallback)) {
      targetPath = fallback;
    } else {
      function searchDir(dir) {
        if (!fs.existsSync(dir)) return null;
        const entries = fs.readdirSync(dir, { withFileTypes: true });
        for (const entry of entries) {
          const full = path.join(dir, entry.name);
          if (entry.isDirectory()) {
            const found = searchDir(full);
            if (found) return found;
          } else if (entry.name.toLowerCase() === baseName.toLowerCase()) {
            return full;
          }
        }
        return null;
      }
      const foundInSub = searchDir(PUBLIC_DIR);
      if (foundInSub) {
        targetPath = foundInSub;
      }
    }
  }
  return targetPath;
}
const OUT_DIR = path.join(__dirname, 'out');
const OUT_FRAME_DIR = path.join(OUT_DIR, 'video-bingkai');
const WEB_DIR = path.join(__dirname, 'web');
const PRODUCTS_DIR = path.join(__dirname, 'products');
const FRAME_PROJECTS_DIR = path.join(__dirname, 'products-frame');
const FRAME_STUDIO_PUBLIC_DIR = path.join(PUBLIC_DIR, 'frame-studio');
const FRAME_BACKGROUNDS_DIR = path.join(PUBLIC_DIR, 'frame-backgrounds');

// Ensure essential directories exist
for (const dir of [PUBLIC_DIR, OUT_DIR, OUT_FRAME_DIR, WEB_DIR, PRODUCTS_DIR, FRAME_PROJECTS_DIR, FRAME_STUDIO_PUBLIC_DIR, FRAME_BACKGROUNDS_DIR]) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

function normalizeOutRelPath(relPath) {
  const clean = String(relPath || '').replace(/\\/g, '/').replace(/^\/+/, '');
  const parts = clean.split('/').filter(Boolean);
  if (parts.length === 0) return '';
  if (parts.length === 1) return path.basename(parts[0]);
  if (parts.length === 2 && parts[0] === 'video-bingkai') {
    return `video-bingkai/${path.basename(parts[1])}`;
  }
  return path.basename(parts[parts.length - 1]);
}

function resolveOutFilePath(relPath) {
  const norm = normalizeOutRelPath(relPath);
  if (!norm) return '';
  const resolved = path.resolve(OUT_DIR, norm);
  if (!resolved.startsWith(path.resolve(OUT_DIR))) return '';
  return resolved;
}

function encodeOutUrlPath(relPath) {
  return String(relPath || '').split('/').map(encodeURIComponent).join('/');
}

function cleanupOrphanedRenderFiles() {
  for (const dir of [OUT_DIR, OUT_FRAME_DIR]) {
    try {
      if (!fs.existsSync(dir)) continue;
      const files = fs.readdirSync(dir);
      for (const f of files) {
        if (f.includes('.remotion-in-progress')) {
          try { fs.unlinkSync(path.join(dir, f)); } catch (_) { }
        }
      }
    } catch (_) { }
  }
}
cleanupOrphanedRenderFiles();

// Global Render State
const renderState = {
  runId: 0,
  jobSeq: 0,
  isRendering: false,
  cancelled: false,
  cancelToken: null,
  cancelFn: null,
  activeJob: null,
  queue: [],
  activeProduct: null,
  activeVariant: 'v1',
  fps: config.defaultFps || 60,
  currentProgress: {
    step: 'Idle',
    frame: 0,
    totalFrames: 0,
    percent: 0,
    eta: '-',
  },
  lastOutputs: [],
  lastError: null,
  logs: [],
};

// Connected SSE clients
const sseClients = new Set();

function broadcast(event, data) {
  const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const client of sseClients) {
    try {
      client.write(payload, err => {
        if (err) sseClients.delete(client);
      });
    } catch {
      sseClients.delete(client);
    }
  }
}

function appendLog(line) {
  renderState.logs.push(line);
  if (renderState.logs.length > 500) renderState.logs.shift();
  broadcast('log', { text: line, timestamp: Date.now() });
}

function serializeRenderJob(job) {
  if (!job) return null;
  return {
    jobId: job.jobId,
    productId: job.productId || '',
    productName: job.resolvedTitle || job.product?.name || job.productId || 'Video',
    studioMode: job.studioMode || 'storyboard',
    target: job.target || 'v1',
    fps: job.fps || 30,
    quality: job.quality || 'balanced',
    queuedAt: job.queuedAt || '',
  };
}

function serializeRenderQueueState() {
  return {
    isRendering: renderState.isRendering,
    activeJob: serializeRenderJob(renderState.activeJob),
    queue: (renderState.queue || []).map(serializeRenderJob),
  };
}

function broadcastRenderQueue() {
  broadcast('render_queue', serializeRenderQueueState());
}

function processNextRenderJob() {
  if (renderState.isRendering) return;
  if (!Array.isArray(renderState.queue) || renderState.queue.length === 0) return;
  const nextJob = renderState.queue.shift();
  if (!nextJob) return;
  startRenderJob(nextJob);
}

function startRenderJob(job) {
  const myRunId = ++renderState.runId;
  renderState.isRendering = true;
  renderState.cancelled = false;
  renderState.activeJob = job;
  renderState.activeProduct = job.resolvedTitle;
  renderState.activeVariant = job.target || 'v1';
  renderState.fps = parseInt(job.fps || '60', 10);
  renderState.lastOutputs = [];
  renderState.lastError = null;
  renderState.currentProgress = {
    step: 'Mempersiapkan Bundle & Props',
    frame: 0,
    totalFrames: 0,
    percent: 0,
    eta: 'Menghitung...',
  };

  broadcast('status', {
    isRendering: true,
    cancelled: false,
    ...serializeRenderQueueState(),
    ...renderState.currentProgress,
  });
  broadcastRenderQueue();

  // Run render in background asynchronously (dilindungi myRunId agar cancel + re-render tidak saling menimpa)
  (async () => {
    try {
      const variantsToRender = job.target === 'all'
        ? Object.keys(job.product.variants || {})
        : (job.target === '2' ? ['v2'] : (job.target === '1' ? ['v1'] : [job.target || 'v1']));

      const renderedOutputs = [];
      for (const vk of variantsToRender) {
        if (renderState.runId !== myRunId || !renderState.isRendering || renderState.cancelled) break;
        appendLog(`[RENDER] Memulai rendering varian ${vk} untuk ${job.resolvedTitle}...`);

        const { cancelSignal, cancel } = makeCancelSignal();
        renderState.cancelFn = cancel;

        const vResult = await renderProductVariant({
          productOrId: job.product,
          variantKey: vk,
          fpsOverride: renderState.fps,
          customOutputName: job.resolvedTitle,
          useGpu: job.useGpu,
          quality: job.quality,
          autoRenderCover: job.autoRenderCover !== false && !renderState.cancelled,
          cancelSignal,
          onLog: appendLog,
          onProgress: (prog) => {
            if (renderState.runId !== myRunId) return;
            renderState.currentProgress = prog;
            broadcast('progress', {
              ...prog,
              productId: job.productId || '',
              productName: job.resolvedTitle || '',
              studioMode: job.studioMode || 'storyboard',
            });
          },
        });
        if (vResult?.outFileName) renderedOutputs.push(vResult.outFileName);
      }

      if (renderState.runId !== myRunId) return;
      renderState.cancelFn = null;
      if (!renderState.isRendering || renderState.cancelled) {
        cleanupOrphanedRenderFiles();
        return;
      }
      renderState.lastOutputs = renderedOutputs;
      renderState.isRendering = false;
      renderState.activeJob = null;
      appendLog(`[RENDER SELESAI] "${job.resolvedTitle}" berhasil diproduksi!`);
      broadcast('done', {
        code: 0,
        outputs: renderedOutputs,
        productId: job.productId || '',
        productName: job.resolvedTitle || '',
        studioMode: job.studioMode || 'storyboard',
        remainingQueue: renderState.queue.length,
      });
      broadcastRenderQueue();
      setImmediate(processNextRenderJob);
    } catch (err) {
      if (renderState.runId !== myRunId) return;
      renderState.cancelFn = null;
      cleanupOrphanedRenderFiles();
      if (!renderState.isRendering || renderState.cancelled) return;
      renderState.lastError = err.message;
      renderState.isRendering = false;
      renderState.activeJob = null;
      appendLog(`[RENDER ERROR] (${job.resolvedTitle}) ${err.message}`);
      broadcast('done', {
        code: 1,
        error: err.message,
        productId: job.productId || '',
        productName: job.resolvedTitle || '',
        studioMode: job.studioMode || 'storyboard',
        remainingQueue: renderState.queue.length,
      });
      broadcastRenderQueue();
      setImmediate(processNextRenderJob);
    }
  })();

  return myRunId;
}

// =============================================================
// Integrasi Langsung ke Database Supabase (affiliate-list-video)
// =============================================================
function parseSimpleEnvFile(filePath) {
  const out = {};
  try {
    if (!fs.existsSync(filePath)) return out;
    const content = fs.readFileSync(filePath, 'utf8');
    for (const rawLine of content.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#')) continue;
      const eqIdx = line.indexOf('=');
      if (eqIdx === -1) continue;
      const key = line.slice(0, eqIdx).trim();
      let val = line.slice(eqIdx + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      if (key) out[key] = val;
    }
  } catch (_) { }
  return out;
}

function resolveSupabaseCredentials() {
  const candidates = [
    {
      source: 'process.env',
      url: process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || '',
      anonKey: process.env.SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '',
    },
  ];

  const envPaths = [
    { source: '.env.local', file: path.join(__dirname, '.env.local') },
    { source: '.env', file: path.join(__dirname, '.env') },
    { source: 'affiliate-list-video/.env.local', file: path.resolve(__dirname, '../../affiliate-list-video/.env.local') },
    { source: 'affiliate-list-video/.env.local', file: path.resolve(__dirname, '../affiliate-list-video/.env.local') },
  ];

  for (const ep of envPaths) {
    const parsed = parseSimpleEnvFile(ep.file);
    if (parsed.SUPABASE_URL || parsed.NEXT_PUBLIC_SUPABASE_URL) {
      candidates.push({
        source: ep.source,
        url: parsed.SUPABASE_URL || parsed.NEXT_PUBLIC_SUPABASE_URL || '',
        anonKey: parsed.SUPABASE_ANON_KEY || parsed.NEXT_PUBLIC_SUPABASE_ANON_KEY || '',
      });
    }
  }

  try {
    const cfg = loadConfig();
    if (cfg.supabaseUrl && cfg.supabaseAnonKey) {
      candidates.push({
        source: 'config.json',
        url: cfg.supabaseUrl,
        anonKey: cfg.supabaseAnonKey,
      });
    }
  } catch (_) { }

  const found = candidates.find(c => c.url && c.anonKey);
  if (!found) {
    return { configured: false, url: '', anonKey: '', host: '', source: '' };
  }

  const cleanUrl = String(found.url).trim().replace(/\/+$/, '');
  let host = '';
  try {
    host = new URL(cleanUrl).host;
  } catch (_) {
    host = cleanUrl;
  }

  return {
    configured: true,
    url: cleanUrl,
    anonKey: String(found.anonKey).trim(),
    host,
    source: found.source,
  };
}

let cachedLinkInBioCategories = null;
let cachedLinkInBioCategoriesAt = 0;
const LINK_IN_BIO_CAT_TTL_MS = 5 * 60 * 1000;

function resolveLinkInBioSupabaseCredentials() {
  const envPaths = [
    { source: 'link-in-bio/.env.local', file: path.resolve(__dirname, '../../link-in-bio/.env.local') },
    { source: 'link-in-bio/.env', file: path.resolve(__dirname, '../../link-in-bio/.env') },
    { source: 'link-in-bio/.env.local', file: path.resolve(__dirname, '../link-in-bio/.env.local') },
  ];
  for (const ep of envPaths) {
    const parsed = parseSimpleEnvFile(ep.file);
    const url = parsed.VITE_SUPABASE_URL || parsed.SUPABASE_URL || parsed.NEXT_PUBLIC_SUPABASE_URL || '';
    const anonKey = parsed.VITE_SUPABASE_ANON_KEY || parsed.SUPABASE_ANON_KEY || parsed.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
    if (url && anonKey) {
      return {
        configured: true,
        url: String(url).trim().replace(/\/+$/, ''),
        anonKey: String(anonKey).trim(),
        source: ep.source,
      };
    }
  }
  return resolveSupabaseCredentials();
}

async function fetchLinkInBioCategories({ force = false } = {}) {
  if (!force && cachedLinkInBioCategories && (Date.now() - cachedLinkInBioCategoriesAt) < LINK_IN_BIO_CAT_TTL_MS) {
    return cachedLinkInBioCategories;
  }
  const creds = resolveLinkInBioSupabaseCredentials();
  if (!creds.configured) {
    return { categories: [...DEFAULT_LINK_IN_BIO_CATEGORIES], source: 'default' };
  }
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const resp = await fetch(`${creds.url}/rest/v1/spills?select=category&order=id.asc`, {
      headers: {
        apikey: creds.anonKey,
        Authorization: `Bearer ${creds.anonKey}`,
      },
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (resp.ok) {
      const rows = await resp.json();
      const seen = new Set();
      const list = [];
      for (const row of Array.isArray(rows) ? rows : []) {
        const c = String(row?.category || '').trim();
        if (c && !seen.has(c.toLowerCase())) {
          seen.add(c.toLowerCase());
          list.push(c);
        }
      }
      if (list.length > 0) {
        const payload = { categories: list, source: `supabase:${creds.source}` };
        cachedLinkInBioCategories = payload;
        cachedLinkInBioCategoriesAt = Date.now();
        return payload;
      }
    }
  } catch (_) { }
  return { categories: [...DEFAULT_LINK_IN_BIO_CATEGORIES], source: 'fallback' };
}

function parseRenderedVideoFilename(filename) {
  const normalized = String(filename || '').replace(/\\/g, '/').trim();
  const isFrameRel = normalized.toLowerCase().startsWith('video-bingkai/');
  const baseName = normalized.split('/').pop() || normalized;
  const cleanTitle = baseName.replace(/\.mp4$/i, '').trim();

  let explicitPlatform = '';
  const platformMatch = cleanTitle.match(/\((Multi-Platform|TikTok|Instagram|IG|Reels|Shopee[^)]*)\)\s*$/i);
  if (platformMatch && platformMatch[1]) {
    explicitPlatform = platformMatch[1];
  }

  const withoutPlatform = cleanTitle
    .replace(/\s*\((Multi-Platform|TikTok|Instagram|IG|Reels|Shopee[^)]*)\)\s*$/i, '')
    .trim();

  let variantKey = '';
  const variantMatch = withoutPlatform.match(/\s+(v\d+)$/i);
  if (variantMatch && variantMatch[1]) {
    variantKey = variantMatch[1].toLowerCase();
  }

  const baseProductName = withoutPlatform.replace(/\s+v\d+$/i, '').trim();

  return {
    cleanTitle,
    baseProductName,
    variantKey,
    platformTarget: explicitPlatform || (isFrameRel ? 'Instagram' : 'TikTok'),
    hasExplicitPlatform: Boolean(explicitPlatform),
    isFrameRel,
  };
}

function normalizeMatchKey(value) {
  return String(value || '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

function extractDriveFolderId(folderUrl) {
  const m = String(folderUrl || '').match(/\/folders\/([a-zA-Z0-9_-]{10,})/);
  return m ? m[1] : '1PfohGzGpodBfZNutWbgZXSlryqu3Xw2D';
}

function resolveDriveFolderUrlForVideo(cfg, relPath, isFrameStudioHint = false) {
  const isFrame = isFrameStudioHint || String(relPath || '').replace(/\\/g, '/').toLowerCase().startsWith('video-bingkai/');
  if (isFrame) {
    return cfg?.gdriveFrameFolderUrl || 'https://drive.google.com/drive/u/1/folders/1Z3WBix3FGLofx_jTjaT4OQDF4de7Cdo-';
  }
  return cfg?.gdriveFolderUrl || 'https://drive.google.com/drive/my-drive';
}

const SHOPEE_CAPTION_DELIMITER = '---SHOPEE_CAPTION---';

function parseDualCaptions(raw) {
  const text = String(raw || '').trim();
  if (!text) return { igCaption: '', shopeeCaption: '' };
  const idx = text.indexOf(SHOPEE_CAPTION_DELIMITER);
  if (idx === -1) return { igCaption: text, shopeeCaption: '' };
  return {
    igCaption: text.slice(0, idx).trim(),
    shopeeCaption: text.slice(idx + SHOPEE_CAPTION_DELIMITER.length).trim(),
  };
}

function serializeDualCaptions(igCaption, shopeeCaption) {
  const ig = String(igCaption || '').trim();
  const sp = String(shopeeCaption || '').trim();
  if (!sp) return ig;
  if (!ig) return `${SHOPEE_CAPTION_DELIMITER}\n${sp}`;
  return `${ig}\n\n${SHOPEE_CAPTION_DELIMITER}\n${sp}`;
}

function mergeDualCaptions(incomingRaw, existingRaw) {
  const inc = parseDualCaptions(incomingRaw);
  const ext = parseDualCaptions(existingRaw);
  return serializeDualCaptions(
    inc.igCaption || ext.igCaption,
    inc.shopeeCaption || ext.shopeeCaption
  );
}

function buildAffiliateVideoRecordInput(targetFilename, uploadMeta = {}) {
  const cfg = loadConfig();
  let relPath = normalizeOutRelPath(targetFilename) || String(targetFilename || '').trim();
  const baseCheckName = path.basename(relPath);
  if (
    relPath &&
    !relPath.toLowerCase().startsWith('video-bingkai/') &&
    fs.existsSync(path.join(OUT_FRAME_DIR, baseCheckName)) &&
    !fs.existsSync(path.join(OUT_DIR, baseCheckName))
  ) {
    relPath = `video-bingkai/${baseCheckName}`;
  }
  const parsed = parseRenderedVideoFilename(relPath);
  const normBase = normalizeMatchKey(parsed.baseProductName);

  let matchedProd = null;
  if (normBase) {
    try {
      const summaries = listProducts();
      const loadedList = [];
      for (const item of summaries) {
        try {
          const detail = loadProduct(item.id);
          if (detail) loadedList.push({ ...detail, id: detail.id || item.id });
        } catch (_) { }
      }
      for (const fItem of listFrameProjects()) {
        try {
          const fDetail = loadFrameProject(fItem.id);
          if (fDetail) loadedList.push({ ...fDetail, studioMode: 'frame', id: fDetail.id || fItem.id });
        } catch (_) { }
      }
      // Prioritas 1: kecocokan nama persis
      matchedProd = loadedList.find(d => {
        const n1 = normalizeMatchKey(d.name || '');
        const n2 = normalizeMatchKey(d.customOutputName || '');
        return (n1 && n1 === normBase) || (n2 && n2 === normBase);
      }) || null;
      // Prioritas 2: kecocokan substring bila nama minimal 4 karakter
      if (!matchedProd && normBase.length >= 4) {
        matchedProd = loadedList.find(d => {
          const n1 = normalizeMatchKey(d.name || '');
          return n1 && n1.length >= 4 && (normBase.includes(n1) || n1.includes(normBase));
        }) || null;
      }
    } catch (_) { }
  }

  const vKey = parsed.variantKey || 'v1';
  const variantObj = matchedProd?.variants?.[vKey] || null;
  const defaultWatermark = cfg.defaultWatermark || '@spillbyna | @inanikmatul01';
  const isFrameStudio = parsed.isFrameRel || matchedProd?.studioMode === 'frame';
  const defaultFolderUrl = resolveDriveFolderUrlForVideo(cfg, relPath, isFrameStudio);
  const resolvedPlatformTarget =
    uploadMeta.platformTarget ||
    (parsed.hasExplicitPlatform
      ? parsed.platformTarget
      : (isFrameStudio ? 'Instagram' : 'TikTok'));
  const isInstagramTarget = isFrameStudio || resolvedPlatformTarget.toLowerCase() === 'instagram';

  const baseRel = relPath.replace(/\.mp4$/i, '');
  const candidateCoverRel = uploadMeta.coverFilename || `${baseRel}-cover.jpg`;
  const candidateCoverPath = resolveOutFilePath(candidateCoverRel);
  const hasLocalCover = Boolean(candidateCoverPath && fs.existsSync(candidateCoverPath));

  const p2MetaObj = {};
  if (String(matchedProd?.productName2 || '').trim()) {
    p2MetaObj.n = String(matchedProd.productName2).trim();
  }
  if (String(matchedProd?.productImageUrl2 || '').trim()) {
    p2MetaObj.img = String(matchedProd.productImageUrl2).trim();
  }
  if (String(matchedProd?.productCategory2 || '').trim()) {
    p2MetaObj.cat = String(matchedProd.productCategory2).trim();
  }
  const serializedP2Meta = Object.keys(p2MetaObj).length > 0 ? `p2:${JSON.stringify(p2MetaObj)}` : '';

  return {
    title: isInstagramTarget ? (matchedProd?.name || parsed.baseProductName) : parsed.cleanTitle,
    product_name: matchedProd?.name || parsed.baseProductName,
    variant_key: isInstagramTarget ? '' : parsed.variantKey,
    variant_title: isInstagramTarget ? serializedP2Meta : (variantObj?.title || ''),
    platform_target: resolvedPlatformTarget,
    watermark_text: variantObj?.watermarkText || variantObj?.bottomWatermark || defaultWatermark,
    is_uploaded: false,
    gdrive_video_url: uploadMeta.url || '',
    gdrive_thumbnail_url: matchedProd?.productImageUrl || uploadMeta.coverUrl || '',
    product_image_url: matchedProd?.productImageUrl || '',
    gdrive_caption_url: uploadMeta.captionUrl || '',
    gdrive_folder_url: uploadMeta.folderUrl || defaultFolderUrl,
    studio_product_id: matchedProd?.id || '',
    studio_video_filename: relPath,
    studio_cover_filename: (uploadMeta.coverUrl || hasLocalCover) ? candidateCoverRel : '',
    caption_notes: serializeDualCaptions(
      variantObj?.tiktokCaption || variantObj?.voiceOverScript || variantObj?.hookText || '',
      variantObj?.shopeeCaption || ''
    ),
    affiliate_url: Array.from(
      new Set(
        [
          ...String(matchedProd?.affiliateUrl || '').split(/\r?\n|\|/),
          String(matchedProd?.affiliateUrl2 || ''),
        ]
          .map(u => u.trim())
          .filter(Boolean)
      )
    )
      .slice(0, 2)
      .join('\n'),
    secondary_affiliate_url: Array.from(
      new Set(
        [
          ...String(matchedProd?.secondaryAffiliateUrl || '').split(/\r?\n|\|/),
          String(matchedProd?.secondaryAffiliateUrl2 || ''),
        ]
          .map(u => u.trim())
          .filter(Boolean)
      )
    )
      .slice(0, 2)
      .join('\n'),
    product_category: matchedProd?.productCategory || '',
    product_price: matchedProd?.productPrice || '',
    spill_id: matchedProd?.spillId || '',
    upload_date: null,
  };
}

function isInstagramCatalogRow(item) {
  const plat = String(item?.platform_target || '').trim().toLowerCase();
  const fname = String(item?.studio_video_filename || '').trim().toLowerCase();
  return (
    plat.includes('instagram') ||
    plat.includes('reels') ||
    /\big\b/.test(plat) ||
    fname.startsWith('video-bingkai/')
  );
}

function isDraftCatalogRow(item) {
  return String(item?.platform_target || '').trim().toLowerCase() === 'draft';
}

function generateNextCatalogCode(existingItems, targetItem = null) {
  const nonDraftItems = (existingItems || []).filter(it => !isDraftCatalogRow(it));
  const wantInstagram = targetItem ? isInstagramCatalogRow(targetItem) : null;
  const pool = wantInstagram === null
    ? nonDraftItems
    : nonDraftItems.filter(it => isInstagramCatalogRow(it) === wantInstagram);

  let maxNumber = 0;
  for (const item of pool) {
    const match = String(item?.catalog_code || '').match(/(\d+)/);
    if (match) {
      const num = parseInt(match[1], 10);
      if (!Number.isNaN(num) && num > maxNumber) {
        maxNumber = num;
      }
    }
  }
  return `VID-${String(maxNumber + 1).padStart(3, '0')}`;
}

async function supabaseRestRequest(creds, method, queryPath, bodyObj = null) {
  const endpoint = `${creds.url}/rest/v1/${queryPath}`;
  const headers = {
    apikey: creds.anonKey,
    Authorization: `Bearer ${creds.anonKey}`,
    'Content-Type': 'application/json',
  };
  if (method !== 'GET') {
    headers.Prefer = 'return=representation';
  }

  const res = await fetch(endpoint, {
    method,
    headers,
    body: bodyObj !== null ? JSON.stringify(bodyObj) : undefined,
  });

  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch (_) {
    data = text;
  }

  if (!res.ok) {
    const errDetail = (data && typeof data === 'object' && (data.message || data.error || data.details))
      ? `${data.message || data.error}${data.details ? ` (${data.details})` : ''}`
      : String(text || `HTTP ${res.status}`).slice(0, 240);
    throw new Error(`Supabase API gagal (${res.status}): ${errDetail}`);
  }

  return data;
}

function resolveAffiliateWebUrl() {
  let raw = process.env.AFFILIATE_WEB_URL || '';
  if (!raw) {
    try {
      const cfg = loadConfig();
      raw = cfg.affiliateWebUrl || '';
    } catch (_) { }
  }
  return String(raw || 'https://affiliate-ina.vercel.app').trim().replace(/\/+$/, '');
}

async function upsertViaAffiliateWebApi(webBaseUrl, validEntries, logFn = appendLog) {
  const endpoint = `${webBaseUrl}/api/videos`;
  const batchPayloads = validEntries.map(({ filename, meta }) => ({
    filename,
    input: buildAffiliateVideoRecordInput(filename, meta),
  }));

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ batch: batchPayloads.map(b => b.input) }),
  });

  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch (_) {
    data = null;
  }

  if (!res.ok || !data || !Array.isArray(data.items)) {
    const detail = (data && data.error) ? data.error : String(text || `HTTP ${res.status}`).slice(0, 240);
    throw new Error(`Endpoint ${endpoint} gagal (${res.status}): ${detail}`);
  }

  const syncedAt = new Date().toISOString();
  const returnedItems = data.items;
  const results = [];
  let webHost = webBaseUrl;
  try { webHost = new URL(webBaseUrl).host; } catch (_) { }

  for (const { filename, input } of batchPayloads) {
    const inFile = String(input.studio_video_filename || '').toLowerCase();
    const inUrl = String(input.gdrive_video_url || '').trim();
    const inTitle = String(input.title || '').trim().toLowerCase();

    const savedRow = returnedItems.find(item => {
      if (inFile && item.studio_video_filename && String(item.studio_video_filename).toLowerCase() === inFile) return true;
      if (inUrl && item.gdrive_video_url && String(item.gdrive_video_url).trim() === inUrl) return true;
      return String(item.title || '').trim().toLowerCase() === inTitle;
    });

    const catalogCode = savedRow?.catalog_code || '';
    const supabaseId = savedRow?.id || '';
    const spillId = savedRow?.spill_id || '';

    saveUploadHistoryEntry(filename, {
      supabaseSynced: true,
      supabaseId,
      catalogCode,
      spillId,
      supabaseSyncedAt: syncedAt,
    });

    if (typeof logFn === 'function') {
      const bioNote = spillId ? ` · Bio #${spillId}` : '';
      logFn(`[SUPABASE CLOUD] ${filename} tersimpan via ${webHost}${catalogCode ? ` (${catalogCode}${bioNote})` : ''}.`);
    }

    results.push({
      filename,
      action: 'synced',
      id: supabaseId,
      catalogCode,
      spillId,
    });
  }

  return {
    ok: true,
    insertedCount: Number(data.insertedCount || 0),
    updatedCount: Number(data.updatedCount || 0),
    results,
  };
}

async function upsertVideosToAffiliateSupabase(entries, logFn = appendLog) {
  const validEntries = (Array.isArray(entries) ? entries : []).filter(
    e => e && e.filename && e.meta && String(e.meta.url || '').trim()
  );

  if (validEntries.length === 0) {
    return { ok: true, insertedCount: 0, updatedCount: 0, results: [] };
  }

  const creds = resolveSupabaseCredentials();
  const webBaseUrl = resolveAffiliateWebUrl();

  // Prioritaskan API produksi affiliate-ina.vercel.app agar sinkronisasi video + Spillbyna (public.spills) selalu jalan dalam 1 jalur
  if (webBaseUrl) {
    try {
      return await upsertViaAffiliateWebApi(webBaseUrl, validEntries, logFn);
    } catch (webErr) {
      if (!creds.configured) throw webErr;
      if (typeof logFn === 'function') {
        logFn(`[SUPABASE FALLBACK] API ${webBaseUrl} gagal (${webErr.message}), mencoba direct Supabase...`);
      }
    }
  }

  if (!creds.configured) {
    throw new Error('Kredensial Supabase maupun affiliateWebUrl belum dikonfigurasi.');
  }

  let existingRows;
  try {
    existingRows = await supabaseRestRequest(
      creds,
      'GET',
      'affiliate_videos?select=*&order=created_at.desc'
    );
  } catch (supaErr) {
    if (webBaseUrl) {
      if (typeof logFn === 'function') {
        logFn(`[SUPABASE FALLBACK] Direct Supabase gagal (${supaErr.message}), mencoba via ${webBaseUrl}...`);
      }
      return upsertViaAffiliateWebApi(webBaseUrl, validEntries, logFn);
    }
    throw supaErr;
  }
  let workingItems = Array.isArray(existingRows) ? [...existingRows] : [];

  function parseDualList(raw) {
    return String(raw || '')
      .split(/\r?\n|\|/)
      .map(s => s.trim())
      .filter(Boolean)
      .slice(0, 2);
  }

  function parseSpillIdList(raw) {
    const seen = new Set();
    const out = [];
    for (const part of String(raw || '').split(/[,\r\n|]+/)) {
      const clean = part.trim();
      if (clean && !seen.has(clean)) {
        seen.add(clean);
        out.push(clean);
        if (out.length >= 2) break;
      }
    }
    return out;
  }

  function parseP2Meta(variantTitle) {
    const raw = String(variantTitle || '').trim();
    if (!raw.startsWith('p2:')) return { name: '', imageUrl: '', category: '' };
    try {
      const obj = JSON.parse(raw.slice(3));
      return {
        name: typeof obj?.n === 'string' ? obj.n.trim() : '',
        imageUrl: typeof obj?.img === 'string' ? obj.img.trim() : '',
        category: typeof obj?.cat === 'string' ? obj.cat.trim() : '',
      };
    } catch {
      return { name: '', imageUrl: '', category: '' };
    }
  }

  function applySpillNumbersToCaption(caption, spillIdRaw) {
    const { igCaption, shopeeCaption } = parseDualCaptions(caption);
    const formatted = parseSpillIdList(spillIdRaw).join(' & ');
    const updatedIg = (igCaption && formatted)
      ? igCaption.replace(/\[(NO|NOMOR)\]/gi, formatted)
      : igCaption;
    return serializeDualCaptions(updatedIg, shopeeCaption);
  }

  async function syncSpillDirect(record, currentSpillId = '') {
    const shopeeUrls = parseDualList(record.affiliate_url);
    const secondaryUrls = parseDualList(record.secondary_affiliate_url);
    const existingIds = parseSpillIdList(record.spill_id || currentSpillId);

    const sp1 = shopeeUrls[0] || '';
    const sp2 = shopeeUrls[1] || '';
    const tp1 = secondaryUrls[0] || '';
    const tp2 = secondaryUrls[1] || '';

    const url1Primary = sp1 || tp1;
    const url1Secondary = sp1 ? tp1 : '';
    const url2Primary = sp2 || tp2;
    const url2Secondary = sp2 ? tp2 : '';

    if (!url1Primary && !url2Primary) return existingIds.join(',');

    const cleanTitle1 = String(record.product_name || record.title || 'Produk')
      .replace(/\s+v\d+$/i, '')
      .trim();
    const parsedCapForBio = parseDualCaptions(record.caption_notes || '');
    const shortNote = Array.from(String(parsedCapForBio.igCaption || parsedCapForBio.shopeeCaption || '').replace(/\s+/g, ' ').trim())
      .slice(0, 140)
      .join('')
      .trim();
    const cat1 = String(record.product_category || '').trim();
    const img1 = String(record.product_image_url || record.gdrive_thumbnail_url || '').trim();
    const p2 = parseP2Meta(record.variant_title);

    async function upsertOneSpill({ id, title, category, primaryUrl, secondaryUrl, imageUrl }) {
      if (!primaryUrl) return id;
      const baseArgs = {
        p_spill_id: id || null,
        p_title: title,
        p_note: shortNote,
        p_category: category || null,
        p_price: String(record.product_price || '').trim() || null,
        p_shopee_url: primaryUrl,
        p_image_url: imageUrl || null,
        p_is_published: false,
      };
      const secUrl = secondaryUrl || null;
      try {
        const rpcRes = await supabaseRestRequest(
          creds,
          'POST',
          'rpc/upsert_spill_from_catalog',
          { ...baseArgs, p_secondary_url: secUrl }
        );
        return typeof rpcRes === 'string' && rpcRes.trim() ? rpcRes.trim() : id;
      } catch (rpcErr) {
        if (String(rpcErr.message || '').includes('p_secondary_url')) {
          try {
            const fallbackRes = await supabaseRestRequest(
              creds,
              'POST',
              'rpc/upsert_spill_from_catalog',
              baseArgs
            );
            return typeof fallbackRes === 'string' && fallbackRes.trim() ? fallbackRes.trim() : id;
          } catch (fallbackErr) {
            if (typeof logFn === 'function') {
              logFn(`[SPILL SYNC WARN] ${fallbackErr.message}`);
            }
            return id;
          }
        }
        if (typeof logFn === 'function') {
          logFn(`[SPILL SYNC WARN] ${rpcErr.message}`);
        }
        return id;
      }
    }

    const syncedIds = [];
    if (url1Primary) {
      const id1 = await upsertOneSpill({
        id: existingIds[0] || '',
        title: cleanTitle1,
        category: cat1,
        primaryUrl: url1Primary,
        secondaryUrl: url1Secondary,
        imageUrl: img1,
      });
      if (id1) syncedIds.push(id1);
    } else if (existingIds[0]) {
      syncedIds.push(existingIds[0]);
    }

    if (url2Primary) {
      const id2 = await upsertOneSpill({
        id: existingIds[1] || '',
        title: p2.name || `${cleanTitle1} (Produk 2)`,
        category: p2.category || cat1,
        primaryUrl: url2Primary,
        secondaryUrl: url2Secondary,
        imageUrl: p2.imageUrl || img1,
      });
      if (id2) syncedIds.push(id2);
    } else if (existingIds[1]) {
      syncedIds.push(existingIds[1]);
    }

    return syncedIds.join(',');
  }

  let insertedCount = 0;
  let updatedCount = 0;
  const results = [];

  for (const { filename, meta } of validEntries) {
    const incoming = buildAffiliateVideoRecordInput(filename, meta);
    const incomingFile = (incoming.studio_video_filename || '').toLowerCase();
    const incomingBase = path.basename(incomingFile);
    const incomingDriveUrl = (incoming.gdrive_video_url || '').trim();
    const incomingTitle = (incoming.title || '').trim().toLowerCase();

    const existing = workingItems.find(item => {
      if (isDraftCatalogRow(item)) return false;
      const itemFile = String(item.studio_video_filename || '').toLowerCase();
      if (incomingFile && itemFile && (itemFile === incomingFile || path.basename(itemFile) === incomingBase)) {
        return true;
      }
      if (incomingDriveUrl && item.gdrive_video_url && String(item.gdrive_video_url).trim() === incomingDriveUrl) {
        return true;
      }
      return String(item.title || '').trim().toLowerCase() === incomingTitle;
    });

    const syncedAt = new Date().toISOString();

    if (existing) {
      const mergedAffiliateUrl = (incoming.affiliate_url || existing.affiliate_url || '').trim();
      const mergedSecondaryUrl = (incoming.secondary_affiliate_url || existing.secondary_affiliate_url || '').trim();
      const syncedSpillId = await syncSpillDirect(
        {
          ...incoming,
          product_name: incoming.product_name || existing.product_name || '',
          title: incoming.title || existing.title || '',
          affiliate_url: mergedAffiliateUrl,
          secondary_affiliate_url: mergedSecondaryUrl,
          product_category: incoming.product_category || existing.product_category || '',
          product_price: incoming.product_price || existing.product_price || '',
          gdrive_thumbnail_url: incoming.gdrive_thumbnail_url || existing.gdrive_thumbnail_url || '',
          caption_notes: applySpillNumbersToCaption(
            mergeDualCaptions(incoming.caption_notes, existing.caption_notes),
            incoming.spill_id || existing.spill_id || ''
          ),
        },
        incoming.spill_id || existing.spill_id || ''
      );

      const patch = {
        product_name: incoming.product_name || existing.product_name || '',
        variant_key: incoming.variant_key || existing.variant_key || '',
        variant_title: incoming.variant_title || existing.variant_title || '',
        platform_target: incoming.platform_target || existing.platform_target || 'Multi-Platform',
        watermark_text: incoming.watermark_text || existing.watermark_text || '',
        gdrive_video_url: incoming.gdrive_video_url || existing.gdrive_video_url || '',
        gdrive_thumbnail_url: incoming.gdrive_thumbnail_url || existing.gdrive_thumbnail_url || '',
        gdrive_caption_url: incoming.gdrive_caption_url || existing.gdrive_caption_url || '',
        gdrive_folder_url: incoming.gdrive_folder_url || existing.gdrive_folder_url || '',
        studio_product_id: incoming.studio_product_id || existing.studio_product_id || '',
        studio_video_filename: incoming.studio_video_filename || existing.studio_video_filename || '',
        studio_cover_filename: incoming.studio_cover_filename || existing.studio_cover_filename || '',
        caption_notes: applySpillNumbersToCaption(
          mergeDualCaptions(incoming.caption_notes, existing.caption_notes),
          syncedSpillId || existing.spill_id || ''
        ),
        affiliate_url: mergedAffiliateUrl,
        secondary_affiliate_url: mergedSecondaryUrl,
        product_category: incoming.product_category || existing.product_category || '',
        product_price: incoming.product_price || existing.product_price || '',
        spill_id: syncedSpillId || existing.spill_id || '',
        updated_at: syncedAt,
      };

      const updatedArr = await supabaseRestRequest(
        creds,
        'PATCH',
        `affiliate_videos?id=eq.${encodeURIComponent(existing.id)}`,
        patch
      );
      const savedRow = (Array.isArray(updatedArr) && updatedArr[0]) ? updatedArr[0] : { ...existing, ...patch };
      workingItems = workingItems.map(it => (it.id === existing.id ? savedRow : it));
      updatedCount++;

      const finalSpillId = savedRow.spill_id || syncedSpillId || existing.spill_id || '';
      saveUploadHistoryEntry(filename, {
        supabaseSynced: true,
        supabaseId: savedRow.id,
        catalogCode: savedRow.catalog_code || existing.catalog_code || '',
        spillId: finalSpillId,
        supabaseSyncedAt: syncedAt,
      });

      if (typeof logFn === 'function') {
        const bioNote = finalSpillId ? ` · Bio #${finalSpillId}` : '';
        logFn(`[SUPABASE UPDATE] ${filename} diperbarui di affiliate_videos (${savedRow.catalog_code || existing.catalog_code}${bioNote}).`);
      }

      results.push({
        filename,
        action: 'updated',
        id: savedRow.id,
        catalogCode: savedRow.catalog_code || existing.catalog_code || '',
        spillId: finalSpillId,
      });
    } else {
      const catalogCode = generateNextCatalogCode(workingItems, incoming);
      const syncedSpillId = await syncSpillDirect(incoming, incoming.spill_id || '');
      const insertPayload = {
        ...incoming,
        caption_notes: applySpillNumbersToCaption(
          incoming.caption_notes || '',
          syncedSpillId || incoming.spill_id || ''
        ),
        spill_id: syncedSpillId || incoming.spill_id || '',
        catalog_code: catalogCode,
      };

      const createdArr = await supabaseRestRequest(
        creds,
        'POST',
        'affiliate_videos',
        insertPayload
      );
      const savedRow = (Array.isArray(createdArr) && createdArr[0]) ? createdArr[0] : { ...insertPayload };
      workingItems = [savedRow, ...workingItems];
      insertedCount++;

      const finalSpillId = savedRow.spill_id || syncedSpillId || '';
      saveUploadHistoryEntry(filename, {
        supabaseSynced: true,
        supabaseId: savedRow.id || '',
        catalogCode: savedRow.catalog_code || catalogCode,
        spillId: finalSpillId,
        supabaseSyncedAt: syncedAt,
      });

      if (typeof logFn === 'function') {
        const bioNote = finalSpillId ? ` · Bio #${finalSpillId}` : '';
        logFn(`[SUPABASE INSERT] ${filename} ditambahkan ke affiliate_videos (${savedRow.catalog_code || catalogCode}${bioNote}).`);
      }

      results.push({
        filename,
        action: 'inserted',
        id: savedRow.id || '',
        catalogCode: savedRow.catalog_code || catalogCode,
        spillId: finalSpillId,
      });
    }

    // Hapus otomatis baris Draft yang cocok jika video sudah ter-upload ke Google Drive
    if (incomingDriveUrl && !isDraftCatalogRow(incoming)) {
      const normName = (s) =>
        String(s || '')
          .replace(/\s+v\d+$/i, '')
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, ' ')
          .trim();
      const slugName = (s) =>
        String(s || '')
          .replace(/\s+v\d+$/i, '')
          .toLowerCase()
          .replace(/[^a-z0-9_-]/g, '-')
          .replace(/-+/g, '-')
          .replace(/^-|-$/g, '');
      const extractUrls = (a, b) =>
        [
          ...String(a || '').split(/\r?\n|\|/),
          ...String(b || '').split(/\r?\n|\|/),
        ]
          .map(u => u.trim().toLowerCase())
          .filter(Boolean);

      const targetName = normName(incoming.product_name || incoming.title);
      const targetProdId = String(incoming.studio_product_id || '').trim().toLowerCase();
      const targetUrls = new Set(
        extractUrls(incoming.affiliate_url, incoming.secondary_affiliate_url)
      );

      const matchingDrafts = workingItems.filter(item => {
        if (!isDraftCatalogRow(item)) return false;
        const draftRawName = item.product_name || item.title;
        const draftName = normName(draftRawName);
        if (targetName && draftName && draftName === targetName) return true;
        if (targetProdId && slugName(draftRawName) === targetProdId) return true;
        if (targetUrls.size > 0) {
          const draftUrls = extractUrls(item.affiliate_url, item.secondary_affiliate_url);
          if (draftUrls.some(u => targetUrls.has(u))) return true;
        }
        return false;
      });
      for (const draftRow of matchingDrafts) {
        try {
          await supabaseRestRequest(
            creds,
            'DELETE',
            `affiliate_videos?id=eq.${encodeURIComponent(draftRow.id)}`
          );
          workingItems = workingItems.filter(it => it.id !== draftRow.id);
          if (typeof logFn === 'function') {
            logFn(`[DRAFT CLEANUP] Draft ${draftRow.catalog_code || ''} (${draftRow.product_name || draftRow.title}) otomatis dihapus karena video sudah masuk Google Drive.`);
          }
        } catch (delErr) {
          if (typeof logFn === 'function') {
            logFn(`[DRAFT CLEANUP WARN] Gagal menghapus draft ${draftRow.catalog_code || draftRow.id}: ${delErr.message}`);
          }
        }
      }
    }
  }

  return {
    ok: true,
    insertedCount,
    updatedCount,
    results,
  };
}

// =============================================================
// Real-time File System Watcher & Live Browser Synchronization
// Mendeteksi berkas yang ditambah / dihapus / diubah di folder:
// - public/ (assets: audio, video, json, image, font, sfx)
// - products/ (daftar konfigurasi json produk)
// - out/ (video render MP4, cover JPG, preview frame)
// Browser akan otomatis memperbarui daftar tanpa perlu refresh (F5).
// =============================================================
const fileWatcher = (() => {
  const watchTargets = [
    { dir: PUBLIC_DIR, scope: 'assets' },
    { dir: PRODUCTS_DIR, scope: 'products' },
    { dir: FRAME_PROJECTS_DIR, scope: 'frame_projects' },
    { dir: OUT_DIR, scope: 'videos' },
    { dir: OUT_FRAME_DIR, scope: 'videos' },
  ];

  let debounceTimer = null;
  const pendingScopes = new Set();
  const watchers = [];

  function notifyFileChange(scope, filename = '') {
    if (filename) {
      const lower = filename.toLowerCase();
      // Filter out temporary / noisy internal files
      if (
        lower.startsWith('.') ||
        lower.includes('/.') ||
        lower.includes('\\.') ||
        lower.includes('.remotion-in-progress') ||
        lower.includes('.crdownload') ||
        lower.includes('.part') ||
        lower.endsWith('.tmp') ||
        lower.endsWith('.swp') ||
        lower.startsWith('~')
      ) {
        return;
      }
    }

    pendingScopes.add(scope);
    if (debounceTimer) clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      const scopes = Array.from(pendingScopes);
      pendingScopes.clear();
      if (scopes.length === 0) return;

      if (scopes.includes('assets')) {
        // Jangan panggil syncBundlePublic() di sini karena fs.cpSync sinkron memblokir server;
        // render.mjs sudah otomatis menyinkronkan public/ saat render/preview dijalankan.
      }

      broadcast('files_changed', {
        scopes,
        timestamp: Date.now(),
      });
    }, 300);
  }

  for (const { dir, scope } of watchTargets) {
    try {
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      const w = fs.watch(dir, { recursive: true }, (eventType, filename) => {
        notifyFileChange(scope, filename ? filename.replace(/\\/g, '/') : '');
      });
      watchers.push(w);
    } catch (err) {
      console.warn(`[WATCHER WARN] Gagal memantau direktori ${dir}:`, err.message);
    }
  }

  return { notifyFileChange, watchers };
})();

// Serve static file with full HTTP Range Request support (video + audio) & leak-free stream cleanup
function serveStaticFile(req, res, filePath, contentType) {
  let stat;
  try {
    if (!fs.existsSync(filePath)) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('File tidak ditemukan: ' + path.basename(filePath));
      return;
    }
    stat = fs.statSync(filePath);
    if (!stat.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Bukan file reguler');
      return;
    }
  } catch (_) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Gagal mengakses file');
    return;
  }

  const fileSize = stat.size;
  const range = req.headers.range;
  const isStreamable = contentType.startsWith('video/') || contentType.startsWith('audio/');

  const pipeSafely = (stream) => {
    const cleanup = () => {
      if (!stream.destroyed) stream.destroy();
    };
    res.on('close', cleanup);
    res.on('error', cleanup);
    stream.on('error', () => {
      cleanup();
      if (!res.headersSent) {
        res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      }
      try { res.end(); } catch (_) { }
    });
    stream.pipe(res);
  };

  if (range && isStreamable && fileSize > 0) {
    const parts = range.replace(/bytes=/, '').split('-');
    let start = parts[0] ? parseInt(parts[0], 10) : NaN;
    let end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;
    if (isNaN(start) && !isNaN(end)) {
      start = Math.max(0, fileSize - end);
      end = fileSize - 1;
    }
    if (isNaN(start) || isNaN(end) || start < 0 || start >= fileSize) {
      res.writeHead(416, { 'Content-Range': `bytes */${fileSize}` });
      res.end();
      return;
    }
    end = Math.min(end, fileSize - 1);
    if (end < start) end = start;
    const chunksize = end - start + 1;

    res.writeHead(206, {
      'Content-Range': `bytes ${start}-${end}/${fileSize}`,
      'Accept-Ranges': 'bytes',
      'Content-Length': chunksize,
      'Content-Type': contentType,
    });
    pipeSafely(fs.createReadStream(filePath, { start, end }));
  } else {
    res.writeHead(200, {
      'Content-Length': fileSize,
      'Content-Type': contentType,
      'Accept-Ranges': 'bytes',
    });
    if (fileSize === 0) {
      res.end();
      return;
    }
    pipeSafely(fs.createReadStream(filePath));
  }
}

// HTTP Server
const server = http.createServer(async (req, res) => {
  let urlObj;
  let pathname = '/';
  try {
    urlObj = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    try {
      pathname = decodeURIComponent(urlObj.pathname);
    } catch (_) {
      pathname = urlObj.pathname;
    }
  } catch (_) {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Bad Request URL');
    return;
  }

  // CORS headers
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Access-Control-Allow-Private-Network', 'true');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  // 0. Health / Ping endpoint (for affiliate-list-video local studio detection)
  if (pathname === '/api/ping' && req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify({ ok: true, app: 'tiktok-affiliate-remotion', port: PORT }));
    return;
  }

  // 1. SSE Stream
  if (pathname === '/api/events') {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
    });
    res.write('\n');

    res.write(`event: status\ndata: ${JSON.stringify({ isRendering: renderState.isRendering, ...serializeRenderQueueState(), ...renderState.currentProgress })}\n\n`);
    res.write(`event: render_queue\ndata: ${JSON.stringify(serializeRenderQueueState())}\n\n`);
    for (const log of renderState.logs.slice(-30)) {
      res.write(`event: log\ndata: ${JSON.stringify({ text: log })}\n\n`);
    }

    sseClients.add(res);
    res.on('error', () => { sseClients.delete(res); });
    req.on('close', () => {
      sseClients.delete(res);
    });
    return;
  }

  // 2. API: Global Config
  if (pathname === '/api/config' && req.method === 'GET') {
    const safeCfg = { ...loadConfig() };
    if ('aiApiKey' in safeCfg) {
      safeCfg.hasAiApiKey = Boolean(String(safeCfg.aiApiKey || '').trim());
      delete safeCfg.aiApiKey;
    }
    if ('aiProviderKeys' in safeCfg) {
      safeCfg.hasAiApiKey = safeCfg.hasAiApiKey || Object.values(safeCfg.aiProviderKeys || {}).some(v => Boolean(String(v || '').trim()));
      delete safeCfg.aiProviderKeys;
    }
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(safeCfg));
    return;
  }

  if (pathname === '/api/config' && req.method === 'POST') {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', () => {
      try {
        const newCfg = JSON.parse(body || '{}');
        const configPath = path.join(__dirname, 'config.json');
        let cfg = {};
        if (fs.existsSync(configPath)) {
          cfg = JSON.parse(fs.readFileSync(configPath, 'utf8'));
        }
        Object.assign(cfg, newCfg);
        fs.writeFileSync(configPath, JSON.stringify(cfg, null, 2), 'utf8');
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: true, config: cfg }));
      } catch (err) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: err.message }));
      }
    });
    return;
  }

  // 3. API: Status
  if (pathname === '/api/status' && req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({
      isRendering: renderState.isRendering,
      activeProduct: renderState.activeProduct,
      activeVariant: renderState.activeVariant,
      fps: renderState.fps,
      progress: renderState.currentProgress,
      lastOutputs: renderState.lastOutputs || [],
      lastError: renderState.lastError || null,
      activeJob: serializeRenderJob(renderState.activeJob),
      queue: (renderState.queue || []).map(serializeRenderJob),
    }));
    return;
  }

  // 4. API: Products CRUD
  if (pathname === '/api/products' && req.method === 'GET') {
    try {
      const list = listProducts();
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(list));
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: err.message }));
    }
    return;
  }

  if (pathname.startsWith('/api/products/') && req.method === 'GET') {
    const id = pathname.replace('/api/products/', '');
    try {
      const prod = loadProduct(id);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(prod));
    } catch (err) {
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: err.message }));
    }
    return;
  }

  if (pathname.startsWith('/api/products/') && req.method === 'POST') {
    const id = pathname.replace('/api/products/', '');
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', () => {
      try {
        const productData = JSON.parse(body);
        const saved = saveProduct(id, productData);
        // Pastikan folder aset khusus produk di public/products/<id> juga tersedia
        const productDir = path.join(PUBLIC_DIR, 'products', saved.id);
        if (!fs.existsSync(productDir)) {
          fs.mkdirSync(productDir, { recursive: true });
        }
        appendLog(`[PRODUK] Berhasil menyimpan produk '${productData.name || id}' (${saved.filePath})`);
        fileWatcher.notifyFileChange('products', saved.id);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: true, id: saved.id }));
      } catch (err) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: err.message }));
      }
    });
    return;
  }

  if (pathname.startsWith('/api/products/') && req.method === 'DELETE') {
    const id = pathname.replace('/api/products/', '');
    const deleteAssets = urlObj.searchParams.get('deleteAssets') === 'true';
    try {
      const result = deleteProduct(id, deleteAssets);
      appendLog(`[PRODUK] Berhasil menghapus produk '${id}' (hapus aset: ${deleteAssets ? 'Ya' : 'Tidak'})`);
      fileWatcher.notifyFileChange('products', id);
      if (deleteAssets) fileWatcher.notifyFileChange('assets', id);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(result));
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: err.message }));
    }
    return;
  }

  // 5. API: Import & Validate JSON (from Gemini)
  if (pathname === '/api/products-import' && req.method === 'POST') {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', () => {
      try {
        const parsed = JSON.parse(body);
        const validation = validateProduct(parsed);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          valid: validation.valid,
          errors: validation.errors,
          warnings: validation.warnings,
          product: parsed,
        }));
      } catch (err) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          valid: false,
          errors: [`Format JSON tidak valid: ${err.message}`],
          warnings: [],
        }));
      }
    });
    return;
  }

  // 5b. API: Frame Affiliate Studio Projects CRUD + Social Video Downloader (Mode 2)
  if (pathname === '/api/frame-projects' && req.method === 'GET') {
    try {
      const list = listFrameProjects();
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(list));
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: err.message }));
    }
    return;
  }

  if (pathname.startsWith('/api/frame-projects/') && req.method === 'GET') {
    const id = pathname.replace('/api/frame-projects/', '');
    try {
      const proj = loadFrameProject(id);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(proj));
    } catch (err) {
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: err.message }));
    }
    return;
  }

  if (pathname.startsWith('/api/frame-projects/') && req.method === 'POST') {
    const id = decodeURIComponent(pathname.replace('/api/frame-projects/', ''));
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', () => {
      try {
        const projectData = JSON.parse(body || '{}');
        const payloadId = String(projectData?.id || '').trim();
        if (payloadId && payloadId !== id) {
          appendLog(`[SAFETY] Menolak penimpaan silang proyek bingkai: payload "${payloadId}" mencoba menimpa "${id}".`);
          res.writeHead(409, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: `ID proyek tidak cocok (${payloadId} != ${id}), penyimpanan dibatalkan untuk melindungi proyek.` }));
          return;
        }
        const saved = saveFrameProject(id, projectData);
        appendLog(`[BINGKAI] Berhasil menyimpan proyek '${projectData.name || saved.id}' (${saved.filePath})`);
        fileWatcher.notifyFileChange('frame_projects', saved.id);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: true, id: saved.id }));
      } catch (err) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: err.message }));
      }
    });
    return;
  }

  if (pathname.startsWith('/api/frame-projects/') && req.method === 'DELETE') {
    const id = pathname.replace('/api/frame-projects/', '');
    const deleteAssets = urlObj.searchParams.get('deleteAssets') === 'true';
    try {
      const result = deleteFrameProject(id, deleteAssets);
      appendLog(`[BINGKAI] Berhasil menghapus proyek bingkai '${id}'`);
      fileWatcher.notifyFileChange('frame_projects', id);
      if (deleteAssets) fileWatcher.notifyFileChange('assets', id);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(result));
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: err.message }));
    }
    return;
  }

  // 4c-0b. API: Buat Kit Gemini (Kolase 4 Frame PNG + Prompt Terisi Otomatis, Tanpa API Key)
  if (pathname === '/api/frame/gemini-kit' && req.method === 'POST') {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', async () => {
      const sendJson = (code, obj) => {
        res.writeHead(code, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(obj));
      };
      let tmpPng = '';
      try {
        const { videoSrc = '', productName = '', category = '', spillId = '' } = JSON.parse(body || '{}');
        let imageDataUrl = '';

        if (videoSrc) {
          const inputPath = resolvePublicFilePath(videoSrc);
          if (inputPath && fs.existsSync(inputPath)) {
            const dur = getVideoDurationSec(videoSrc) || 10;
            const fpsSample = Math.max(0.15, 4 / Math.max(1.5, dur));
            tmpPng = path.join(os.tmpdir(), `gemini_collage_${Date.now()}_${Math.random().toString(36).slice(2, 6)}.png`);
            await new Promise((resolve, reject) => {
              const ff = spawn('ffmpeg', [
                '-y',
                '-i', inputPath,
                '-vf', `fps=${fpsSample.toFixed(4)},scale=420:-2,tile=2x2:padding=6:margin=6:color=black`,
                '-frames:v', '1',
                tmpPng,
              ], { windowsHide: true });
              let errBuf = '';
              ff.stderr.on('data', d => { errBuf += d.toString(); });
              ff.on('error', reject);
              ff.on('close', code => {
                if (code === 0 && fs.existsSync(tmpPng)) resolve();
                else reject(new Error(errBuf.trim().split('\n').slice(-3).join(' | ') || `ffmpeg exited ${code}`));
              });
            });
            const buf = fs.readFileSync(tmpPng);
            imageDataUrl = `data:image/png;base64,${buf.toString('base64')}`;
          }
        }

        // Baca template prompt dari docs/prompt-gemini-hook-bingkai.md
        const promptFilePath = path.join(__dirname, 'docs', 'prompt-gemini-hook-bingkai.md');
        let promptText = '';
        if (fs.existsSync(promptFilePath)) {
          const md = fs.readFileSync(promptFilePath, 'utf8');
          const m = md.match(/````text\r?\n([\s\S]*?)\r?\n````/);
          promptText = m ? m[1].trim() : md.trim();
        }
        if (promptText) {
          const { categories: bioCats } = await fetchLinkInBioCategories();
          const cleanName = String(productName || '').trim();
          const cleanCat = normalizeBioCategory(category, bioCats) || String(category || '').trim();
          const cleanNo = String(spillId || '').trim();
          promptText = promptText
            .replace(/^Nama \/ detail produk:.*$/m, `Nama / detail produk: ${cleanName}`)
            .replace(/^Kategori:.*$/m, `Kategori: ${cleanCat}`)
            .replace(/^Daftar kategori resmi web Bio:.*$/m, `Daftar kategori resmi web Bio: ${bioCats.join(', ')}`)
            .replace(/^Nomor Bio \(opsional, mis\. 001\):.*$/m, `Nomor Bio (opsional, mis. 001): ${cleanNo}`);
        }

        sendJson(200, {
          success: true,
          imageDataUrl,
          promptText,
        });
      } catch (err) {
        sendJson(500, { error: `Gagal menyiapkan kit Gemini: ${err.message}` });
      } finally {
        if (tmpPng && fs.existsSync(tmpPng)) {
          try { fs.unlinkSync(tmpPng); } catch (_) { }
        }
      }
    });
    return;
  }

  // 4c-0b2. API: Ambil Daftar Kategori Resmi dari Web Link-in-Bio (Supabase public.spills + cache 5 menit)
  if (pathname === '/api/link-in-bio/categories' && req.method === 'GET') {
    fetchLinkInBioCategories({ force: urlObj.searchParams.get('refresh') === '1' })
      .then((info) => {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: true, ...info }));
      })
      .catch((err) => {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          success: true,
          categories: DEFAULT_LINK_IN_BIO_CATEGORIES,
          source: 'fallback',
          warning: err.message,
        }));
      });
    return;
  }

  // 4c-0c. API: Konfigurasi OpenRouter AI (Khusus Menu Video Bingkai, disimpan lokal di config.json)
  const buildAiConfigPayload = (cfg) => {
    const rawKey = String(cfg.aiApiKey || process.env.OPENROUTER_API_KEY || '').trim();
    return {
      hasApiKey: Boolean(rawKey),
      apiKeyMasked: maskApiKey(rawKey),
      model: String(cfg.aiModel || DEFAULT_AI_MODEL).trim() || DEFAULT_AI_MODEL,
    };
  };

  if (pathname === '/api/ai/config' && req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(buildAiConfigPayload(loadConfig())));
    return;
  }

  if (pathname === '/api/ai/config' && req.method === 'POST') {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', () => {
      const sendJson = (code, obj) => {
        res.writeHead(code, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(obj));
      };
      try {
        const { apiKey, clearApiKey, model } = JSON.parse(body || '{}');
        const configPath = path.join(__dirname, 'config.json');
        let cfg = {};
        if (fs.existsSync(configPath)) {
          cfg = JSON.parse(fs.readFileSync(configPath, 'utf8'));
        }
        delete cfg.aiProvider;
        delete cfg.aiProviderKeys;
        delete cfg.aiBaseUrl;
        if (clearApiKey) {
          delete cfg.aiApiKey;
        } else if (typeof apiKey === 'string' && apiKey.trim()) {
          cfg.aiApiKey = apiKey.trim();
        }
        if (typeof model === 'string') {
          cfg.aiModel = model.trim() || DEFAULT_AI_MODEL;
        }
        fs.writeFileSync(configPath, JSON.stringify(cfg, null, 2), 'utf8');
        sendJson(200, {
          success: true,
          ...buildAiConfigPayload(cfg),
        });
      } catch (err) {
        sendJson(500, { error: `Gagal menyimpan pengaturan OpenRouter: ${err.message}` });
      }
    });
    return;
  }

  // 4c-0d. API: Generate 5 Opsi Hook + Gaya Tulisan + Caption via OpenRouter (Khusus Video Bingkai, hanya kirim Nama Produk & Kategori)
  if (pathname === '/api/frame/ai-generate' && req.method === 'POST') {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', async () => {
      const sendJson = (code, obj) => {
        res.writeHead(code, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(obj));
      };
      try {
        const {
          productName = '',
          category = '',
          videoNo = '',
          spillId = '',
          extraNotes = '',
          apiKey = '',
          model = '',
        } = JSON.parse(body || '{}');

        const cfg = loadConfig();
        const effectiveKey = String(apiKey || cfg.aiApiKey || process.env.OPENROUTER_API_KEY || '').trim();
        const effectiveModel = String(model || cfg.aiModel || DEFAULT_AI_MODEL).trim() || DEFAULT_AI_MODEL;

        if (!effectiveKey) {
          sendJson(400, {
            error: 'API Key OpenRouter belum diatur. Buka Pengaturan OpenRouter lalu masukkan API Key Anda.',
            code: 'MISSING_API_KEY',
          });
          return;
        }

        const cleanName = String(productName || '').trim();
        const cleanCategory = String(category || '').trim();
        if (!cleanName) {
          sendJson(400, {
            error: 'Nama produk wajib diisi sebelum Generate AI.',
          });
          return;
        }

        const { categories: bioCategories } = await fetchLinkInBioCategories();
        const normalizedInputCat = normalizeBioCategory(cleanCategory, bioCategories) || inferBioCategoryFromProduct(cleanName, bioCategories) || cleanCategory;
        const effectiveNo = String(videoNo || spillId || '').trim();
        const promptText = buildFrameTextOnlyPrompt({
          docsDir: path.join(__dirname, 'docs'),
          productName: cleanName,
          category: normalizedInputCat,
          videoNo: effectiveNo,
          extraNotes,
          allowedCategories: bioCategories,
        });

        const result = await generateFrameAiCopy({
          apiKey: effectiveKey,
          baseUrl: DEFAULT_AI_BASE_URL,
          model: effectiveModel,
          promptText,
          imageDataUrl: '',
          onLog: appendLog,
        });

        const resolvedCategory =
          normalizeBioCategory(normalizedInputCat, bioCategories) ||
          normalizeBioCategory(result?.parsed?.detectedCategory, bioCategories) ||
          inferBioCategoryFromProduct(cleanName, bioCategories) ||
          result?.parsed?.detectedCategory ||
          cleanCategory ||
          '';

        if (result?.parsed?.caption) {
          if (effectiveNo) {
            result.parsed.caption = applyVideoNoToCaption(result.parsed.caption, effectiveNo);
          }
          if (resolvedCategory) {
            result.parsed.caption = applyBioCategoryToCaption(result.parsed.caption, resolvedCategory);
          }
          result.parsed.caption = sanitizeCaptionGeneralHashtags(
            result.parsed.caption,
            cleanName,
            resolvedCategory || cleanCategory
          );
          result.parsed.detectedCategory = resolvedCategory;
        }
        if (result?.parsed) {
          result.parsed.shopeeCaption = enforceShopeeCaptionLimit(result.parsed.shopeeCaption || '', {
            fallbackCaption: result.parsed.caption || '',
            productName: cleanName,
            category: resolvedCategory || cleanCategory,
            maxLen: 150,
          });
        }

        sendJson(200, {
          success: true,
          model: result.model,
          videoNo: effectiveNo,
          resolvedCategory,
          categories: bioCategories,
          parsed: result.parsed,
          rawText: result.rawText,
          usage: result.usage,
        });
      } catch (err) {
        appendLog(`[ERROR AI HOOK] ${err.message}`);
        sendJson(err?.status && err.status >= 400 && err.status < 600 ? err.status : 500, {
          error: err.message,
        });
      }
    });
    return;
  }

  // 4c-00. API: Buat Video Background Smooth Loop (Crossfade atau Boomerang via FFmpeg)
  if (pathname === '/api/frame/make-smooth-bg' && req.method === 'POST') {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', async () => {
      const sendJson = (code, obj) => {
        res.writeHead(code, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(obj));
      };
      let tempOutFullPath = '';
      try {
        const parsedBody = JSON.parse(body || '{}');
        const bgSrc = parsedBody.bgSrc || parsedBody.file || '';
        const mode = parsedBody.mode === 'boomerang' ? 'boomerang' : 'crossfade';
        const slowMo = Boolean(parsedBody.slowMo);
        const slowFactor = slowMo ? 1.35 : 1.0;

        const inputPath = resolvePublicFilePath(bgSrc);
        if (!bgSrc || !inputPath || !fs.existsSync(inputPath)) {
          sendJson(404, { error: 'File video background tidak ditemukan.' });
          return;
        }
        if (!/\.(mp4|mov|webm|mkv)$/i.test(inputPath)) {
          sendJson(400, { error: 'File yang dipilih bukan video (.mp4/.mov/.webm/.mkv).' });
          return;
        }

        const startTime = Date.now();
        const rawDur = getVideoDurationSec(path.relative(PUBLIC_DIR, inputPath).replace(/\\/g, '/'));
        if (!rawDur || rawDur <= 0.5) {
          sendJson(400, { error: 'Durasi video terlalu pendek atau gagal dibaca.' });
          return;
        }

        const maxInputSec = mode === 'boomerang' ? 10 : 20;
        const clippedRawDur = Math.min(rawDur, maxInputSec);
        const effDur = clippedRawDur * slowFactor;

        if (mode === 'crossfade' && effDur < 2.2) {
          sendJson(400, {
            error: `Durasi video terlalu pendek (${effDur.toFixed(1)}s) untuk Crossfade. Gunakan mode Boomerang atau aktifkan Slow 0.75x.`,
          });
          return;
        }

        fs.mkdirSync(FRAME_BACKGROUNDS_DIR, { recursive: true });
        const origBase = path.basename(inputPath, path.extname(inputPath))
          .replace(/(_loop_xfade|_loop_boomerang)(_slow)?$/i, '')
          .replace(/[^a-zA-Z0-9_-]/g, '_')
          .slice(0, 64) || 'bg_video';
        const modeTag = mode === 'boomerang' ? 'loop_boomerang' : 'loop_xfade';
        const slowTag = slowMo ? '_slow' : '';
        const outBaseName = `${origBase}_${modeTag}${slowTag}.mp4`;
        const outFullPath = path.join(FRAME_BACKGROUNDS_DIR, outBaseName);
        tempOutFullPath = path.join(FRAME_BACKGROUNDS_DIR, `${origBase}_${modeTag}${slowTag}.${Date.now()}.tmp.mp4`);
        const relOut = path.relative(PUBLIC_DIR, outFullPath).replace(/\\/g, '/');

        const ptsPrefix = slowMo ? `setpts=${slowFactor}*PTS,` : '';
        const scaleNorm = `${ptsPrefix}fps=30,scale='min(1080,iw)':'min(1920,ih)':force_original_aspect_ratio=decrease,scale=trunc(iw/2)*2:trunc(ih/2)*2,setsar=1,format=yuv420p`;

        let filterComplex = '';
        let ffInputArgs = [];
        if (mode === 'crossfade') {
          const safeDur = Math.max(2.0, effDur - 0.12);
          const fadeSec = Math.min(1.0, Math.max(0.45, Math.round(safeDur * 0.22 * 100) / 100));
          const offset = Math.max(0.2, Math.round((safeDur - 2 * fadeSec) * 1000) / 1000);
          const endTrim = Math.max(0.5, safeDur - fadeSec - (1 / 30));
          // Gunakan dual input + fps=30 SETELAH setpts agar xfade menerima CFR konstan tanpa deadlock buffer
          const inputClipArgs = rawDur > maxInputSec ? ['-t', String(maxInputSec), '-i', inputPath] : ['-i', inputPath];
          ffInputArgs = [...inputClipArgs, ...inputClipArgs];
          filterComplex =
            `[0:v]${scaleNorm},trim=start=${fadeSec.toFixed(3)}:end=${safeDur.toFixed(3)},setpts=PTS-STARTPTS,fps=30,settb=AVTB[body];` +
            `[1:v]${scaleNorm},trim=start=0:end=${fadeSec.toFixed(3)},setpts=PTS-STARTPTS,fps=30,settb=AVTB[head];` +
            `[body][head]xfade=transition=fade:duration=${fadeSec.toFixed(3)}:offset=${offset.toFixed(3)},` +
            `trim=start=0:end=${endTrim.toFixed(3)},setpts=PTS-STARTPTS,fps=30,format=yuv420p[outv]`;
        } else {
          // Boomerang: maju -> mundur (buang 1 frame duplikat di titik balik agar transisi mulus)
          ffInputArgs = rawDur > maxInputSec ? ['-t', String(maxInputSec), '-i', inputPath] : ['-i', inputPath];
          filterComplex =
            `[0:v]${scaleNorm},split=2[fwd][rev_in];` +
            `[rev_in]reverse,trim=start_frame=1,setpts=PTS-STARTPTS[rev];` +
            `[fwd][rev]concat=n=2:v=1:a=0,fps=30,format=yuv420p[outv]`;
        }

        const ffArgs = [
          '-y',
          ...ffInputArgs,
          '-filter_complex', filterComplex,
          '-map', '[outv]',
          '-an',
          '-c:v', 'libx264',
          '-preset', 'fast',
          '-crf', '19',
          '-pix_fmt', 'yuv420p',
          '-movflags', '+faststart',
          tempOutFullPath,
        ];

        await new Promise((resolve, reject) => {
          execFile('ffmpeg', ffArgs, { windowsHide: true, maxBuffer: 10 * 1024 * 1024 }, (err, _stdout, stderr) => {
            if (err) {
              const tail = String(stderr || err.message || '').trim().split(/\r?\n/).slice(-4).join(' | ');
              return reject(new Error(`FFmpeg gagal membuat loop halus: ${tail}`));
            }
            resolve();
          });
        });

        if (!fs.existsSync(tempOutFullPath) || fs.statSync(tempOutFullPath).size < 1024) {
          throw new Error('File hasil loop kosong atau tidak valid.');
        }

        if (fs.existsSync(outFullPath)) {
          await unlinkWithRetry(outFullPath);
        }
        fs.renameSync(tempOutFullPath, outFullPath);
        tempOutFullPath = '';

        const outDur = getVideoDurationSec(relOut);
        const sizeMB = Math.round((fs.statSync(outFullPath).size / (1024 * 1024)) * 100) / 100;
        const elapsedSec = Math.round(((Date.now() - startTime) / 1000) * 10) / 10;

        sendJson(200, {
          ok: true,
          filename: relOut,
          displayName: outBaseName,
          mode,
          slowMo,
          durationSec: outDur ? Math.round(outDur * 10) / 10 : null,
          sizeMB,
          elapsedSec,
        });
      } catch (err) {
        if (tempOutFullPath && fs.existsSync(tempOutFullPath)) {
          try { fs.unlinkSync(tempOutFullPath); } catch (_) { }
        }
        sendJson(500, { error: err.message || 'Gagal memproses video background loop halus.' });
      }
    });
    return;
  }

  // 4c-0. API: Enhance / Upscale Video untuk Video Bingkai (FFmpeg HD Cepat & Real-ESRGAN AI Vulkan)
  if (pathname === '/api/frame/enhance-video' && req.method === 'POST') {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', async () => {
      const sendJson = (code, obj) => {
        res.writeHead(code, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(obj));
      };
      let tmpWorkDir = '';
      try {
        const { videoSrc, mode = 'fast' } = JSON.parse(body || '{}');
        const cleanMode = mode === 'ai' ? 'ai' : 'fast';
        const inputPath = resolvePublicFilePath(videoSrc);
        if (!videoSrc || !inputPath || !fs.existsSync(inputPath)) {
          sendJson(404, { error: 'File video sumber tidak ditemukan. Pilih atau unggah video terlebih dahulu.' });
          return;
        }

        const startTime = Date.now();
        const dirPath = path.dirname(inputPath);
        const origBase = path.basename(inputPath, path.extname(inputPath))
          .replace(/(_hd|_aihd)$/i, '');
        const suffix = cleanMode === 'ai' ? '_aihd' : '_hd';
        const outBaseName = `${origBase}${suffix}.mp4`;
        const outFullPath = path.join(dirPath, outBaseName);
        const tempOutFullPath = path.join(dirPath, `${origBase}${suffix}.${Date.now()}.tmp.mp4`);
        const relOut = path.relative(PUBLIC_DIR, outFullPath).replace(/\\/g, '/');

        // Probe metadata video sumber (lebar, tinggi, fps, durasi, audio)
        const probeMeta = await new Promise((resolve) => {
          execFile('ffprobe', [
            '-v', 'error',
            '-show_entries', 'stream=codec_type,width,height,r_frame_rate,duration:format=duration',
            '-of', 'json',
            inputPath,
          ], { windowsHide: true }, (err, stdout) => {
            if (err) return resolve({ width: 720, height: 1280, fps: '30', durationSec: 12, hasAudio: true });
            try {
              const parsed = JSON.parse(stdout || '{}');
              const streams = Array.isArray(parsed.streams) ? parsed.streams : [];
              const vStream = streams.find(s => s.codec_type === 'video') || {};
              const hasAudio = streams.some(s => s.codec_type === 'audio');
              let fpsStr = '30';
              if (vStream.r_frame_rate && vStream.r_frame_rate.includes('/')) {
                const [num, den] = vStream.r_frame_rate.split('/').map(Number);
                if (num > 0 && den > 0) {
                  const val = Math.min(60, Math.max(15, Math.round((num / den) * 100) / 100));
                  fpsStr = String(val);
                }
              }
              const durVal = Number(vStream.duration || parsed.format?.duration) || 12;
              resolve({
                width: Number(vStream.width) || 720,
                height: Number(vStream.height) || 1280,
                fps: fpsStr,
                durationSec: durVal,
                hasAudio,
              });
            } catch (_) {
              resolve({ width: 720, height: 1280, fps: '30', durationSec: 12, hasAudio: true });
            }
          });
        });

        const emitEnhance = (percent, stage, message, extra = {}) => {
          broadcast('frame_enhance_progress', {
            videoSrc,
            mode: cleanMode,
            percent: Math.min(100, Math.max(0, Math.round(percent))),
            stage,
            message,
            ...extra,
          });
        };

        const runBin = (bin, args, cwdDir = __dirname) => new Promise((resolve, reject) => {
          const child = spawn(bin, args, { cwd: cwdDir, windowsHide: true });
          let errBuf = '';
          child.stderr.on('data', d => { errBuf += d.toString(); });
          child.on('error', reject);
          child.on('close', code => {
            if (code === 0) resolve();
            else reject(new Error(errBuf.trim().split('\n').slice(-4).join(' | ') || `${bin} exited with code ${code}`));
          });
        });

        const runFfmpegWithProgress = (args, estTotalFrames, basePct, spanPct, stage, labelPrefix) => new Promise((resolve, reject) => {
          const ff = spawn('ffmpeg', args, { cwd: __dirname, windowsHide: true });
          let errBuf = '';
          let lastEmit = 0;
          ff.stderr.on('data', chunk => {
            const s = chunk.toString();
            errBuf += s;
            const m = s.match(/frame=\s*(\d+)/);
            if (m && estTotalFrames > 0 && Date.now() - lastEmit > 250) {
              lastEmit = Date.now();
              const encF = Math.min(estTotalFrames, parseInt(m[1], 10) || 0);
              const pct = basePct + (encF / estTotalFrames) * spanPct;
              emitEnhance(pct, stage, `${labelPrefix}: ${encF} / ${estTotalFrames} frame`);
            }
          });
          ff.on('error', reject);
          ff.on('close', code => {
            if (code === 0) resolve();
            else reject(new Error(errBuf.trim().split('\n').slice(-4).join(' | ') || `ffmpeg exited ${code}`));
          });
        });

        const buildAudioArgs = (mapAudioInput = false) => {
          if (!probeMeta.hasAudio) return ['-an'];
          const base = mapAudioInput ? ['-map', '1:a:0?'] : [];
          return [...base, '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11', '-c:a', 'aac', '-b:a', '192k'];
        };

        const runEncodeWithAmfFallback = async (prefixArgs, audioArgs, outputPath, progressCfg) => {
          const commonTail = [
            ...audioArgs,
            '-pix_fmt', 'yuv420p',
            '-colorspace', 'bt709',
            '-color_primaries', 'bt709',
            '-color_trc', 'bt709',
            '-movflags', '+faststart',
          ];
          const amfArgs = [
            ...prefixArgs,
            '-c:v', 'h264_amf',
            '-quality', 'quality',
            '-qp_i', '18',
            '-qp_p', '18',
            ...commonTail,
            outputPath,
          ];
          try {
            await runFfmpegWithProgress(amfArgs, progressCfg.estFrames, progressCfg.basePct, progressCfg.spanPct, progressCfg.stage, progressCfg.label);
          } catch (amfErr) {
            appendLog(`[ENHANCE WARN] h264_amf fallback ke libx264 (${amfErr.message})`);
            const x264Args = [
              ...prefixArgs,
              '-c:v', 'libx264',
              '-crf', '17',
              '-preset', 'fast',
              ...commonTail,
              outputPath,
            ];
            await runFfmpegWithProgress(x264Args, progressCfg.estFrames, progressCfg.basePct, progressCfg.spanPct, progressCfg.stage, progressCfg.label);
          }
        };

        const runFastGpuShaderEnhance = async (reasonMsg) => {
          const rawW = Number(probeMeta.width) || 720;
          const rawH = Number(probeMeta.height) || 1280;
          const targetW = rawW < 1080 ? 1080 : (rawW % 2 === 0 ? rawW : rawW - 1);
          const rawScaledH = Math.round((rawH * targetW) / rawW);
          const targetH = rawScaledH % 2 === 0 ? rawScaledH : rawScaledH - 1;
          const fpsNum = parseFloat(probeMeta.fps) || 30;
          const estFrames = Math.max(1, Math.round((probeMeta.durationSec || 12) * fpsNum));
          const shaderRel = 'tools/shaders/FSRCNNX_x2_8-0-4-1.glsl';
          const hasShader = fs.existsSync(path.join(__dirname, shaderRel));
          const audioArgs = buildAudioArgs(false);

          emitEnhance(10, 'upscale', reasonMsg);
          if (hasShader && targetW > rawW) {
            appendLog(`[ENHANCE GPU] FSRCNNX x2 Vulkan + AMF (${rawW}x${rawH} -> ${targetW}x${targetH}): ${videoSrc}`);
            const shaderPrefix = [
              '-y',
              '-init_hw_device', 'vulkan=vk:0',
              '-filter_hw_device', 'vk',
              '-i', inputPath,
              '-vf', `libplacebo=w=${targetW}:h=${targetH}:custom_shader_path=${shaderRel},cas=strength=0.22,eq=contrast=1.03:saturation=1.05,format=yuv420p`,
            ];
            try {
              await runEncodeWithAmfFallback(shaderPrefix, audioArgs, tempOutFullPath, {
                estFrames,
                basePct: 12,
                spanPct: 86,
                stage: 'upscale',
                label: 'GPU Shader FSRCNNX',
              });
              emitEnhance(100, 'done', 'HD Kilat GPU Shader selesai!');
              return;
            } catch (shaderErr) {
              appendLog(`[ENHANCE WARN] libplacebo fallback ke FFmpeg CAS (${shaderErr.message})`);
            }
          }

          appendLog(`[ENHANCE FAST] FFmpeg CAS + AMF (${rawW}x${rawH} -> ${targetW}x${targetH}): ${videoSrc}`);
          const fastVf = [
            'hqdn3d=1.2:1.2:4:4',
            'cas=strength=0.40',
            'eq=contrast=1.04:saturation=1.06:gamma=1.02',
            `scale=${targetW}:${targetH}:flags=lanczos`,
          ].join(',');
          await runEncodeWithAmfFallback(['-y', '-i', inputPath, '-vf', fastVf], audioArgs, tempOutFullPath, {
            estFrames,
            basePct: 12,
            spanPct: 86,
            stage: 'upscale',
            label: 'HD Kilat GPU Encode',
          });
          emitEnhance(100, 'done', 'HD Kilat selesai!');
        };

        const esrganExe = path.join(__dirname, 'tools', 'realesrgan', 'realesrgan-ncnn-vulkan.exe');
        if (cleanMode === 'fast') {
          await runFastGpuShaderEnhance('Menjalankan GPU Shader FSRCNNX + AMD AMF...');
        } else if (probeMeta.width >= 960) {
          appendLog(`[AI UPSCALE SKIP 4K] Sumber sudah ${probeMeta.width}px (>=960px), dialihkan ke GPU Shader + CAS untuk hasil cepat tanpa 4K berlebih.`);
          await runFastGpuShaderEnhance('Sumber sudah HD, menjalankan GPU Shader 1080p kilat...');
        } else {
          if (!fs.existsSync(esrganExe)) {
            sendJson(400, { error: 'Binary Real-ESRGAN Vulkan belum terpasang di tools/realesrgan/.' });
            return;
          }
          const srcFps = parseFloat(probeMeta.fps) || 30;
          const aiFps = Math.min(30, srcFps);
          appendLog(`[AI UPSCALE] Real-ESRGAN 2x (-j 2:4:4, ${aiFps}fps) pada: ${videoSrc}`);
          tmpWorkDir = fs.mkdtempSync(path.join(os.tmpdir(), 'realesrgan-'));
          const framesIn = path.join(tmpWorkDir, 'in');
          const framesOut = path.join(tmpWorkDir, 'out');
          fs.mkdirSync(framesIn, { recursive: true });
          fs.mkdirSync(framesOut, { recursive: true });

          // 1. Ekstrak frame video dibatasi maksimal 30fps (0% -> 10%)
          emitEnhance(3, 'extract', 'Tahap 1/3 · Mengekstrak frame video...');
          const extractArgs = ['-y', '-i', inputPath];
          if (srcFps > 30.5) {
            extractArgs.push('-vf', `fps=${aiFps}`);
          }
          extractArgs.push('-qscale:v', '2', path.join(framesIn, 'frame_%06d.jpg'));
          await runBin('ffmpeg', extractArgs);

          const totalFrames = Math.max(1, fs.readdirSync(framesIn).filter(f => f.endsWith('.jpg')).length);
          emitEnhance(10, 'upscale', `Tahap 2/3 · AI Upscale GPU: 0 / ${totalFrames} frame (10%)`, {
            doneFrames: 0,
            totalFrames,
          });

          // 2. Upscale 2x Real-ESRGAN Vulkan (-j 2:4:4 untuk throughput RX 6600 lebih tinggi)
          const upscaleStartMs = Date.now();
          let pollTimer = setInterval(() => {
            try {
              const doneFrames = fs.readdirSync(framesOut).filter(f => f.endsWith('.jpg')).length;
              const ratio = Math.min(1, doneFrames / totalFrames);
              const pct = 10 + ratio * 78;
              let etaText = '';
              if (doneFrames >= 4 && ratio < 1) {
                const elapsed = (Date.now() - upscaleStartMs) / 1000;
                const remSec = Math.max(1, Math.round((elapsed / doneFrames) * (totalFrames - doneFrames)));
                etaText = remSec >= 60
                  ? ` · sisa ~${Math.floor(remSec / 60)}m ${remSec % 60}d`
                  : ` · sisa ~${remSec}d`;
              }
              emitEnhance(
                pct,
                'upscale',
                `Tahap 2/3 · AI Upscale GPU: ${doneFrames} / ${totalFrames} frame${etaText}`,
                { doneFrames, totalFrames }
              );
            } catch (_) { }
          }, 450);

          try {
            await runBin(esrganExe, [
              '-i', framesIn,
              '-o', framesOut,
              '-n', 'realesr-animevideov3',
              '-s', '2',
              '-j', '2:4:4',
              '-f', 'jpg',
              '-g', '0',
              '-m', path.join(path.dirname(esrganExe), 'models'),
            ], path.dirname(esrganExe));
          } finally {
            clearInterval(pollTimer);
          }

          // 3. Gabungkan kembali frame AI HD + audio asli memakai GPU AMD AMF (88% -> 99%)
          emitEnhance(89, 'encode', `Tahap 3/3 · Menyusun ${totalFrames} frame HD & audio via GPU...`, {
            doneFrames: totalFrames,
            totalFrames,
          });
          const vfReassemble = probeMeta.width * 2 > 1440
            ? 'scale=1080:-2:flags=lanczos,eq=contrast=1.02:saturation=1.04'
            : 'scale=trunc(iw/2)*2:trunc(ih/2)*2,eq=contrast=1.02:saturation=1.04';
          const rePrefix = [
            '-y',
            '-framerate', String(aiFps),
            '-i', path.join(framesOut, 'frame_%06d.jpg'),
            '-i', inputPath,
            '-map', '0:v:0',
            '-vf', vfReassemble,
          ];
          const reAudio = [...buildAudioArgs(true), '-shortest'];
          await runEncodeWithAmfFallback(rePrefix, reAudio, tempOutFullPath, {
            estFrames: totalFrames,
            basePct: 89,
            spanPct: 10,
            stage: 'encode',
            label: 'Tahap 3/3 · Menyusun MP4 HD',
          });
          emitEnhance(100, 'done', 'AI Upscale selesai!');
        }

        const unlinkWithRetry = async (targetPath, maxAttempts = 6, delayMs = 250) => {
          for (let attempt = 1; attempt <= maxAttempts; attempt++) {
            if (!fs.existsSync(targetPath)) return true;
            try {
              fs.unlinkSync(targetPath);
              return true;
            } catch (delErr) {
              const code = String(delErr?.code || '');
              const retryable = code === 'EBUSY' || code === 'EPERM' || code === 'EACCES';
              if (!retryable || attempt === maxAttempts) {
                throw delErr;
              }
              await new Promise(r => setTimeout(r, delayMs * attempt));
            }
          }
          return !fs.existsSync(targetPath);
        };

        // Ganti file tujuan secara atomik lalu hapus video sumber lama agar folder tetap bersih
        if (fs.existsSync(outFullPath)) {
          try { await unlinkWithRetry(outFullPath); } catch (_) { }
        }
        fs.renameSync(tempOutFullPath, outFullPath);

        const resolvedOut = path.resolve(outFullPath);
        const frameStudioRoot = path.resolve(PUBLIC_DIR, 'frame-studio');
        const isIsolatedProjectDir = path.resolve(path.dirname(dirPath)) === frameStudioRoot;
        const filesToCleanup = new Set();
        if (path.resolve(inputPath) !== resolvedOut && fs.existsSync(inputPath)) {
          filesToCleanup.add(path.resolve(inputPath));
        }
        if (isIsolatedProjectDir && fs.existsSync(dirPath)) {
          try {
            for (const entry of fs.readdirSync(dirPath)) {
              if (!/\.(mp4|mov|webm|mkv)$/i.test(entry)) continue;
              const full = path.resolve(dirPath, entry);
              if (full !== resolvedOut) {
                filesToCleanup.add(full);
              }
            }
          } catch (_) { }
        }

        for (const oldFile of filesToCleanup) {
          const relOld = path.relative(PUBLIC_DIR, oldFile).replace(/\\/g, '/');
          try {
            await unlinkWithRetry(oldFile);
            appendLog(`[CLEANUP] Video lama dihapus otomatis: ${relOld}`);
          } catch (delErr) {
            appendLog(`[CLEANUP WARN] Video lama gagal dihapus (${relOld}: ${delErr.message})`);
          }
        }

        const stat = fs.statSync(outFullPath);
        const durationSec = getVideoDurationSec(relOut);
        const elapsedSec = ((Date.now() - startTime) / 1000).toFixed(1);
        syncBundlePublic();
        fileWatcher.notifyFileChange('assets', relOut);
        appendLog(`[ENHANCE SELESAI] ${relOut} (${(stat.size / (1024 * 1024)).toFixed(1)} MB) dalam ${elapsedSec}s.`);

        sendJson(200, {
          success: true,
          filename: relOut,
          displayName: outBaseName,
          sizeMB: (stat.size / (1024 * 1024)).toFixed(1),
          durationSec: durationSec ? Math.round(durationSec * 10) / 10 : null,
          mode: cleanMode,
          elapsedSec,
        });
      } catch (err) {
        appendLog(`[ENHANCE ERROR] ${err.message}`);
        sendJson(500, { error: `Gagal meningkatkan kualitas video: ${err.message}` });
      } finally {
        if (tmpWorkDir && fs.existsSync(tmpWorkDir)) {
          try { fs.rmSync(tmpWorkDir, { recursive: true, force: true }); } catch (_) { }
        }
      }
    });
    return;
  }

  if (pathname === '/api/frame/download-url' && req.method === 'POST') {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', async () => {
      let responded = false;
      const sendJsonOnce = (statusCode, payload) => {
        if (responded) return;
        responded = true;
        res.writeHead(statusCode, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(payload));
      };

      try {
        const { url, projectId } = JSON.parse(body || '{}');
        const cleanUrl = String(url || '').trim();
        const safeFrameProjId = String(projectId || '')
          .toLowerCase()
          .replace(/[^a-z0-9_-]/g, '-')
          .replace(/-+/g, '-')
          .replace(/^-|-$/g, '');
        if (!cleanUrl) {
          sendJsonOnce(400, { error: 'Tempel link video TikTok atau Instagram terlebih dahulu.' });
          return;
        }

        let parsedUrl;
        try {
          parsedUrl = new URL(cleanUrl);
        } catch (_) {
          sendJsonOnce(400, { error: 'Format URL tidak valid. Pastikan diawali https://' });
          return;
        }

        if (parsedUrl.protocol !== 'https:' && parsedUrl.protocol !== 'http:') {
          sendJsonOnce(400, { error: 'Hanya protokol HTTP/HTTPS yang didukung.' });
          return;
        }

        const hostLower = (parsedUrl.hostname || '').toLowerCase();
        const isPrivateHost =
          hostLower === 'localhost' ||
          hostLower === '::1' ||
          hostLower.startsWith('127.') ||
          hostLower.startsWith('10.') ||
          hostLower.startsWith('192.168.') ||
          hostLower.startsWith('169.254.') ||
          hostLower.startsWith('0.') ||
          /^172\.(1[6-9]|2\d|3[0-1])\./.test(hostLower);

        if (isPrivateHost) {
          sendJsonOnce(403, { error: 'URL jaringan lokal tidak diizinkan.' });
          return;
        }

        const targetFrameDir = safeFrameProjId
          ? path.join(FRAME_STUDIO_PUBLIC_DIR, safeFrameProjId)
          : FRAME_STUDIO_PUBLIC_DIR;
        const targetRelPrefix = safeFrameProjId
          ? `frame-studio/${safeFrameProjId}`
          : 'frame-studio';

        if (!fs.existsSync(targetFrameDir)) {
          fs.mkdirSync(targetFrameDir, { recursive: true });
        }

        const isTikTok = hostLower.includes('tiktok.com');
        const platformTag = isTikTok
          ? 'tiktok'
          : (hostLower.includes('instagram') ? 'ig' : 'social');
        const stamp = Date.now();
        const basePrefix = `${platformTag}_${stamp}`;

        appendLog(`[DOWNLOAD] Mengambil video dari ${parsedUrl.hostname}...`);
        broadcast('frame_download_progress', {
          step: 'downloading',
          percent: 10,
          message: `Menghubungi ${parsedUrl.hostname}...`,
        });

        // Helper: Stream download URL langsung ke disk dengan progres SSE
        const downloadDirectStreamToFile = async (mediaUrl, destPath) => {
          const resolvedUrl = mediaUrl.startsWith('http')
            ? mediaUrl
            : new URL(mediaUrl, 'https://www.tikwm.com').toString();

          const tryFetch = async (withReferer) => {
            const headers = {
              'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
            };
            if (withReferer) {
              headers.Referer = resolvedUrl.includes('tikwm.com') ? 'https://www.tikwm.com/' : 'https://www.tiktok.com/';
            }
            return fetch(resolvedUrl, {
              headers,
              redirect: 'follow',
              signal: AbortSignal.timeout(45000),
            });
          };

          let dlRes = await tryFetch(true);
          if (!dlRes.ok) {
            dlRes = await tryFetch(false);
          }
          if (!dlRes.ok || !dlRes.body) {
            throw new Error(`HTTP ${dlRes.status}`);
          }

          const totalBytes = parseInt(dlRes.headers.get('content-length') || '0', 10);
          let receivedBytes = 0;
          let lastPctSent = 0;
          const fileStream = fs.createWriteStream(destPath);

          try {
            for await (const chunk of dlRes.body) {
              receivedBytes += chunk.length;
              if (!fileStream.write(chunk)) {
                await new Promise(r => fileStream.once('drain', r));
              }
              if (totalBytes > 0) {
                const pct = Math.min(92, Math.max(18, Math.round((receivedBytes / totalBytes) * 90)));
                if (pct - lastPctSent >= 8) {
                  lastPctSent = pct;
                  broadcast('frame_download_progress', {
                    step: 'downloading',
                    percent: pct,
                    message: `Mengunduh video (${pct}%)...`,
                  });
                }
              }
            }
            await new Promise((resolve, reject) => {
              fileStream.end(err => (err ? reject(err) : resolve()));
            });
          } catch (streamErr) {
            fileStream.destroy();
            try { if (fs.existsSync(destPath)) fs.unlinkSync(destPath); } catch (_) { }
            throw streamErr;
          }

          const st = fs.statSync(destPath);
          if (st.size < 10240) {
            try { fs.unlinkSync(destPath); } catch (_) { }
            throw new Error('Ukuran file video terlalu kecil / tidak valid');
          }
        };

        // Helper: Pastikan codec video H.264 agar 100% tampil mulus di Chrome Live Preview & Remotion
        const ensureH264Compatible = async (filePath) => {
          const codec = await new Promise(resolve => {
            const p = spawn('ffprobe', [
              '-v', 'error',
              '-select_streams', 'v:0',
              '-show_entries', 'stream=codec_name',
              '-of', 'default=noprint_wrappers=1:nokey=1',
              filePath,
            ], { windowsHide: true });
            let out = '';
            p.stdout.on('data', d => { out += d.toString(); });
            p.on('close', () => resolve(out.trim().toLowerCase()));
            p.on('error', () => resolve('h264'));
          });

          if (!codec || codec === 'h264') return;

          appendLog(`[CODEC] Video memakai codec '${codec}'. Mengonversi cepat ke H.264 agar lancar di pratinjau & render...`);
          broadcast('frame_download_progress', {
            step: 'downloading',
            percent: 95,
            message: 'Menyesuaikan format video H.264...',
          });

          const h264Temp = `${filePath}.h264.mp4`;
          const ok = await new Promise(resolve => {
            const ff = spawn('ffmpeg', [
              '-y', '-i', filePath,
              '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '19', '-pix_fmt', 'yuv420p',
              '-c:a', 'aac', '-b:a', '160k',
              '-movflags', '+faststart',
              h264Temp,
            ], { windowsHide: true });
            ff.on('close', c => resolve(c === 0 && fs.existsSync(h264Temp)));
            ff.on('error', () => resolve(false));
          });

          if (ok) {
            safeReplaceFile(h264Temp, filePath);
          } else if (fs.existsSync(h264Temp)) {
            try { fs.unlinkSync(h264Temp); } catch (_) { }
          }
        };

        let savedFileName = null;
        let videoCaptionTitle = '';

        // KHUSUS TIKTOK (TERMASUK VIDEO KERANJANG KUNING / TIKTOK SHOP):
        // Gunakan 4 mesin Node.js berurutan tanpa yt-dlp sama sekali:
        // 1) Native Aweme Mobile Feed API (@tobyg74/tiktok-api-dl v1 - langsung dari IP lokal Indonesia)
        // 2) MusicalDown HD (@tobyg74/tiktok-api-dl v3)
        // 3) TikWM HD (dengan auto-retry bila terkena jeda 1 detik)
        // 4) SSSTik (@tobyg74/tiktok-api-dl v2)
        if (isTikTok) {
          const targetDest = path.join(targetFrameDir, `${basePrefix}.mp4`);
          const flattenUrls = (...items) => {
            const list = [];
            for (const it of items) {
              if (!it) continue;
              if (Array.isArray(it)) {
                for (const sub of it) {
                  if (typeof sub === 'string' && sub.trim()) list.push(sub.trim());
                }
              } else if (typeof it === 'string' && it.trim()) {
                list.push(it.trim());
              }
            }
            return [...new Set(list)];
          };

          const tryCandidateUrls = async (urls, engineName) => {
            for (const u of urls) {
              try {
                await downloadDirectStreamToFile(u, targetDest);
                appendLog(`[TIKTOK ${engineName}] Berhasil mengunduh stream video.`);
                return true;
              } catch (_) { }
            }
            return false;
          };

          let detectedImagePost = false;

          // Mesin 1: Native Aweme Mobile Feed (v1) - Paling tahan terhadap video Keranjang Kuning Indonesia
          try {
            broadcast('frame_download_progress', {
              step: 'downloading',
              percent: 14,
              message: 'Mengekstrak stream asli TikTok (Mesin 1 - Aweme Feed)...',
            });
            const rV1 = await Tiktok.Downloader(cleanUrl, { version: 'v1' });
            if (rV1?.status === 'success' && rV1.result) {
              if (rV1.result.type === 'image') {
                detectedImagePost = true;
              } else {
                videoCaptionTitle = String(rV1.result.desc || '').trim();
                const urls = flattenUrls(rV1.result.video?.playAddr, rV1.result.video?.downloadAddr);
                if (await tryCandidateUrls(urls, 'v1-Aweme')) {
                  savedFileName = `${basePrefix}.mp4`;
                }
              }
            }
          } catch (e1) {
            appendLog(`[TIKTOK v1 WARN] ${e1.message}`);
          }

          if (detectedImagePost) {
            const msg = 'Link TikTok tersebut berupa slide foto (bukan video). Silakan tempel link postingan video TikTok.';
            broadcast('frame_download_progress', { step: 'error', percent: 0, message: msg });
            sendJsonOnce(422, { error: msg });
            return;
          }

          // Mesin 2: MusicalDown HD (v3)
          if (!savedFileName) {
            try {
              broadcast('frame_download_progress', {
                step: 'downloading',
                percent: 22,
                message: 'Mencoba ekstraktor cadangan (Mesin 2 - MusicalDown HD)...',
              });
              const rV3 = await Tiktok.Downloader(cleanUrl, { version: 'v3' });
              if (rV3?.status === 'success' && rV3.result) {
                if (!videoCaptionTitle) videoCaptionTitle = String(rV3.result.desc || '').trim();
                const urls = flattenUrls(rV3.result.videoHD, rV3.result.videoSD, rV3.result.videoWatermark);
                if (await tryCandidateUrls(urls, 'v3-MusicalDown')) {
                  savedFileName = `${basePrefix}.mp4`;
                }
              }
            } catch (e3) {
              appendLog(`[TIKTOK v3 WARN] ${e3.message}`);
            }
          }

          // Mesin 3: TikWM API (dengan retry otomatis jika terkena batas 1 req/detik)
          if (!savedFileName) {
            try {
              broadcast('frame_download_progress', {
                step: 'downloading',
                percent: 28,
                message: 'Mencoba ekstraktor cadangan (Mesin 3 - TikWM HD)...',
              });
              const fetchTikWm = async () => {
                const apiRes = await fetch('https://www.tikwm.com/api/', {
                  method: 'POST',
                  headers: {
                    'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
                    'Accept': 'application/json',
                    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0.0.0 Safari/537.36',
                  },
                  body: new URLSearchParams({ url: cleanUrl, hd: '1' }).toString(),
                  signal: AbortSignal.timeout(15000),
                });
                return apiRes.json();
              };
              let apiJson = await fetchTikWm();
              if (apiJson && apiJson.code === -1 && /limit/i.test(String(apiJson.msg || ''))) {
                await new Promise(r => setTimeout(r, 1250));
                apiJson = await fetchTikWm();
              }
              if (apiJson && apiJson.code === 0 && apiJson.data) {
                if (!videoCaptionTitle) videoCaptionTitle = String(apiJson.data.title || '').trim();
                const urls = flattenUrls(apiJson.data.hdplay, apiJson.data.play, apiJson.data.wmplay);
                if (await tryCandidateUrls(urls, 'TikWM')) {
                  savedFileName = `${basePrefix}.mp4`;
                }
              }
            } catch (eTw) {
              appendLog(`[TIKTOK TikWM WARN] ${eTw.message}`);
            }
          }

          // Mesin 4: SSSTik (v2)
          if (!savedFileName) {
            try {
              broadcast('frame_download_progress', {
                step: 'downloading',
                percent: 34,
                message: 'Mencoba ekstraktor cadangan (Mesin 4 - SSSTik)...',
              });
              const rV2 = await Tiktok.Downloader(cleanUrl, { version: 'v2' });
              if (rV2?.status === 'success' && rV2.result) {
                if (!videoCaptionTitle) videoCaptionTitle = String(rV2.result.desc || '').trim();
                const urls = flattenUrls(rV2.result.video?.playAddr);
                if (await tryCandidateUrls(urls, 'v2-SSSTik')) {
                  savedFileName = `${basePrefix}.mp4`;
                }
              }
            } catch (e2) {
              appendLog(`[TIKTOK v2 WARN] ${e2.message}`);
            }
          }

          if (!savedFileName) {
            const msg = 'Keempat mesin ekstraktor TikTok belum berhasil mengambil video ini (kemungkinan video diprivat atau dibatasi kreator). Silakan unggah file MP4 manual.';
            appendLog(`[TIKTOK ERROR] ${msg}`);
            broadcast('frame_download_progress', { step: 'error', percent: 0, message: msg });
            sendJsonOnce(422, { error: msg });
            return;
          }
        }

        // KHUSUS NON-TIKTOK (Instagram Reels, dll.)
        if (!savedFileName && !isTikTok) {
          const outTemplate = path.join(targetFrameDir, `${basePrefix}.%(ext)s`);
          const runYtDlpAttempt = (extraArgs = []) => new Promise(resolve => {
            const ytdlpArgs = [
              '--no-playlist',
              '--no-warnings',
              '--newline',
              ...extraArgs,
              '-f',
              'mp4/bestvideo[ext=mp4]+bestaudio[ext=m4a]/best[ext=mp4]/best',
              '--merge-output-format',
              'mp4',
              '-o',
              outTemplate,
              cleanUrl,
            ];
            const child = spawn('yt-dlp', ytdlpArgs, { cwd: __dirname, windowsHide: true });
            let errText = '';
            const timer = setTimeout(() => {
              try { child.kill(); } catch (_) { }
              resolve({ code: -1, errText: 'Timeout 90 detik' });
            }, 90000);

            child.stdout.on('data', chunk => {
              for (const rawLine of chunk.toString().split(/\r?\n/)) {
                const pctMatch = rawLine.match(/(\d+(?:\.\d+)?)%/);
                if (pctMatch) {
                  const pct = Math.min(92, Math.max(15, Math.round(parseFloat(pctMatch[1]))));
                  broadcast('frame_download_progress', {
                    step: 'downloading',
                    percent: pct,
                    message: `Mengunduh video (${pct}%)...`,
                  });
                }
              }
            });
            child.stderr.on('data', d => { errText += d.toString(); });
            child.on('error', e => {
              clearTimeout(timer);
              resolve({ code: -1, errText: e.message });
            });
            child.on('close', code => {
              clearTimeout(timer);
              const found = fs.existsSync(targetFrameDir)
                ? fs.readdirSync(targetFrameDir).find(
                  f => f.startsWith(basePrefix) && !f.endsWith('.part') && !f.endsWith('.ytdl')
                )
                : null;
              resolve({ code, found, errText });
            });
          });

          let attempt = await runYtDlpAttempt();
          if ((!attempt.found || attempt.code !== 0) && hostLower.includes('instagram')) {
            // Coba sekali lagi dengan sesi browser lokal bila IG meminta cookie publik
            attempt = await runYtDlpAttempt(['--cookies-from-browser', 'edge']);
          }

          if (attempt.found && attempt.code === 0) {
            savedFileName = attempt.found;
          } else {
            const cleanErr = String(attempt.errText || '').trim().split(/\r?\n/).pop() || 'Link tidak dapat diakses';
            const msg = `Gagal mengambil video dari link tersebut (${cleanErr.slice(0, 140)}). Pastikan link publik atau unggah file MP4 manual.`;
            appendLog(`[DOWNLOAD ERROR] ${msg}`);
            broadcast('frame_download_progress', { step: 'error', percent: 0, message: msg });
            sendJsonOnce(422, { error: msg });
            return;
          }
        }

        const fullSavedPath = path.join(targetFrameDir, savedFileName);
        await ensureH264Compatible(fullSavedPath);

        const stat = fs.statSync(fullSavedPath);
        const sizeMB = (stat.size / (1024 * 1024)).toFixed(1);
        const relPath = `${targetRelPrefix}/${savedFileName}`;
        const durationSec = getVideoDurationSec(relPath) || 12;

        syncSingleFileToCachedBundle(relPath);
        fileWatcher.notifyFileChange('assets', relPath);
        appendLog(`[DOWNLOAD SUKSES] Video tersimpan ke public/${relPath} (${sizeMB} MB · ${durationSec.toFixed(1)}s)`);
        broadcast('frame_download_progress', {
          step: 'done',
          percent: 100,
          filename: relPath,
          message: `Berhasil diambil tanpa watermark (${sizeMB} MB · ${durationSec.toFixed(1)}s)`,
        });

        sendJsonOnce(200, {
          success: true,
          filename: relPath,
          sizeMB,
          durationSec: Math.round(durationSec * 10) / 10,
          title: videoCaptionTitle,
        });
      } catch (err) {
        sendJsonOnce(500, { error: err.message });
      }
    });
    return;
  }

  // 6. API: Get Available Assets in public/ (Terisolasi penuh antara Mode 1 productId vs Mode 2 frameProjectId)
  if (pathname === '/api/assets' && req.method === 'GET') {
    try {
      const productId = urlObj.searchParams.get('productId') || '';
      const safeProductId = productId.toLowerCase().replace(/[^a-z0-9_-]/g, '-');
      const isFrameModeQuery = urlObj.searchParams.has('frameProjectId');
      const frameProjectId = urlObj.searchParams.get('frameProjectId') || '';
      const safeFrameProjectId = frameProjectId
        .toLowerCase()
        .replace(/[^a-z0-9_-]/g, '-')
        .replace(/-+/g, '-')
        .replace(/^-|-$/g, '');

      const voiceOvers = [];
      const videos = [];
      const transcripts = [];
      const images = [];

      // Helper untuk scan folder dan mengisi daftar aset
      const scanDir = (dirPath, relPrefix = '', scopeLabel = '') => {
        if (!fs.existsSync(dirPath)) return;
        const entries = fs.readdirSync(dirPath);
        for (const f of entries) {
          const fullPath = path.join(dirPath, f);
          const stat = fs.statSync(fullPath);
          if (stat.isDirectory()) continue;

          const relName = relPrefix ? `${relPrefix}/${f}` : f;
          const ext = path.extname(f).toLowerCase();

          if (ext === '.mp3' || ext === '.wav' || ext === '.m4a' || ext === '.aac') {
            const jsonName = relName.replace(/\.[^/.]+$/, '.json');
            const jsonPath = path.join(PUBLIC_DIR, jsonName);
            let wordsCount = 0;
            if (fs.existsSync(jsonPath)) {
              try {
                const data = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
                if (Array.isArray(data)) wordsCount = data.length;
              } catch { }
            }
            const voDur = getVideoDurationSec(relName);
            voiceOvers.push({
              name: relName,
              displayName: scopeLabel ? `[${scopeLabel}] ${f}` : f,
              scope: scopeLabel || 'global',
              wordsCount,
              hasTranscript: fs.existsSync(jsonPath),
              durationSec: voDur ? Math.round(voDur * 10) / 10 : null,
            });
          } else if (ext === '.mp4' || ext === '.mov') {
            const dur = getVideoDurationSec(relName);
            videos.push({
              name: relName,
              displayName: scopeLabel ? `[${scopeLabel}] ${f}` : f,
              scope: scopeLabel || 'global',
              durationSec: dur ? Math.round(dur * 10) / 10 : null,
            });
          } else if (ext === '.json') {
            transcripts.push({
              name: relName,
              displayName: scopeLabel ? `[${scopeLabel}] ${f}` : f,
              scope: scopeLabel || 'global',
            });
          } else if (ext === '.jpg' || ext === '.jpeg' || ext === '.png' || ext === '.webp') {
            images.push({
              name: relName,
              displayName: scopeLabel ? `[${scopeLabel}] ${f}` : f,
              scope: scopeLabel || 'global',
            });
          }
        }
      };

      const bgVideos = [];

      if (isFrameModeQuery) {
        // MODE 2 (Video Bingkai):
        // - Video utama tetap terisolasi per proyek (frame-studio/<id>/) agar tidak tercampur produk lain
        // - Foto & Video Background Sendiri bersifat BERSAMA untuk seluruh proyek (frame-backgrounds/ + foto lama di frame-studio/*/)
        if (safeFrameProjectId) {
          const frameProjDir = path.join(FRAME_STUDIO_PUBLIC_DIR, safeFrameProjectId);
          scanDir(frameProjDir, `frame-studio/${safeFrameProjectId}`, '');
        }
        const seenImgNames = new Set(images.map(i => i.name));
        const seenBgVidNames = new Set();
        const collectSharedBgMedia = (dirPath, relPrefix, includeVideos = false) => {
          if (!fs.existsSync(dirPath)) return;
          for (const f of fs.readdirSync(dirPath)) {
            const fullPath = path.join(dirPath, f);
            try {
              if (fs.statSync(fullPath).isDirectory()) continue;
            } catch (_) { continue; }
            const relName = `${relPrefix}/${f}`;
            if (/\.(jpe?g|png|webp)$/i.test(f)) {
              if (seenImgNames.has(relName)) continue;
              seenImgNames.add(relName);
              images.push({ name: relName, displayName: f, scope: 'shared-bg' });
            } else if (includeVideos && /\.(mp4|mov|webm|mkv)$/i.test(f)) {
              if (seenBgVidNames.has(relName)) continue;
              seenBgVidNames.add(relName);
              const dur = getVideoDurationSec(relName);
              bgVideos.push({
                name: relName,
                displayName: f,
                durationSec: dur ? Math.round(dur * 10) / 10 : null,
                scope: 'shared-bg',
              });
            }
          }
        };
        // 1) Folder background bersama (public/frame-backgrounds/ — mendukung foto & video looping)
        collectSharedBgMedia(FRAME_BACKGROUNDS_DIR, 'frame-backgrounds', true);
        // 2) Foto background lama yang sudah terlanjur diupload di folder proyek lain (public/frame-studio/*/)
        if (fs.existsSync(FRAME_STUDIO_PUBLIC_DIR)) {
          for (const sub of fs.readdirSync(FRAME_STUDIO_PUBLIC_DIR)) {
            const subPath = path.join(FRAME_STUDIO_PUBLIC_DIR, sub);
            try {
              if (fs.statSync(subPath).isDirectory()) {
                collectSharedBgMedia(subPath, `frame-studio/${sub}`, false);
              }
            } catch (_) { }
          }
        }
      } else {
        // MODE 1 (Video Review 4 Babak): Scan folder khusus produk + aset umum root public/
        if (safeProductId) {
          const productDir = path.join(PUBLIC_DIR, 'products', safeProductId);
          scanDir(productDir, `products/${safeProductId}`, 'Produk');
        }
        scanDir(PUBLIC_DIR, '', safeProductId ? 'Umum' : '');
      }

      // 2b. Scan preset tekstur background di public/backgrounds/
      const backgrounds = [];
      const bgDir = path.join(PUBLIC_DIR, 'backgrounds');
      if (fs.existsSync(bgDir)) {
        try {
          for (const bf of fs.readdirSync(bgDir)) {
            if (/\.(jpe?g|png|webp)$/i.test(bf)) {
              backgrounds.push({ name: `backgrounds/${bf}`, displayName: bf });
            }
          }
        } catch { }
      }

      // Scan BGM files (in public/ or public/bgm/)
      const bgms = [];
      const bgmDir = path.join(PUBLIC_DIR, 'bgm');
      if (fs.existsSync(bgmDir)) {
        try {
          for (const bf of fs.readdirSync(bgmDir)) {
            if (/\.(mp3|wav|m4a|aac)$/i.test(bf)) {
              bgms.push({ name: `bgm/${bf}`, displayName: bf });
            }
          }
        } catch { }
      }
      for (const vo of voiceOvers) {
        if (/bgm|music|backsound|soundtrack|instrumental/i.test(vo.name)) {
          bgms.push({ name: vo.name, displayName: vo.displayName || vo.name });
        }
      }

      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ voiceOvers, videos, transcripts, bgms, images, backgrounds, bgVideos }));
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: err.message }));
    }
    return;
  }

  // 7. API: Upload File (Terisolasi penuh per produk Mode 1 atau per proyek Mode 2 frame-studio/<frameProjectId>)
  if (pathname === '/api/upload' && req.method === 'POST') {
    const rawFilename = urlObj.searchParams.get('filename') || 'upload.mp4';
    const productId = urlObj.searchParams.get('productId') || '';
    const customFolder = urlObj.searchParams.get('folder') || '';
    const frameProjectId = urlObj.searchParams.get('frameProjectId') || '';
    const safeFrameProjId = frameProjectId
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '');
    const safeFilename = path.basename(rawFilename).replace(/[^\w.-]/g, '_');

    let targetDir = PUBLIC_DIR;
    let relPath = safeFilename;

    if (customFolder === 'frame-backgrounds') {
      targetDir = FRAME_BACKGROUNDS_DIR;
      if (!fs.existsSync(targetDir)) {
        fs.mkdirSync(targetDir, { recursive: true });
      }
      relPath = `frame-backgrounds/${safeFilename}`;
    } else if (customFolder === 'frame-studio') {
      targetDir = safeFrameProjId
        ? path.join(FRAME_STUDIO_PUBLIC_DIR, safeFrameProjId)
        : FRAME_STUDIO_PUBLIC_DIR;
      if (!fs.existsSync(targetDir)) {
        fs.mkdirSync(targetDir, { recursive: true });
      }
      relPath = safeFrameProjId
        ? `frame-studio/${safeFrameProjId}/${safeFilename}`
        : `frame-studio/${safeFilename}`;
    } else if (productId) {
      const safeProductId = productId.toLowerCase().replace(/[^a-z0-9_-]/g, '-');
      targetDir = path.join(PUBLIC_DIR, 'products', safeProductId);
      if (!fs.existsSync(targetDir)) {
        fs.mkdirSync(targetDir, { recursive: true });
      }
      relPath = `products/${safeProductId}/${safeFilename}`;
    }

    const targetPath = path.join(targetDir, safeFilename);
    const tempPath = `${targetPath}.part`;

    appendLog(`[UPLOAD] Menerima unggahan file: public/${relPath}...`);
    // Gunakan buffer 4MB dan tulis ke file .part terlebih dahulu agar fs.watch tidak memicu scan/sync di tengah upload
    const writeStream = fs.createWriteStream(tempPath, { highWaterMark: 4 * 1024 * 1024 });

    const cleanupTemp = () => {
      try { if (fs.existsSync(tempPath)) fs.unlinkSync(tempPath); } catch (_) { }
    };

    req.on('aborted', () => {
      writeStream.destroy();
      cleanupTemp();
    });

    req.pipe(writeStream);
    writeStream.on('finish', async () => {
      try {
        await fs.promises.rename(tempPath, targetPath);
        const stat = await fs.promises.stat(targetPath);
        const sizeMB = (stat.size / (1024 * 1024)).toFixed(1);
        appendLog(`[UPLOAD] File tersimpan: public/${relPath} (${sizeMB} MB)`);
        syncSingleFileToCachedBundle(relPath);
        fileWatcher.notifyFileChange('assets', relPath);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: true, filename: relPath, sizeMB }));
      } catch (err) {
        cleanupTemp();
        appendLog(`[ERROR] Gagal memfinalisasi unggahan: ${err.message}`);
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: err.message }));
      }
    });
    writeStream.on('error', (err) => {
      cleanupTemp();
      appendLog(`[ERROR] Gagal menyimpan unggahan: ${err.message}`);
      if (!res.headersSent) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: err.message }));
      }
    });
    return;
  }

  // 8. API: Trigger Whisper Transcription
  if (pathname === '/api/transcribe' && req.method === 'POST') {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', () => {
      try {
        const { filename, model } = JSON.parse(body);
        if (!filename) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'Parameter filename wajib diisi' }));
          return;
        }

        // Cari file secara path relatif langsung, atau lewat resolvePublicFilePath yang mendukung subfolder produk
        let inputPath = resolvePublicFilePath(filename);
        let relFilename = path.relative(PUBLIC_DIR, inputPath).replace(/\\/g, '/');
        if (!fs.existsSync(inputPath)) {
          res.writeHead(404, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: `File public/${filename} tidak ditemukan` }));
          return;
        }

        appendLog(`[WHISPER] Memulai auto-transcribe: public/${relFilename}...`);
        const whisperModel = model || 'small';
        const child = spawn('node', ['scripts/transcribe.mjs', inputPath, '--model', whisperModel, '--force'], {
          cwd: __dirname,
          windowsHide: true,
        });

        child.stdout.on('data', chunk => {
          for (const l of chunk.toString().split('\n')) {
            const line = l.trim();
            if (line) appendLog(`[WHISPER] ${line}`);
          }
        });

        child.stderr.on('data', chunk => {
          for (const l of chunk.toString().split('\n')) {
            const line = l.trim();
            if (line) appendLog(`[WHISPER ERR] ${line}`);
          }
        });

        child.on('error', err => {
          appendLog(`[WHISPER ERROR] Gagal menjalankan transkripsi: ${err.message}`);
          broadcast('transcribe-error', { filename: relFilename, error: err.message });
        });

        child.on('close', code => {
          const jsonFile = relFilename.replace(/\.[^/.]+$/, '.json');
          const jsonPath = path.join(path.dirname(inputPath), path.basename(jsonFile));
          if (code !== 0 || !fs.existsSync(jsonPath)) {
            const msg = `Proses Whisper berhenti dengan kode ${code}`;
            appendLog(`[WHISPER ERROR] ${msg}`);
            broadcast('transcribe-error', { filename: relFilename, error: msg });
            return;
          }
          let wordsCount = 0;
          try {
            wordsCount = JSON.parse(fs.readFileSync(jsonPath, 'utf8')).length;
          } catch { }
          appendLog(`[WHISPER] Transkripsi selesai (code ${code}). Kata tersinkron: ${wordsCount}`);
          syncBundlePublic();
          broadcast('transcribe-done', { filename: relFilename, jsonFile, wordsCount });
        });

        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: true, message: 'Transkripsi dimulai di latar belakang' }));
      } catch (err) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: err.message }));
      }
    });
    return;
  }

  // 8b. API: Auto-Cut Jeda Napas (Silence Remover via FFmpeg)
  if (pathname === '/api/trim-silence' && req.method === 'POST') {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', () => {
      try {
        const { filename } = JSON.parse(body);
        if (!filename) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'Parameter filename wajib diisi' }));
          return;
        }

        let inputPath = resolvePublicFilePath(filename);
        let relFilename = path.relative(PUBLIC_DIR, inputPath).replace(/\\/g, '/');
        if (!fs.existsSync(inputPath)) {
          res.writeHead(404, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: `File public/${filename} tidak ditemukan` }));
          return;
        }

        const oldDuration = getVideoDurationSec(relFilename) || 0;
        const ext = path.extname(inputPath) || '.mp3';
        const tempPath = path.join(os.tmpdir(), `trim_vo_${Date.now()}_${Math.random().toString(36).slice(2, 7)}${ext}`);

        appendLog(`[AUDIO-TRIM] Memotong jeda napas pada public/${relFilename} (durasi awal: ${oldDuration.toFixed(1)}s)...`);

        const afFilter = 'silenceremove=start_periods=1:start_silence=0.05:start_threshold=-40dB,silenceremove=stop_periods=-1:stop_duration=0.22:stop_threshold=-40dB';
        const child = spawn('ffmpeg', ['-y', '-i', inputPath, '-af', afFilter, tempPath], {
          cwd: __dirname,
          windowsHide: true,
        });

        let errLog = '';
        child.stderr.on('data', d => { errLog += d.toString(); });

        child.on('error', err => {
          try { if (fs.existsSync(tempPath)) fs.unlinkSync(tempPath); } catch (_) { }
          if (!res.headersSent) {
            res.writeHead(500, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ error: `Gagal menjalankan FFmpeg: ${err.message}` }));
          }
        });

        child.on('close', code => {
          if (code !== 0 || !fs.existsSync(tempPath)) {
            try { if (fs.existsSync(tempPath)) fs.unlinkSync(tempPath); } catch (_) { }
            appendLog(`[ERROR] Gagal memotong jeda napas: code ${code}`);
            if (!res.headersSent) {
              res.writeHead(500, { 'Content-Type': 'application/json' });
              res.end(JSON.stringify({ error: `FFmpeg gagal (code ${code}): ${errLog.slice(-200)}` }));
            }
            return;
          }

          const replaced = safeReplaceFile(tempPath, inputPath);
          try { if (fs.existsSync(tempPath)) fs.unlinkSync(tempPath); } catch (_) { }
          if (!replaced) {
            appendLog(`[WARN] Tidak dapat menimpa file audio karena sedang dikunci proses lain.`);
            if (!res.headersSent) {
              res.writeHead(409, { 'Content-Type': 'application/json' });
              res.end(JSON.stringify({ error: 'File audio sedang dipakai pemutar. Hentikan pemutaran lalu coba lagi.' }));
            }
            return;
          }
          syncBundlePublic();
          const newDuration = getVideoDurationSec(relFilename) || oldDuration;
          const savedSec = Math.max(0, Math.round((oldDuration - newDuration) * 100) / 100);

          appendLog(`[AUDIO-TRIM] Selesai! Durasi: ${oldDuration.toFixed(1)}s → ${newDuration.toFixed(1)}s (hemat ${savedSec}s)`);
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({
            success: true,
            filename: relFilename,
            oldDuration: Math.round(oldDuration * 10) / 10,
            newDuration: Math.round(newDuration * 10) / 10,
            savedSec,
          }));
        });
      } catch (err) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: err.message }));
      }
    });
    return;
  }

  // 8c. API: Smart VO Processing Pipeline (Trim Silence + Whisper Transcribe + Auto-Correct)
  if (pathname === '/api/smart-process-vo' && req.method === 'POST') {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', () => {
      try {
        const { filename, model, referenceScript, doTrim } = JSON.parse(body);
        if (!filename) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'Parameter filename wajib diisi' }));
          return;
        }

        let inputPath = resolvePublicFilePath(filename);
        let relFilename = path.relative(PUBLIC_DIR, inputPath).replace(/\\/g, '/');
        if (!fs.existsSync(inputPath)) {
          res.writeHead(404, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: `File public/${filename} tidak ditemukan` }));
          return;
        }

        appendLog(`[SMART-VO] Memulai pipeline cerdas untuk public/${relFilename}...`);

        // Langsung respon HTTP agar UI tidak timeout saat proses panjang
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          success: true,
          message: 'Pipeline VO cerdas dimulai di latar belakang',
          file: relFilename
        }));

        // Jalankan pipeline bertahap
        (async () => {
          try {
            // Tahap 1: FFmpeg Trim Silence (Opsional tapi default true)
            if (doTrim) {
              const oldDur = getVideoDurationSec(relFilename);
              if (oldDur > 0) {
                appendLog(`[SMART-VO 1/3] Memotong jeda napas (${oldDur.toFixed(1)}s)...`);
                const ext = (path.extname(inputPath) || '.mp3').toLowerCase();
                const tempPath = path.join(os.tmpdir(), `smart_trim_${Date.now()}_${Math.random().toString(36).slice(2, 7)}${ext}`);
                await new Promise(resolve => {
                  const filter = 'silenceremove=start_periods=1:start_duration=0.08:start_threshold=-45dB:detection=peak,areverse,silenceremove=start_periods=1:start_duration=0.08:start_threshold=-45dB:detection=peak,areverse';
                  const codecArgs = ext === '.wav' ? ['-c:a', 'pcm_s16le'] : ext === '.m4a' || ext === '.aac' ? ['-c:a', 'aac', '-b:a', '192k'] : ['-c:a', 'libmp3lame', '-q:a', '2'];
                  const child = spawn('ffmpeg', ['-y', '-i', inputPath, '-af', filter, ...codecArgs, tempPath], {
                    windowsHide: true
                  });
                  const timer = setTimeout(() => {
                    appendLog(`[WARN] FFmpeg potong napas timeout 20s, lanjut ke Whisper.`);
                    try { child.kill(); } catch (_) { }
                    resolve();
                  }, 20000);

                  child.on('error', err => {
                    clearTimeout(timer);
                    appendLog(`[WARN] FFmpeg error: ${err.message}`);
                    resolve();
                  });

                  child.on('close', code => {
                    clearTimeout(timer);
                    try {
                      if (code === 0 && fs.existsSync(tempPath)) {
                        const replaced = safeReplaceFile(tempPath, inputPath);
                        if (!replaced) {
                          appendLog(`[WARN] File audio sedang dipakai browser/aplikasi lain, pemotongan napas dilewati.`);
                        } else {
                          syncBundlePublic();
                          const newDur = getVideoDurationSec(relFilename) || oldDur;
                          appendLog(`[SMART-VO 1/3] Jeda napas dipotong: ${oldDur.toFixed(1)}s -> ${newDur.toFixed(1)}s`);
                        }
                      } else {
                        appendLog(`[SMART-VO 1/3] Lewati potong napas (FFmpeg kode ${code})`);
                      }
                    } catch (e) {
                      appendLog(`[WARN] Potong napas gagal: ${e.message}`);
                    } finally {
                      try { if (fs.existsSync(tempPath)) fs.unlinkSync(tempPath); } catch (_) { }
                      resolve();
                    }
                  });
                });
              }
            }

            // Tahap 2: Whisper Transcribe
            appendLog(`[SMART-VO 2/3] Mentranskripsi kata dengan Whisper AI...`);
            const whisperModel = model || 'small';
            await new Promise((resolve, reject) => {
              const child = spawn('node', ['scripts/transcribe.mjs', inputPath, '--model', whisperModel, '--force'], {
                cwd: __dirname,
                windowsHide: true
              });
              const timer = setTimeout(() => {
                try { child.kill(); } catch (_) { }
                reject(new Error('Whisper AI melebihi batas waktu 300 detik.'));
              }, 300000);

              child.stdout.on('data', chunk => {
                for (const l of chunk.toString().split('\n')) {
                  const line = l.trim();
                  if (line) appendLog(`[WHISPER] ${line}`);
                }
              });
              child.stderr.on('data', chunk => {
                for (const l of chunk.toString().split('\n')) {
                  const line = l.trim();
                  if (line) appendLog(`[WHISPER] ${line}`);
                }
              });
              child.on('error', err => {
                clearTimeout(timer);
                reject(new Error(`Gagal memanggil Whisper: ${err.message}`));
              });
              child.on('close', code => {
                clearTimeout(timer);
                if (code === 0) resolve();
                else reject(new Error(`Whisper gagal dengan kode exit ${code}`));
              });
            });

            // Cari file JSON hasil transcribe khusus di folder yang sama dengan audio sumber
            const baseName = path.basename(inputPath).replace(/\.[^/.]+$/, '');
            const jsonPath = path.join(path.dirname(inputPath), `${baseName}.json`);
            if (!fs.existsSync(jsonPath)) {
              throw new Error(`File transkrip ${baseName}.json tidak terbentuk.`);
            }

            let wordsCount = 0;
            if (fs.existsSync(jsonPath)) {
              let words = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));

              // Tahap 3: Auto-koreksi teks jika referenceScript disediakan
              if (referenceScript && referenceScript.trim()) {
                appendLog(`[SMART-VO 3/3] Melakukan auto-correct subtitle terhadap naskah Gemini...`);
                const { alignedWords, stats } = alignWhisperWithScript(words, referenceScript);
                fs.writeFileSync(jsonPath, JSON.stringify(alignedWords, null, 2), 'utf8');
                words = alignedWords;
                appendLog(`[SMART-VO 3/3] Sukses auto-correct: ${stats.correctedCount} kata diperbaiki (${stats.mergedCount} digabung, ${stats.splitCount} dipecah).`);
              } else {
                appendLog(`[SMART-VO 3/3] Naskah acuan kosong, subtitle tetap memakai teks asli Whisper.`);
              }

              wordsCount = words.length;
              syncBundlePublic();
              const relJsonFile = path.relative(PUBLIC_DIR, jsonPath).replace(/\\/g, '/');

              // Broadcast SSE ke browser agar reload otomatis
              broadcast('transcribe-done', {
                file: relFilename,
                filename: relFilename,
                jsonFile: relJsonFile,
                wordsCount
              });
            }

            appendLog(`[SMART-VO] Selesai sempurna! ${wordsCount} kata siap dipakai untuk subtitle karaoke.`, true);
          } catch (err) {
            appendLog(`[SMART-VO ERROR] ${err.message}`);
            broadcast('transcribe-error', { file: relFilename, error: err.message });
          }
        })();

      } catch (err) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: err.message }));
      }
    });
    return;
  }

  // 8d. API: Get Master Gemini Prompt with injected duration and event mode
  if (pathname === '/api/gemini-prompt' && req.method === 'GET') {
    try {
      const promptPath = path.join(__dirname, 'docs', 'prompt-gemini.md');
      if (!fs.existsSync(promptPath)) {
        res.writeHead(404, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'docs/prompt-gemini.md tidak ditemukan' }));
        return;
      }
      let content = fs.readFileSync(promptPath, 'utf8');
      const fenceMatch = content.match(/````([\s\S]*?)````/);
      let promptText = fenceMatch ? fenceMatch[1].trim() : content;

      const durParam = urlObj.searchParams.get('duration');
      const eventParam = urlObj.searchParams.get('event');

      if (durParam) {
        const sec = parseFloat(durParam) || 0;
        const m = Math.floor(sec / 60);
        const s = Math.floor(sec % 60);
        const timeFmt = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
        promptText = promptText.replace(
          /DURASI ASLI VIDEO: \[.*?\]/g,
          `DURASI ASLI VIDEO: ${sec.toFixed(0)} detik (${timeFmt})`
        );
      }
      if (eventParam && eventParam.trim()) {
        promptText = promptText.replace(
          /MODE EVENT: \[.*?\]/g,
          `MODE EVENT: ${eventParam.trim()}`
        );
      }

      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ prompt: promptText }));
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: err.message }));
    }
    return;
  }

  // 9. API: Get Rendered Videos in out/ (Review 4 Babak) and out/video-bingkai/ (Video Bingkai)
  if (pathname === '/api/videos' && req.method === 'GET') {
    try {
      if (!fs.existsSync(OUT_DIR)) fs.mkdirSync(OUT_DIR, { recursive: true });
      if (!fs.existsSync(OUT_FRAME_DIR)) fs.mkdirSync(OUT_FRAME_DIR, { recursive: true });

      const scanOutFolder = (dirPath, { category, folderPrefix, relPrefix }) => {
        if (!fs.existsSync(dirPath)) return [];
        const allFiles = fs.readdirSync(dirPath);
        return allFiles.filter(f => f.toLowerCase().endsWith('.mp4')).map(file => {
          const fullPath = path.join(dirPath, file);
          const stat = fs.statSync(fullPath);
          const baseName = file.replace(/\.mp4$/i, '');
          const candidateCover = `${baseName}-cover.jpg`;
          const hasCover = allFiles.includes(candidateCover);
          const relName = relPrefix ? `${relPrefix}/${file}` : file;
          const relCover = hasCover ? (relPrefix ? `${relPrefix}/${candidateCover}` : candidateCover) : null;
          return {
            name: relName,
            displayName: file,
            category,
            folder: folderPrefix,
            size: stat.size,
            mtime: stat.mtimeMs,
            coverFile: relCover,
          };
        });
      };

      const videoList = [
        ...scanOutFolder(OUT_DIR, { category: 'review', folderPrefix: 'out/', relPrefix: '' }),
        ...scanOutFolder(OUT_FRAME_DIR, { category: 'frame', folderPrefix: 'out/video-bingkai/', relPrefix: 'video-bingkai' }),
      ].sort((a, b) => b.mtime - a.mtime);

      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(videoList));
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: err.message }));
    }
    return;
  }

  // 9b. API: Delete Rendered Video in out/ or out/video-bingkai/
  if (pathname === '/api/videos' && req.method === 'DELETE') {
    const filename = urlObj.searchParams.get('file');
    if (!filename) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Parameter file wajib disertakan' }));
      return;
    }
    const safeRel = normalizeOutRelPath(filename);
    const targetPath = resolveOutFilePath(safeRel);
    if (!targetPath || !fs.existsSync(targetPath)) {
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: `File video ${safeRel} tidak ditemukan` }));
      return;
    }

    try {
      await unlinkFileWithRetry(targetPath);
      const baseNoExt = safeRel.replace(/\.mp4$/i, '');
      const coverPath = resolveOutFilePath(`${baseNoExt}-cover.jpg`);
      if (coverPath && fs.existsSync(coverPath)) {
        try { await unlinkFileWithRetry(coverPath, 3, 100); } catch (_) { }
      }
      removeUploadHistoryEntry(safeRel);
      appendLog(`[HAPUS] Video out/${safeRel} berhasil dihapus.`);
      fileWatcher.notifyFileChange('videos', safeRel);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ success: true, filename: safeRel }));
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: err.message }));
    }
    return;
  }

  // 9c. API: Get Preview Frame PNGs in out/previews/
  if (pathname === '/api/previews' && req.method === 'GET') {
    try {
      const previewDir = path.join(OUT_DIR, 'previews');
      if (!fs.existsSync(previewDir)) fs.mkdirSync(previewDir, { recursive: true });
      const files = fs.readdirSync(previewDir).filter(f => f.endsWith('.png') || f.endsWith('.jpg') || f.endsWith('.jpeg'));
      const previewList = files.map(name => {
        const fullPath = path.join(previewDir, name);
        const stat = fs.statSync(fullPath);
        return {
          name,
          url: `/out/previews/${encodeURIComponent(name)}`,
          size: stat.size,
          mtime: stat.mtimeMs,
        };
      }).sort((a, b) => b.mtime - a.mtime);

      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(previewList));
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: err.message }));
    }
    return;
  }

  // 9d. API: Delete Preview Frame in out/previews/
  if (pathname === '/api/previews' && req.method === 'DELETE') {
    const filename = urlObj.searchParams.get('file');
    if (!filename) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Parameter file wajib disertakan' }));
      return;
    }
    const safeFilename = path.basename(filename);
    const targetPath = path.join(OUT_DIR, 'previews', safeFilename);
    if (!fs.existsSync(targetPath)) {
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: `File preview ${safeFilename} tidak ditemukan` }));
      return;
    }

    try {
      await unlinkFileWithRetry(targetPath);
      appendLog(`[HAPUS] Preview out/previews/${safeFilename} berhasil dihapus.`);
      fileWatcher.notifyFileChange('videos', safeFilename);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ success: true, filename: safeFilename }));
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: err.message }));
    }
    return;
  }

  // 9e. API: Get Public Folder Files
  if (pathname === '/api/public-files' && req.method === 'GET') {
    try {
      if (!fs.existsSync(PUBLIC_DIR)) fs.mkdirSync(PUBLIC_DIR, { recursive: true });
      const fileList = [];

      const walkDir = (dir, prefix = '') => {
        const entries = fs.readdirSync(dir);
        for (const f of entries) {
          const fullPath = path.join(dir, f);
          const stat = fs.statSync(fullPath);
          const relPath = prefix ? `${prefix}/${f}` : f;
          if (stat.isDirectory()) {
            walkDir(fullPath, relPath);
            continue;
          }

          const ext = path.extname(f).toLowerCase();
          let category = 'Dokumen Lain';
          if (prefix === 'sfx') category = 'SFX Audio';
          else if (prefix === 'bgm') category = 'BGM Music';
          else if (prefix.startsWith('products/')) category = 'Aset Produk';
          else if (ext === '.mp4' || ext === '.mov') category = 'Video Mentah';
          else if (ext === '.mp3' || ext === '.wav') category = 'Audio Voiceover';
          else if (ext === '.json') category = 'Transkrip Subtitle';

          fileList.push({
            name: relPath,
            category,
            size: stat.size,
            mtime: stat.mtimeMs,
            url: `/public/${relPath.split('/').map(encodeURIComponent).join('/')}`,
          });
        }
      };

      walkDir(PUBLIC_DIR);

      fileList.sort((a, b) => b.mtime - a.mtime);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(fileList));
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: err.message }));
    }
    return;
  }

  // 9f. API: Delete Public Media / SFX File
  if (pathname === '/api/public-files' && req.method === 'DELETE') {
    const filename = urlObj.searchParams.get('file');
    if (!filename) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Parameter file wajib disertakan' }));
      return;
    }

    // Normalize path and protect against traversal (case-insensitive check on Windows)
    const normalizedFile = path.normalize(filename).replace(/^(\.\.[\/\\])+/, '');
    const resolvedRoot = path.resolve(PUBLIC_DIR);
    const targetPath = path.resolve(resolvedRoot, normalizedFile);
    const rootCmp = process.platform === 'win32' ? resolvedRoot.toLowerCase() : resolvedRoot;
    const targetCmp = process.platform === 'win32' ? targetPath.toLowerCase() : targetPath;

    if (!targetCmp.startsWith(rootCmp + path.sep) && targetCmp !== rootCmp) {
      res.writeHead(403, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Akses ditolak: File di luar direktori public' }));
      return;
    }

    if (!fs.existsSync(targetPath)) {
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: `File ${normalizedFile} tidak ditemukan` }));
      return;
    }

    try {
      const stat = fs.statSync(targetPath);
      if (stat.isDirectory()) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Tidak dapat menghapus folder/direktori' }));
        return;
      }

      await unlinkFileWithRetry(targetPath);
      syncBundlePublic();
      appendLog(`[HAPUS] Berkas public/${normalizedFile} berhasil dihapus.`);
      fileWatcher.notifyFileChange('assets', normalizedFile);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ success: true, filename: normalizedFile }));
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: err.message }));
    }
    return;
  }

  // 9f. API: Open Folder in Windows Explorer
  if (pathname === '/api/open-folder' && req.method === 'POST') {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', () => {
      try {
        const { folder } = JSON.parse(body || '{}');
        const targetDir = folder === 'public'
          ? PUBLIC_DIR
          : (folder === 'previews'
            ? path.join(OUT_DIR, 'previews')
            : (folder === 'out-frame' ? OUT_FRAME_DIR : OUT_DIR));
        if (!fs.existsSync(targetDir)) fs.mkdirSync(targetDir, { recursive: true });
        exec(`explorer "${targetDir}"`, (err) => {
          if (err) console.warn('Gagal membuka explorer:', err.message);
        });
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: true, folder: targetDir }));
      } catch (err) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: err.message }));
      }
    });
    return;
  }

  // 9g. API: Google Drive Folder Shortcut Link (Get)
  if (pathname === '/api/gdrive-link' && req.method === 'GET') {
    try {
      const configPath = path.join(__dirname, 'config.json');
      let cfg = {};
      if (fs.existsSync(configPath)) {
        cfg = JSON.parse(fs.readFileSync(configPath, 'utf8'));
      }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        url: cfg.gdriveFolderUrl || 'https://drive.google.com/drive/my-drive',
        webhookUrl: cfg.gdriveWebhookUrl || ''
      }));
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: err.message }));
    }
    return;
  }

  // 9h. API: Google Drive Folder Shortcut Link (Save)
  if (pathname === '/api/gdrive-link' && req.method === 'POST') {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', () => {
      try {
        const { url, webhookUrl } = JSON.parse(body || '{}');
        const configPath = path.join(__dirname, 'config.json');
        let cfg = {};
        if (fs.existsSync(configPath)) {
          cfg = JSON.parse(fs.readFileSync(configPath, 'utf8'));
        }
        if (url !== undefined) cfg.gdriveFolderUrl = String(url || '').trim() || 'https://drive.google.com/drive/my-drive';
        if (webhookUrl !== undefined) cfg.gdriveWebhookUrl = String(webhookUrl || '').trim();
        fs.writeFileSync(configPath, JSON.stringify(cfg, null, 2), 'utf8');

        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          success: true,
          url: cfg.gdriveFolderUrl,
          webhookUrl: cfg.gdriveWebhookUrl
        }));
      } catch (err) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: err.message }));
      }
    });
    return;
  }

  // 9i. API: Open Specific File in Windows Explorer (Selects/Highlights File for Instant Drag & Drop)
  if (pathname === '/api/open-file' && req.method === 'POST') {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', () => {
      try {
        const { file, videoName } = JSON.parse(body || '{}');
        const targetRel = normalizeOutRelPath(file || videoName || '');
        if (!targetRel) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'Nama file wajib diisi' }));
          return;
        }

        const fullPath = resolveOutFilePath(targetRel);
        if (!fs.existsSync(fullPath)) {
          res.writeHead(404, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: `File tidak ditemukan di: ${fullPath}` }));
          return;
        }

        // Windows Explorer /select highlights the exact file
        exec(`explorer /select,"${fullPath}"`, (err) => {
          if (err) console.warn('Gagal membuka explorer /select:', err.message);
        });

        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: true, file: fullPath }));
      } catch (err) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: err.message }));
      }
    });
    return;
  }

  // Helper: Streaming upload to Google Apps Script with byte tracking and 302 redirect following
  function sendStreamingUploadToAppsScript(webhookUrl, postData, onProgress) {
    return new Promise((resolve, reject) => {
      try {
        const parsedUrl = new URL(webhookUrl);
        const totalBytes = Buffer.byteLength(postData);
        const buf = Buffer.from(postData, 'utf-8');

        const req = https.request(parsedUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
            'Content-Length': totalBytes
          }
        }, (res) => {
          if (res.statusCode === 302 && res.headers.location) {
            https.get(res.headers.location, (res2) => {
              let result = '';
              res2.on('data', c => { result += c; });
              res2.on('end', () => {
                try {
                  const json = JSON.parse(result);
                  resolve(json);
                } catch (_) {
                  reject(new Error('Respon tidak valid dari Google Apps Script: ' + result.slice(0, 200)));
                }
              });
              res2.on('error', reject);
            }).on('error', reject);
          } else {
            let result = '';
            res.on('data', c => { result += c; });
            res.on('end', () => {
              try {
                const json = JSON.parse(result);
                resolve(json);
              } catch (_) {
                reject(new Error('Respon tidak valid dari Google Apps Script: ' + result.slice(0, 200)));
              }
            });
            res.on('error', reject);
          }
        });

        req.on('error', reject);

        let sent = 0;
        const chunkSize = 256 * 1024; // 256 KB

        function writeNext() {
          while (sent < totalBytes) {
            const end = Math.min(sent + chunkSize, totalBytes);
            const chunk = buf.slice(sent, end);
            sent = end;
            const ok = req.write(chunk);
            if (typeof onProgress === 'function') {
              onProgress(sent, totalBytes);
            }
            if (!ok) {
              req.once('drain', writeNext);
              return;
            }
          }
          req.end();
        }

        writeNext();
      } catch (err) {
        reject(err);
      }
    });
  }

  // Helper: Resumable streaming upload direct to Google Drive API (0% compression, 100% original file)
  function streamFileToGoogleDrive(sessionUrl, fullPath, mimeType = 'video/mp4', onProgress) {
    if (typeof mimeType === 'function') {
      onProgress = mimeType;
      mimeType = 'video/mp4';
    }
    return new Promise((resolve, reject) => {
      try {
        const parsedUrl = new URL(sessionUrl);
        const stat = fs.statSync(fullPath);
        const totalBytes = stat.size;
        const fileStream = fs.createReadStream(fullPath, { highWaterMark: 256 * 1024 });

        const req = https.request(parsedUrl, {
          method: 'PUT',
          headers: {
            'Content-Length': totalBytes,
            'Content-Type': mimeType || 'video/mp4'
          }
        }, (res) => {
          let body = '';
          res.on('data', chunk => { body += chunk; });
          res.on('end', () => {
            if (res.statusCode === 200 || res.statusCode === 201) {
              try {
                const json = JSON.parse(body);
                resolve(json);
              } catch (_) {
                resolve({ success: true, raw: body });
              }
            } else {
              reject(new Error(`Google Drive API gagal (HTTP ${res.statusCode}): ${body.slice(0, 300)}`));
            }
          });
        });

        req.on('error', reject);

        let sent = 0;
        fileStream.on('data', (chunk) => {
          sent += chunk.length;
          if (typeof onProgress === 'function') {
            onProgress(sent, totalBytes);
          }
        });

        fileStream.pipe(req);
      } catch (err) {
        reject(err);
      }
    });
  }

  // Helper: Upload companion file (cover image) to Google Drive
  async function uploadCompanionFileToDrive({ filename, fullPath, mimeType = 'image/jpeg', label = 'COVER', webhookUrl, cfg, folderUrl, appendLog }) {
    const stat = fs.statSync(fullPath);
    const sizeKB = Math.max(1, Math.round(stat.size / 1024));
    const effectiveFolderUrl = folderUrl || cfg?.gdriveFolderUrl;
    appendLog(`[GDRIVE ${label}] Memulai upload ${filename} (${sizeKB} KB)...`);

    // 1. Coba Resumable Session lebih dulu
    let sessionUrl = null;
    try {
      const initRes = await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'createSession',
          filename,
          fileSize: stat.size,
          mimeType,
          folderId: extractDriveFolderId(effectiveFolderUrl)
        })
      });
      const initText = await initRes.text();
      try {
        const initData = JSON.parse(initText);
        if (initData.success && initData.sessionUrl) {
          sessionUrl = initData.sessionUrl;
        }
      } catch (_) { }
    } catch (_) { }

    if (sessionUrl) {
      appendLog(`[GDRIVE ${label}] Mengunggah via Resumable API direct...`);
      const driveFile = await streamFileToGoogleDrive(sessionUrl, fullPath, mimeType);
      const finalFileId = driveFile.id;
      const finalUrl = finalFileId ? `https://drive.google.com/file/d/${finalFileId}/view` : cfg.gdriveFolderUrl;
      appendLog(`[GDRIVE ${label} SUKSES] ${filename} tersimpan! Link: ${finalUrl}`);
      return { success: true, url: finalUrl };
    }

    // 2. Fallback Base64
    appendLog(`[GDRIVE ${label}] Mengunggah via streaming payload...`);
    const fileBuf = fs.readFileSync(fullPath);
    const params = new URLSearchParams();
    params.append('data', fileBuf.toString('base64'));
    params.append('filename', filename);
    params.append('mimetype', mimeType);

    const res = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: params.toString()
    });
    const resText = await res.text();
    let data = {};
    try { data = JSON.parse(resText); } catch (_) { }

    if (data.success || data.status === 'success' || data.url) {
      const finalUrl = data.url || data.fileUrl || cfg.gdriveFolderUrl;
      appendLog(`[GDRIVE ${label} SUKSES] ${filename} tersimpan! Link: ${finalUrl}`);
      return { success: true, url: finalUrl };
    } else {
      throw new Error(data.error || data.message || `Gagal mengunggah ${filename}`);
    }
  }

  async function finalizeGDriveUpload({
    targetRel,
    targetFilename,
    finalUrl,
    hasCover,
    coverRel,
    candidateCover,
    coverFullPath,
    webhookUrl,
    cfg,
    appendLog,
    defaultDoneMsg
  }) {
    const historyKey = targetRel || targetFilename;
    let coverResult = null;
    if (hasCover) {
      broadcast('gdrive_upload_progress', {
        filename: historyKey,
        step: 'uploading_cover',
        percent: 94,
        message: `Video terunggah. Mengunggah companion cover thumbnail (${candidateCover})...`
      });
      try {
        coverResult = await uploadCompanionFileToDrive({
          filename: candidateCover,
          fullPath: coverFullPath,
          mimeType: 'image/jpeg',
          label: 'COVER',
          webhookUrl,
          cfg,
          folderUrl: resolveDriveFolderUrlForVideo(cfg, historyKey),
          appendLog
        });
      } catch (coverErr) {
        appendLog(`[GDRIVE WARN] Gagal mengunggah cover ${candidateCover}: ${coverErr.message}`);
      }
    }

    const coverUploaded = Boolean(coverResult?.success);
    const targetFolderUrl = resolveDriveFolderUrlForVideo(cfg, historyKey);
    const previewInput = buildAffiliateVideoRecordInput(historyKey, {});
    const historyMeta = {
      url: finalUrl,
      coverUrl: coverResult?.url || null,
      coverFilename: hasCover ? (coverRel || candidateCover) : null,
      coverUploaded,
      folderUrl: targetFolderUrl,
      platformTarget: previewInput.platform_target || 'TikTok',
    };

    saveUploadHistoryEntry(historyKey, historyMeta);

    // Otomatis simpan / perbarui ke database Supabase (langsung atau via API affiliate-ina.vercel.app)
    let supabaseSynced = false;
    let catalogCode = '';
    let supabaseAction = '';
    let supabaseError = null;

    const supaCreds = resolveSupabaseCredentials();
    const webBridgeUrl = resolveAffiliateWebUrl();
    if (supaCreds.configured || webBridgeUrl) {
      broadcast('gdrive_upload_progress', {
        filename: historyKey,
        step: 'syncing_supabase',
        percent: 98,
        message: 'Menyimpan metadata video ke database affiliate-list-video...'
      });
      try {
        const syncRes = await upsertVideosToAffiliateSupabase(
          [{ filename: historyKey, meta: historyMeta }],
          appendLog
        );
        const firstItem = syncRes.results?.[0];
        if (firstItem) {
          supabaseSynced = true;
          catalogCode = firstItem.catalogCode || '';
          supabaseAction = firstItem.action || 'synced';
        }
      } catch (supaErr) {
        supabaseError = supaErr.message;
        appendLog(`[SUPABASE WARN] Gagal menyinkronkan ${historyKey} ke database: ${supaErr.message}`);
      }
    } else {
      appendLog(`[SUPABASE WARN] Sinkronisasi dilewati karena kredensial Supabase dan affiliateWebUrl kosong.`);
    }

    const baseDoneMsg = coverUploaded
      ? 'Selesai! Video dan Cover berhasil disimpan di Google Drive'
      : defaultDoneMsg.replace(/\.$/, '');
    const doneMsg = supabaseSynced
      ? `${baseDoneMsg} serta tercatat di Supabase (${catalogCode}).`
      : `${baseDoneMsg}.`;

    broadcast('gdrive_upload_progress', {
      filename: historyKey,
      step: 'done',
      percent: 100,
      message: doneMsg,
      url: finalUrl,
      coverUrl: coverResult?.url || null,
      coverFilename: hasCover ? (coverRel || candidateCover) : null,
      coverUploaded,
      folderUrl: targetFolderUrl,
      platformTarget: historyMeta.platformTarget,
      supabaseSynced,
      catalogCode,
      supabaseAction,
      supabaseError
    });

    return {
      success: true,
      filename: historyKey,
      url: finalUrl,
      coverUrl: coverResult?.url || null,
      coverUploaded,
      folderUrl: targetFolderUrl,
      platformTarget: historyMeta.platformTarget,
      supabaseSynced,
      catalogCode,
      supabaseAction,
      supabaseError
    };
  }

  // 9j. API: Direct Upload Video to Google Drive via Apps Script Webhook
  if (pathname === '/api/gdrive-upload' && req.method === 'POST') {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', async () => {
      try {
        const { videoName } = JSON.parse(body || '{}');
        const targetRel = normalizeOutRelPath(videoName || '');
        const targetFilename = path.basename(targetRel);
        if (!targetRel) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'Nama video wajib ditentukan' }));
          return;
        }

        const fullPath = resolveOutFilePath(targetRel);
        if (!fullPath || !fs.existsSync(fullPath)) {
          res.writeHead(404, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: `File ${targetRel} tidak ditemukan di out/` }));
          return;
        }

        const baseRel = targetRel.replace(/\.mp4$/i, '');
        const coverRel = `${baseRel}-cover.jpg`;
        const candidateCover = `${path.basename(baseRel)}-cover.jpg`;
        const coverFullPath = resolveOutFilePath(coverRel);
        const hasCover = Boolean(coverFullPath && fs.existsSync(coverFullPath));

        const configPath = path.join(__dirname, 'config.json');
        let cfg = {};
        if (fs.existsSync(configPath)) {
          cfg = JSON.parse(fs.readFileSync(configPath, 'utf8'));
        }

        const webhookUrl = cfg.gdriveWebhookUrl;
        if (!webhookUrl) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'URL Google Apps Script Webhook belum dikonfigurasi di config.json' }));
          return;
        }

        appendLog(`[GDRIVE] Memulai proses unggah: ${targetFilename}...`);
        broadcast('gdrive_upload_progress', {
          filename: targetFilename,
          step: 'init',
          percent: 5,
          message: `Menyiapkan ${targetFilename}...`
        });

        const stat = fs.statSync(fullPath);
        const originalMB = (stat.size / (1024 * 1024)).toFixed(1);

        // ========================================================
        // LANGKAH 1: Uji Resumable Upload (100% File Asli Tanpa Kompresi)
        // ========================================================
        appendLog(`[GDRIVE] Memeriksa sesi Resumable Upload (File Asli ${originalMB} MB)...`);
        let sessionUrl = null;

        try {
          const initRes = await fetch(webhookUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              action: 'createSession',
              filename: targetFilename,
              fileSize: stat.size,
              mimeType: 'video/mp4',
              folderId: extractDriveFolderId(resolveDriveFolderUrlForVideo(cfg, targetRel))
            })
          });
          const initText = await initRes.text();
          try {
            const initData = JSON.parse(initText);
            if (initData.success && initData.sessionUrl) {
              sessionUrl = initData.sessionUrl;
            }
          } catch (_) { }
        } catch (_) { }

        if (sessionUrl) {
          // ========================================================
          // MODE 1: RESUMABLE UPLOAD AKTIF (100% FILE ASLI, 0% KOMPRESI!)
          // ========================================================
          appendLog(`[GDRIVE ASLI] Mengunggah file asli 100% (${originalMB} MB) langsung ke Google Drive API (Tanpa Kompresi)...`);
          broadcast('gdrive_upload_progress', {
            filename: targetRel,
            step: 'uploading',
            percent: 10,
            message: `Mengunggah file asli 100% (${originalMB} MB) tanpa kompresi...`
          });

          let lastBroadcastTime = 0;
          const driveFile = await streamFileToGoogleDrive(sessionUrl, fullPath, (sentBytes, totalBytes) => {
            const now = Date.now();
            if (now - lastBroadcastTime > 250 || sentBytes === totalBytes) {
              lastBroadcastTime = now;
              const pct = Math.min(98, Math.round((sentBytes / totalBytes) * 100));
              const sentMB = (sentBytes / (1024 * 1024)).toFixed(1);
              const totalMB = (totalBytes / (1024 * 1024)).toFixed(1);
              broadcast('gdrive_upload_progress', {
                filename: targetRel,
                step: 'uploading',
                percent: pct,
                sentMB,
                totalMB,
                actualFileMB: originalMB,
                message: `Mengunggah file asli: ${sentMB} MB / ${totalMB} MB (${pct}%) — File Asli 100%`
              });
            }
          });

          const finalFileId = driveFile.id;
          const finalUrl = finalFileId
            ? `https://drive.google.com/file/d/${finalFileId}/view`
            : resolveDriveFolderUrlForVideo(cfg, targetRel);

          appendLog(`[GDRIVE SUKSES] File asli 100% (${originalMB} MB) berhasil diunggah tanpa kompresi! Link: ${finalUrl}`);

          const payload = await finalizeGDriveUpload({
            targetRel,
            targetFilename,
            finalUrl,
            hasCover,
            coverRel,
            candidateCover,
            coverFullPath,
            webhookUrl,
            cfg,
            appendLog,
            defaultDoneMsg: `Selesai! File asli 100% (${originalMB} MB) tersimpan di Google Drive tanpa kompresi.`
          });

          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({
            ...payload,
            uncompressed: true,
            sizeMB: originalMB
          }));
          return;
        }

        // ========================================================
        // MODE 2: FALLBACK LEGACY BASE64 (Jika Webhook Belum Diupdate)
        // ========================================================
        appendLog(`[GDRIVE FALLBACK] Webhook belum mendukung Resumable Upload. Menjalankan fallback kompatibilitas...`);
        let uploadFilePath = fullPath;
        let isTempFile = false;
        let uploadData;
        try {
          // If file > 28MB, optimize in OS temp dir so out/ stays completely clean
          if (stat.size > 28 * 1024 * 1024) {
            appendLog(`[GDRIVE] Ukuran video (${originalMB} MB) > 28MB. Mengoptimalkan ukuran sebelum diunggah...`);
            broadcast('gdrive_upload_progress', {
              filename: targetFilename,
              step: 'compress',
              percent: 15,
              message: `Mengoptimalkan video (${originalMB} MB) agar sesuai batas Apps Script...`
            });

            const tempOptimizedPath = path.join(os.tmpdir(), `gdrive_upload_${Date.now()}_${Math.random().toString(36).slice(2, 7)}.mp4`);
            await new Promise((resolve, reject) => {
              const child = spawn('ffmpeg', ['-y', '-i', fullPath, '-vcodec', 'libx264', '-crf', '22', '-preset', 'fast', '-acodec', 'copy', tempOptimizedPath], { windowsHide: true });
              child.on('error', err => reject(new Error('Gagal menjalankan FFmpeg optimasi: ' + err.message)));
              child.on('close', code => code === 0 ? resolve() : reject(new Error(`FFmpeg optimasi gagal (kode ${code})`)));
            });
            uploadFilePath = tempOptimizedPath;
            isTempFile = true;
            const optStat = fs.statSync(uploadFilePath);
            const optMB = (optStat.size / (1024 * 1024)).toFixed(1);
            appendLog(`[GDRIVE] Optimasi selesai: ${optMB} MB.`);
            broadcast('gdrive_upload_progress', {
              filename: targetFilename,
              step: 'compress_done',
              percent: 30,
              message: `Optimasi selesai: ${optMB} MB. Mengemas data...`
            });
          }

          broadcast('gdrive_upload_progress', {
            filename: targetFilename,
            step: 'packaging',
            percent: 38,
            message: 'Meng-encode paket data Base64...'
          });

          const fileBuffer = fs.readFileSync(uploadFilePath);
          const actualFileMB = (fileBuffer.length / (1024 * 1024)).toFixed(1);
          appendLog(`[GDRIVE] Mengirim paket video (${actualFileMB} MB) ke Google Drive...`);

          const params = new URLSearchParams();
          params.append('data', fileBuffer.toString('base64'));
          params.append('filename', targetFilename);
          params.append('mimetype', 'video/mp4');
          params.append('folderId', extractDriveFolderId(resolveDriveFolderUrlForVideo(cfg, targetRel)));

          const postData = params.toString();

          let lastBroadcastTime = 0;
          uploadData = await sendStreamingUploadToAppsScript(webhookUrl, postData, (sentBytes, totalBytes) => {
            const now = Date.now();
            if (now - lastBroadcastTime > 300 || sentBytes === totalBytes) {
              lastBroadcastTime = now;
              const uploadPct = Math.min(92, Math.round(40 + (sentBytes / totalBytes) * 52));
              const sentMB = (sentBytes / (1024 * 1024)).toFixed(1);
              const totalMB = (totalBytes / (1024 * 1024)).toFixed(1);
              broadcast('gdrive_upload_progress', {
                filename: targetFilename,
                step: 'uploading',
                percent: uploadPct,
                sentMB,
                totalMB,
                actualFileMB,
                message: `Mengunggah ke Google Drive: ${sentMB} MB / ${totalMB} MB (${uploadPct}%)`
              });
            }
          });
        } finally {
          if (isTempFile && fs.existsSync(uploadFilePath)) {
            try { fs.unlinkSync(uploadFilePath); } catch (_) { }
          }
        }

        broadcast('gdrive_upload_progress', {
          filename: targetRel,
          step: 'processing',
          percent: 96,
          message: 'Menyimpan dan memproses berkas di Google Drive...'
        });

        if (uploadData.success || uploadData.status === 'success' || uploadData.url) {
          const finalUrl = uploadData.url || uploadData.fileUrl || resolveDriveFolderUrlForVideo(cfg, targetRel);
          appendLog(`[GDRIVE SUKSES] Video ${targetFilename} berhasil diunggah! Link: ${finalUrl}`);

          const payload = await finalizeGDriveUpload({
            targetRel,
            targetFilename,
            finalUrl,
            hasCover,
            coverRel,
            candidateCover,
            coverFullPath,
            webhookUrl,
            cfg,
            appendLog,
            defaultDoneMsg: `Selesai! Video berhasil disimpan di Google Drive.`
          });

          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify(payload));
        } else {
          throw new Error(uploadData.error || uploadData.message || 'Gagal mengunggah ke Google Drive');
        }
      } catch (err) {
        appendLog(`[GDRIVE ERROR] ${err.message}`);
        broadcast('gdrive_upload_progress', {
          step: 'error',
          percent: 0,
          message: err.message
        });
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: err.message }));
      }
    });
    return;
  }

  // 10. API: Get Transcript JSON
  if (pathname === '/api/transcript' && req.method === 'GET') {
    const filename = urlObj.searchParams.get('file');
    if (!filename) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Parameter file wajib diisi' }));
      return;
    }

    const filePath = resolvePublicFilePath(filename);
    if (!fs.existsSync(filePath)) {
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: `File ${filename} tidak ditemukan` }));
      return;
    }

    try {
      const content = fs.readFileSync(filePath, 'utf8');
      const json = JSON.parse(content);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(json));
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: err.message }));
    }
    return;
  }

  // Helper normalisasi spasi depan (' ' + kata) sesuai standar token @remotion/captions
  const normalizeCaptionTokens = (list) =>
    (Array.isArray(list) ? list : [])
      .map(w => {
        const clean = String(w?.text || '').trim();
        return clean ? { ...w, text: ' ' + clean } : null;
      })
      .filter(Boolean);

  // 11. API: Save Transcript JSON
  if (pathname === '/api/transcript' && req.method === 'POST') {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', () => {
      try {
        const { filename, words } = JSON.parse(body);
        if (!filename || !Array.isArray(words)) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'Data tidak valid' }));
          return;
        }

        const normalizedWords = normalizeCaptionTokens(words);
        const filePath = resolvePublicFilePath(filename);
        fs.mkdirSync(path.dirname(filePath), { recursive: true });
        fs.writeFileSync(filePath, JSON.stringify(normalizedWords, null, 2), 'utf8');
        appendLog(`[TRANSKRIPSI] Menyimpan ${normalizedWords.length} kata ke public/${filename}`);
        syncBundlePublic();

        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: true, count: normalizedWords.length, words: normalizedWords }));
      } catch (err) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: err.message }));
      }
    });
    return;
  }

  // 11b. API: Merge Word with Next Word
  if (pathname === '/api/transcript/merge' && req.method === 'POST') {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', () => {
      try {
        const { filename, index, words: clientWords } = JSON.parse(body);
        const filePath = resolvePublicFilePath(filename);
        if (!fs.existsSync(filePath)) {
          res.writeHead(404, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: `File ${filename} tidak ditemukan` }));
          return;
        }

        const words = Array.isArray(clientWords) && clientWords.length > 0
          ? clientWords
          : JSON.parse(fs.readFileSync(filePath, 'utf8'));
        const idx = parseInt(index, 10);
        if (idx < 0 || idx >= words.length - 1) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'Indeks tidak valid untuk penggabungan kata' }));
          return;
        }

        const current = words[idx];
        const next = words[idx + 1];
        current.text = ' ' + `${current.text.trim()} ${next.text.trim()}`.trim();
        current.endMs = next.endMs;
        if (next.confidence && current.confidence) {
          current.confidence = Math.min(current.confidence, next.confidence);
        }

        words.splice(idx + 1, 1);
        const normalizedWords = normalizeCaptionTokens(words);
        fs.writeFileSync(filePath, JSON.stringify(normalizedWords, null, 2), 'utf8');
        appendLog(`[SUBTITLE GABUNG] Menggabungkan kata baris #${idx + 1} dengan baris bawah di ${filename}`);
        syncBundlePublic();

        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: true, count: normalizedWords.length, words: normalizedWords }));
      } catch (err) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: err.message }));
      }
    });
    return;
  }

  // 11c. API: Split Word
  if (pathname === '/api/transcript/split' && req.method === 'POST') {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', () => {
      try {
        const { filename, index, part1, part2, words: clientWords } = JSON.parse(body);
        const filePath = resolvePublicFilePath(filename);
        const words = Array.isArray(clientWords) && clientWords.length > 0
          ? clientWords
          : JSON.parse(fs.readFileSync(filePath, 'utf8'));
        const idx = parseInt(index, 10);
        if (idx < 0 || idx >= words.length) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'Indeks tidak valid' }));
          return;
        }

        const orig = words[idx];
        const totalDuration = orig.endMs - orig.startMs;
        const midMs = Math.round(orig.startMs + totalDuration / 2);

        const w1 = {
          ...orig,
          text: ' ' + (part1 || orig.text).trim(),
          endMs: midMs,
        };
        const w2 = {
          ...orig,
          text: ' ' + (part2 || '').trim(),
          startMs: midMs,
          endMs: orig.endMs,
        };

        words.splice(idx, 1, w1, w2);
        const normalizedWords = normalizeCaptionTokens(words);
        fs.writeFileSync(filePath, JSON.stringify(normalizedWords, null, 2), 'utf8');
        appendLog(`[SUBTITLE PISAH] Memisahkan kata baris #${idx + 1} di ${filename}`);
        syncBundlePublic();

        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: true, count: normalizedWords.length, words: normalizedWords }));
      } catch (err) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: err.message }));
      }
    });
    return;
  }

  // 11d. API: Delete Word
  if (pathname === '/api/transcript/delete' && req.method === 'POST') {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', () => {
      try {
        const { filename, index, words: clientWords } = JSON.parse(body);
        const filePath = resolvePublicFilePath(filename);
        const words = Array.isArray(clientWords) && clientWords.length > 0
          ? clientWords
          : JSON.parse(fs.readFileSync(filePath, 'utf8'));
        const idx = parseInt(index, 10);
        if (idx < 0 || idx >= words.length) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'Indeks tidak valid' }));
          return;
        }

        words.splice(idx, 1);
        fs.writeFileSync(filePath, JSON.stringify(words, null, 2), 'utf8');
        appendLog(`[SUBTITLE HAPUS] Menghapus kata baris #${idx + 1} di ${filename}`);
        syncBundlePublic();

        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: true, count: words.length, words }));
      } catch (err) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: err.message }));
      }
    });
    return;
  }

  // 11e. API: Auto-Correct Transcript via Reference Script (Gemini Naskah)
  if (pathname === '/api/transcript/auto-correct' && req.method === 'POST') {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', () => {
      try {
        const { filename, referenceScript } = JSON.parse(body);
        if (!filename) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'Parameter filename wajib diisi' }));
          return;
        }

        const filePath = resolvePublicFilePath(filename);
        if (!fs.existsSync(filePath)) {
          res.writeHead(404, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: `File ${filename} tidak ditemukan` }));
          return;
        }

        const whisperWords = JSON.parse(fs.readFileSync(filePath, 'utf8'));
        const { alignedWords, stats } = alignWhisperWithScript(whisperWords, referenceScript);

        fs.writeFileSync(filePath, JSON.stringify(alignedWords, null, 2), 'utf8');
        appendLog(`[AUTO-CORRECT] Mengoreksi ${stats.correctedCount} kata (${stats.mergedCount} gabung, ${stats.splitCount} pisah) di ${filename}`, true);
        syncBundlePublic();

        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: true, count: alignedWords.length, stats, words: alignedWords }));
      } catch (err) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: err.message }));
      }
    });
    return;
  }

  // 12. API: Instant Frame Preview (renderStill)
  if (pathname === '/api/preview-still' && req.method === 'POST') {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', async () => {
      try {
        const { productId, productData, variantKey, frame, renderMode } = JSON.parse(body);
        const targetProduct = productData || productId || 'blackmores';
        const targetFrame = renderMode === 'cover' ? 0 : (frame ? parseInt(frame, 10) : 60);
        const targetVariant = variantKey || 'v1';
        const prodName = productData?.name || productId;

        appendLog(`[PREVIEW] Merender pratinjau ${renderMode === 'cover' ? 'cover' : `frame ${targetFrame}`} untuk ${prodName} (${targetVariant})...`);

        broadcast('still_progress', {
          isRendering: true,
          step: 'init',
          percent: 10,
          message: 'Mempersiapkan pratinjau frame...',
          frame: targetFrame,
          variantKey: targetVariant,
        });

        const result = await renderProductStill({
          productOrId: targetProduct,
          variantKey: targetVariant,
          frame: targetFrame,
          renderMode,
          onLog: appendLog,
          onProgress: (prog) => {
            broadcast('still_progress', {
              isRendering: true,
              frame: targetFrame,
              variantKey: targetVariant,
              ...prog,
            });
          },
        });

        // Konversi frame ke Base64 Data URL & langsung hapus berkas temp dari disk!
        // Ini menjamin folder out/previews TIDAK PERNAH menimbun berkas gambar pratinjau.
        let previewDataUrl = '';
        if (result.previewPath && fs.existsSync(result.previewPath)) {
          const imgBuffer = fs.readFileSync(result.previewPath);
          previewDataUrl = `data:image/png;base64,${imgBuffer.toString('base64')}`;
          try {
            fs.unlinkSync(result.previewPath);
          } catch (_) { }
        }

        broadcast('still_progress', {
          isRendering: false,
          step: 'done',
          percent: 100,
          message: 'Pratinjau frame berhasil dibuat!',
          frame: targetFrame,
          variantKey: targetVariant,
        });

        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          success: true,
          previewUrl: previewDataUrl,
        }));
      } catch (err) {
        appendLog(`[ERROR PREVIEW] ${err.message}`);
        broadcast('still_progress', {
          isRendering: false,
          step: 'error',
          percent: 0,
          message: `Gagal merender frame: ${err.message}`,
        });
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: err.message }));
      }
    });
    return;
  }

  // 12b. API: Pratinjau Langsung (renderStill, diantrekan + di-cache)
  // Dipakai panel "Pratinjau Langsung" di Web Studio. Gambar yang dikembalikan dirender oleh
  // komposisi Remotion yang sama dengan render akhir, jadi tampilannya identik dengan video.
  if (pathname === '/api/preview-live' && req.method === 'POST') {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', async () => {
      const sendJson = (code, obj) => {
        res.writeHead(code, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(obj));
      };
      try {
        if (renderState.isRendering) {
          return sendJson(409, { error: 'Render video sedang berjalan. Pratinjau dilanjutkan setelah render selesai.' });
        }
        const { productData, variantKey, frame, renderMode } = JSON.parse(body);
        if (!productData) return sendJson(400, { error: 'productData wajib diisi.' });
        const targetMode = renderMode === 'cover' ? 'cover' : 'video';
        const targetFrame = targetMode === 'cover' ? 0 : Math.max(0, parseInt(frame, 10) || 0);
        const targetVariant = variantKey || 'v1';

        // Kunci cache menyertakan waktu ubah file JSON transkrip di public/, sehingga hasil lama
        // otomatis tidak dipakai setelah subtitle dikoreksi.
        let transcriptStamp = 0;
        try {
          const checkStamp = (dir) => {
            if (!fs.existsSync(dir)) return;
            for (const f of fs.readdirSync(dir)) {
              const fp = path.join(dir, f);
              const st = fs.statSync(fp);
              if (st.isDirectory()) {
                checkStamp(fp);
              } else if (f.toLowerCase().endsWith('.json') || f.toLowerCase().endsWith('.tsx') || f.toLowerCase().endsWith('.ts')) {
                transcriptStamp = Math.max(transcriptStamp, st.mtimeMs);
              }
            }
          };
          checkStamp(PUBLIC_DIR);
          checkStamp(path.join(__dirname, 'src'));
        } catch (_) { }

        const key = crypto
          .createHash('sha1')
          .update(JSON.stringify({ productData, targetVariant, targetFrame, targetMode, transcriptStamp }))
          .digest('hex');

        if (liveCache.has(key)) {
          return sendJson(200, { success: true, cached: true, previewUrl: liveCache.get(key) });
        }

        // Antrean berurutan: Chromium hanya merender satu frame pada satu waktu.
        const job = liveChain.then(async () => {
          const result = await renderProductStill({
            productOrId: productData,
            variantKey: targetVariant,
            frame: targetFrame,
            renderMode: targetMode,
            onLog: () => { },
            onProgress: () => { },
          });
          if (!result.previewPath || !fs.existsSync(result.previewPath)) {
            throw new Error('Frame pratinjau tidak ditemukan setelah render.');
          }
          const dataUrl = `data:image/png;base64,${fs.readFileSync(result.previewPath).toString('base64')}`;
          try { fs.unlinkSync(result.previewPath); } catch (_) { }
          return dataUrl;
        });
        liveChain = job.catch(() => { });

        const dataUrl = await job;
        liveCache.set(key, dataUrl);
        while (liveCache.size > LIVE_CACHE_MAX) liveCache.delete(liveCache.keys().next().value);
        sendJson(200, { success: true, cached: false, previewUrl: dataUrl });
      } catch (err) {
        appendLog(`[PREVIEW-LIVE] ${err.message}`);
        sendJson(500, { error: err.message });
      }
    });
    return;
  }

  // 12c. API: Render Cover / Thumbnail JPG (1080x1920) ke out/
  if (pathname === '/api/render-cover' && req.method === 'POST') {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', async () => {
      const sendJson = (code, obj) => {
        res.writeHead(code, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(obj));
      };
      try {
        const { productId, productData, variantKey, customOutputName, videoName, imageDataUrl } = JSON.parse(body || '{}');

        let targetProduct = productData || (productId ? loadProduct(productId) : null);
        let targetVariant = variantKey;
        let targetOutputName = customOutputName;

        let detectedPlatformSuffix = '';
        if (!targetProduct && videoName) {
          const cleanName = path.basename(videoName).replace(/\.mp4$/i, '');
          const match = cleanName.match(/^(.*?)\s+(v\d+)(?:\s*\((.*?)\))?$/i);
          const parsedTitle = match ? match[1].trim() : cleanName;
          const parsedVariant = match ? match[2].toLowerCase() : 'v1';
          if (match && match[3]) detectedPlatformSuffix = ` (${match[3].trim()})`;
          if (!targetVariant) targetVariant = parsedVariant;
          if (!targetOutputName) targetOutputName = parsedTitle;

          // Cari di daftar produk
          const productList = listProducts();
          const found = productList.find(p => p.name.trim().toLowerCase() === parsedTitle.toLowerCase())
            || productList.find(p => parsedTitle.toLowerCase().includes(p.name.trim().toLowerCase()) || p.name.trim().toLowerCase().includes(parsedTitle.toLowerCase()));
          if (found) {
            targetProduct = loadProduct(found.id);
          } else {
            targetProduct = { id: 'custom', name: parsedTitle, variants: {} };
          }
        }

        if (!targetProduct) {
          const allProds = listProducts();
          targetProduct = allProds.length > 0 ? loadProduct(allProds[0].id) : { id: 'default', name: 'Produk', variants: {} };
        }
        if (!targetVariant) targetVariant = 'v1';
        if (productId && productData) {
          if (productData.studioMode === 'frame') {
            saveFrameProject(productId, productData);
          } else {
            saveProduct(productId, productData);
          }
        }

        // Safety guard: jika targetOutputName milik produk lain, kembalikan ke targetProduct.name
        if (targetOutputName && targetProduct && targetOutputName.toLowerCase() !== (targetProduct.name || '').trim().toLowerCase()) {
          try {
            const allProducts = listProducts();
            const activeId = productId || targetProduct.id;
            const matchedOther = allProducts.find(p =>
              p.id !== activeId &&
              (p.name.trim().toLowerCase() === targetOutputName.toLowerCase() || p.id === targetOutputName)
            );
            if (matchedOther) {
              appendLog(`[SAFETY] Cover targetOutputName "${targetOutputName}" terdeteksi milik produk lain (${matchedOther.name}). Mengalihkan ke "${targetProduct.name}".`);
              targetOutputName = targetProduct.name;
            }
          } catch (e) { }
        }

        // Jalur Instan (< 20ms): jika kanvas thumbnail mengirimkan imageDataUrl JPEG 1080x1920 langsung
        if (typeof imageDataUrl === 'string' && imageDataUrl.startsWith('data:image/jpeg;base64,')) {
          if (!fs.existsSync(OUT_DIR)) {
            fs.mkdirSync(OUT_DIR, { recursive: true });
          }
          const rawTitle = targetOutputName || targetProduct.name || 'Produk';
          let cleanProductName = rawTitle.replace(/[/\\?%*:|"<>]/g, '-').trim();
          const vRegex = new RegExp(`\\s+${targetVariant}(?:\\s*\\([^)]+\\))?$`, 'i');
          cleanProductName = cleanProductName.replace(vRegex, '').trim();
          const coverFileName = `${cleanProductName} ${targetVariant}${detectedPlatformSuffix}-cover.jpg`;
          const coverLocation = path.join(OUT_DIR, coverFileName);
          const base64Data = imageDataUrl.replace(/^data:image\/jpeg;base64,/, '');
          await fs.promises.writeFile(coverLocation, Buffer.from(base64Data, 'base64'));
          appendLog(`[COVER INSTAN] Thumbnail disimpan ke: out/${coverFileName}`);
          fileWatcher.notifyFileChange('videos', coverFileName);
          sendJson(200, {
            success: true,
            coverFileName,
            coverUrl: `/out/${encodeURIComponent(coverFileName)}`,
          });
          return;
        }

        const job = liveChain.then(async () => {
          return await renderProductCover({
            productOrId: targetProduct,
            variantKey: targetVariant,
            customOutputName: targetOutputName || targetProduct.name,
            platformSuffix: detectedPlatformSuffix,
            onLog: appendLog,
            onProgress: () => { },
          });
        });
        liveChain = job.catch(() => { });

        const result = await job;
        sendJson(200, {
          success: true,
          coverFileName: result.coverFileName,
          coverUrl: `/out/${encodeOutUrlPath(result.coverFileName)}`,
        });
      } catch (err) {
        appendLog(`[ERROR COVER] ${err.message}`);
        sendJson(500, { error: err.message });
      }
    });
    return;
  }

  // 12c. API: Auto Deteksi Frame Produk Terbaik untuk Cover Mode 1 (FFmpeg Smart-Frame Lokal)
  if (pathname === '/api/cover/auto-detect' && req.method === 'POST') {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', async () => {
      const sendJson = (code, obj) => {
        res.writeHead(code, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(obj));
      };
      try {
        const { productId, productData, variantKey = 'v1' } = JSON.parse(body || '{}');
        let targetProduct = productData || null;
        if (!targetProduct && productId) {
          targetProduct = loadProduct(productId);
        }
        if (!targetProduct) {
          sendJson(400, { error: 'Data produk tidak ditemukan.' });
          return;
        }
        const detected = await detectBestCoverFrame({
          product: targetProduct,
          variantKey,
          publicDir: PUBLIC_DIR,
          onLog: appendLog,
        });
        if (!detected) {
          sendJson(404, { error: 'Tidak ada file video lokal pada 4 babak storyboard untuk dideteksi.' });
          return;
        }
        sendJson(200, {
          success: true,
          ...detected,
        });
      } catch (err) {
        appendLog(`[ERROR SMART COVER] ${err.message}`);
        sendJson(500, { error: err.message });
      }
    });
    return;
  }

  // 13. API: Start Render (Pure Node via renderProductVariant)
  if (pathname === '/api/render' && req.method === 'POST') {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', async () => {
      try {
        const { productId, productData, target, fps, customOutputName, useGpu, quality, autoRenderCover } = JSON.parse(body);

        let product;
        if (productData) {
          product = productData;
          if (productId) {
            if (productData.studioMode === 'frame') {
              saveFrameProject(productId, productData);
            } else {
              saveProduct(productId, productData);
            }
          }
        } else {
          try {
            product = loadProduct(productId || 'blackmores');
          } catch (_) {
            product = loadFrameProject(productId);
          }
        }

        let resolvedTitle = (customOutputName || product.name || 'video').trim();

        // Safety guard: jika customOutputName adalah nama produk LAIN yang tersimpan di server,
        // cegah video tersimpan ke nama produk sebelumnya dan kembalikan ke product.name
        if (resolvedTitle && resolvedTitle.toLowerCase() !== (product.name || '').trim().toLowerCase()) {
          try {
            const allProducts = listProducts();
            const activeId = productId || product.id;
            const matchedOther = allProducts.find(p =>
              p.id !== activeId &&
              (p.name.trim().toLowerCase() === resolvedTitle.toLowerCase() || p.id === resolvedTitle)
            );
            if (matchedOther) {
              appendLog(`[SAFETY] customOutputName "${resolvedTitle}" terdeteksi milik produk lain (${matchedOther.name} [${matchedOther.id}]). Mengalihkan nama berkas kembali ke produk aktif: "${product.name}".`, true);
              resolvedTitle = (product.name || 'video').trim();
            }
          } catch (e) {
            // Ignore safety guard check error
          }
        }

        const resolvedProductId = String(productId || product.id || '').trim();
        const resolvedTarget = target || 'v1';
        const studioMode = product?.studioMode === 'frame' ? 'frame' : 'storyboard';
        const jobSnapshot = {
          jobId: `rq_${Date.now()}_${++renderState.jobSeq}`,
          productId: resolvedProductId,
          resolvedTitle,
          studioMode,
          product: JSON.parse(JSON.stringify(product)),
          target: resolvedTarget,
          fps: parseInt(fps || '60', 10),
          useGpu: Boolean(useGpu),
          quality: quality || 'balanced',
          autoRenderCover: autoRenderCover !== false,
          queuedAt: new Date().toISOString(),
        };

        if (renderState.isRendering) {
          if (
            renderState.activeJob &&
            renderState.activeJob.productId === resolvedProductId &&
            renderState.activeJob.target === resolvedTarget
          ) {
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({
              success: true,
              alreadyRendering: true,
              queued: false,
              jobId: renderState.activeJob.jobId,
              message: `"${resolvedTitle}" sedang dirender saat ini.`,
              ...serializeRenderQueueState(),
            }));
            return;
          }

          const existingIdx = renderState.queue.findIndex(
            q => q.productId === resolvedProductId && q.target === resolvedTarget
          );
          if (existingIdx !== -1) {
            renderState.queue[existingIdx].product = jobSnapshot.product;
            renderState.queue[existingIdx].resolvedTitle = jobSnapshot.resolvedTitle;
            broadcastRenderQueue();
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({
              success: true,
              alreadyQueued: true,
              queued: true,
              position: existingIdx + 1,
              jobId: renderState.queue[existingIdx].jobId,
              message: `"${resolvedTitle}" sudah ada di antrean #${existingIdx + 1} (data diperbarui).`,
              ...serializeRenderQueueState(),
            }));
            return;
          }

          renderState.queue.push(jobSnapshot);
          const pos = renderState.queue.length;
          appendLog(`[ANTREAN RENDER] "${resolvedTitle}" masuk antrean #${pos}.`);
          broadcastRenderQueue();
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({
            success: true,
            queued: true,
            position: pos,
            jobId: jobSnapshot.jobId,
            message: `"${resolvedTitle}" masuk antrean render #${pos}.`,
            ...serializeRenderQueueState(),
          }));
          return;
        }

        const myRunId = startRenderJob(jobSnapshot);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          success: true,
          queued: false,
          runId: myRunId,
          jobId: jobSnapshot.jobId,
          message: 'Render dimulai di latar belakang',
          ...serializeRenderQueueState(),
        }));
      } catch (err) {
        if (!renderState.activeJob) renderState.isRendering = false;
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: err.message }));
      }
    });
    return;
  }

  // 13b. API: Remove One Waiting Job from Render Queue
  if (pathname === '/api/render-queue/remove' && req.method === 'POST') {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', () => {
      try {
        const { jobId } = JSON.parse(body || '{}');
        const idx = renderState.queue.findIndex(q => q.jobId === jobId);
        if (idx === -1) {
          res.writeHead(404, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'Item antrean tidak ditemukan atau sudah mulai dirender.' }));
          return;
        }
        const [removed] = renderState.queue.splice(idx, 1);
        appendLog(`[ANTREAN RENDER] "${removed.resolvedTitle}" dihapus dari antrean.`);
        broadcastRenderQueue();
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: true, removed: serializeRenderJob(removed), ...serializeRenderQueueState() }));
      } catch (err) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: err.message }));
      }
    });
    return;
  }

  // 13c. API: Clear All Waiting Jobs from Render Queue
  if (pathname === '/api/render-queue/clear' && req.method === 'POST') {
    const count = renderState.queue.length;
    renderState.queue = [];
    if (count > 0) appendLog(`[ANTREAN RENDER] ${count} item menunggu dikosongkan dari antrean.`);
    broadcastRenderQueue();
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ success: true, cleared: count, ...serializeRenderQueueState() }));
    return;
  }

  // 14. API: Cancel Render
  if (pathname === '/api/cancel' && req.method === 'POST') {
    if (renderState.isRendering) {
      const cancelledJob = renderState.activeJob;
      appendLog(`[WEB STUDIO] Membatalkan proses render${cancelledJob ? ` "${cancelledJob.resolvedTitle}"` : ''}...`);
      renderState.isRendering = false;
      renderState.cancelled = true;
      renderState.activeJob = null;
      renderState.lastError = 'Render dibatalkan oleh pengguna';
      renderState.currentProgress = {
        ...renderState.currentProgress,
        step: 'cancelled',
      };
      if (typeof renderState.cancelFn === 'function') {
        try { renderState.cancelFn(); } catch (_) { }
        renderState.cancelFn = null;
      }
      const cancelledRunId = renderState.runId;
      setTimeout(() => {
        if (renderState.runId === cancelledRunId && !renderState.isRendering) {
          cleanupOrphanedRenderFiles();
          processNextRenderJob();
        }
      }, 850);
      broadcast('done', {
        code: -1,
        cancelled: true,
        error: renderState.lastError,
        productId: cancelledJob?.productId || '',
        productName: cancelledJob?.resolvedTitle || '',
        studioMode: cancelledJob?.studioMode || 'storyboard',
        remainingQueue: renderState.queue.length,
      });
      broadcastRenderQueue();
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ success: true, cancelled: true, message: 'Render dibatalkan', ...serializeRenderQueueState() }));
    } else {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Tidak ada proses render yang sedang berjalan' }));
    }
    return;
  }

  // 15. Static: Out Previews (Images)
  if (pathname.startsWith('/out/previews/')) {
    const filename = path.basename(pathname);
    const filePath = path.join(OUT_DIR, 'previews', filename);
    const ext = path.extname(filePath).toLowerCase();
    const prevMime = ext === '.jpg' || ext === '.jpeg' ? 'image/jpeg' : ext === '.webp' ? 'image/webp' : 'image/png';
    serveStaticFile(req, res, filePath, prevMime);
    return;
  }

  // 16. Static: Out Videos & Covers (supports out/*.mp4 and out/video-bingkai/*.mp4)
  if (pathname.startsWith('/out/')) {
    const rawRel = decodeURIComponent(pathname.slice('/out/'.length));
    const filePath = resolveOutFilePath(rawRel);
    if (!filePath) {
      res.writeHead(400);
      res.end('Invalid path');
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    const outMime = {
      '.mp4': 'video/mp4',
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.png': 'image/png',
      '.webp': 'image/webp',
    }[ext] || 'video/mp4';
    serveStaticFile(req, res, filePath, outMime);
    return;
  }

  // 17. Static: Public Assets (supports nested public/products/<id>/...)
  if (pathname.startsWith('/public/')) {
    const rel = pathname.slice('/public/'.length);
    const filePath = resolvePublicFilePath(rel);
    const ext = path.extname(filePath).toLowerCase();
    const mimeMap = {
      '.mp4': 'video/mp4',
      '.mov': 'video/quicktime',
      '.webm': 'video/webm',
      '.mkv': 'video/x-matroska',
      '.mp3': 'audio/mpeg',
      '.wav': 'audio/wav',
      '.m4a': 'audio/mp4',
      '.aac': 'audio/aac',
      '.json': 'application/json',
      '.png': 'image/png',
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.webp': 'image/webp',
    };
    serveStaticFile(req, res, filePath, mimeMap[ext] || 'application/octet-stream');
    return;
  }

  // 17b. Static: Dedicated Merger Workspace (merger/inputs & merger/outputs)
  if (pathname.startsWith('/merger/inputs/') || pathname.startsWith('/merger/outputs/')) {
    const isOut = pathname.startsWith('/merger/outputs/');
    const subDir = isOut ? path.join(__dirname, 'merger', 'outputs') : path.join(__dirname, 'merger', 'inputs');
    const filename = path.basename(pathname);
    const filePath = path.resolve(subDir, filename);
    if (!filePath.startsWith(subDir)) {
      res.writeHead(403, { 'Content-Type': 'text/plain' });
      res.end('Akses ditolak');
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    const mimeMap = {
      '.mp4': 'video/mp4',
      '.mov': 'video/quicktime',
      '.webm': 'video/webm',
      '.mkv': 'video/x-matroska',
    };
    serveStaticFile(req, res, filePath, mimeMap[ext] || 'video/mp4');
    return;
  }

  // 18. Static: Web Frontend
  if (pathname === '/' || pathname === '/index.html') {
    serveStaticFile(req, res, path.join(WEB_DIR, 'index.html'), 'text/html; charset=utf-8');
    return;
  }
  if (pathname === '/app.css') {
    serveStaticFile(req, res, path.join(WEB_DIR, 'app.css'), 'text/css; charset=utf-8');
    return;
  }
  if (pathname === '/app.js') {
    serveStaticFile(req, res, path.join(WEB_DIR, 'app.js'), 'application/javascript; charset=utf-8');
    return;
  }
  // Modul template hook + warna otomatis (dipakai bersama oleh web preview dan render Remotion)
  if (pathname === '/hook-templates.js') {
    serveStaticFile(req, res, path.join(WEB_DIR, 'hook-templates.js'), 'application/javascript; charset=utf-8');
    return;
  }
  if (pathname === '/favicon.svg' || pathname === '/favicon.ico') {
    serveStaticFile(req, res, path.join(WEB_DIR, 'favicon.svg'), 'image/svg+xml');
    return;
  }

  if (pathname === '/api/upload-history' && req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(loadUploadHistory()));
    return;
  }

  if (pathname === '/api/supabase-status' && req.method === 'GET') {
    const creds = resolveSupabaseCredentials();
    const webBaseUrl = resolveAffiliateWebUrl();
    const shouldPing = urlObj.searchParams.get('ping') === '1';

    if (!creds.configured && webBaseUrl) {
      let webHost = webBaseUrl;
      try { webHost = new URL(webBaseUrl).host; } catch (_) { }
      if (!shouldPing) {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ configured: true, connected: true, mode: 'vercel-api', host: webHost, source: 'config.affiliateWebUrl' }));
        return;
      }
      try {
        const pingRes = await fetch(`${webBaseUrl}/api/videos`);
        const pingJson = await pingRes.json();
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          configured: true,
          connected: pingRes.ok && Array.isArray(pingJson?.items),
          mode: 'vercel-api',
          host: webHost,
          source: 'config.affiliateWebUrl',
          totalRows: Array.isArray(pingJson?.items) ? pingJson.items.length : 0,
        }));
      } catch (err) {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          configured: true,
          connected: false,
          mode: 'vercel-api',
          host: webHost,
          source: 'config.affiliateWebUrl',
          error: err.message,
        }));
      }
      return;
    }

    if (!creds.configured) {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ configured: false, connected: false, host: '', source: '' }));
      return;
    }
    if (!shouldPing) {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ configured: true, connected: true, host: creds.host, source: creds.source }));
      return;
    }

    try {
      const rows = await supabaseRestRequest(creds, 'GET', 'affiliate_videos?select=id&order=created_at.desc');
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        configured: true,
        connected: true,
        host: creds.host,
        source: creds.source,
        totalRows: Array.isArray(rows) ? rows.length : 0,
      }));
    } catch (err) {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        configured: true,
        connected: false,
        host: creds.host,
        source: creds.source,
        error: err.message,
      }));
    }
    return;
  }

  if (pathname === '/api/supabase-sync' && req.method === 'POST') {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', async () => {
      try {
        const payload = JSON.parse(body || '{}');
        const history = loadUploadHistory();
        const targetVideo = payload.videoName ? normalizeOutRelPath(String(payload.videoName)) : '';

        let entries = [];
        if (targetVideo) {
          const histEntry = history[targetVideo] || history[path.basename(targetVideo)];
          if (!histEntry || !histEntry.url) {
            res.writeHead(400, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({
              error: `Video "${targetVideo}" belum memiliki link Google Drive. Unggah ke Google Drive terlebih dahulu.`
            }));
            return;
          }
          entries = [{ filename: targetVideo, meta: histEntry }];
        } else {
          const forceAll = Boolean(payload.forceAll);
          entries = Object.entries(history)
            .filter(([, info]) => {
              if (!info || typeof info !== 'object' || !String(info.url || '').trim()) return false;
              return forceAll ? true : !info.supabaseSynced;
            })
            .map(([fname, info]) => ({ filename: fname, meta: info }));
        }

        if (entries.length === 0) {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({
            success: true,
            insertedCount: 0,
            updatedCount: 0,
            totalProcessed: 0,
            results: [],
            history: loadUploadHistory(),
          }));
          return;
        }

        appendLog(`[SUPABASE SYNC] Menyinkronkan ${entries.length} video Google Drive ke database affiliate_videos...`);
        const syncRes = await upsertVideosToAffiliateSupabase(entries, appendLog);

        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          success: true,
          insertedCount: syncRes.insertedCount,
          updatedCount: syncRes.updatedCount,
          totalProcessed: syncRes.results.length,
          results: syncRes.results,
          history: loadUploadHistory(),
        }));
      } catch (err) {
        appendLog(`[SUPABASE ERROR] ${err.message}`);
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: err.message }));
      }
    });
    return;
  }

  if (pathname === '/api/cleanup-temp' && req.method === 'POST') {
    const result = cleanupRemotionTemp({
      maxAgeMs: 0, // hapus semua temp remotion yang sudah tidak dipakai
      onLog: (msg) => appendLog(msg)
    });
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ success: true, ...result }));
    return;
  }

  // 19. API: Folder Khusus Alat Gabung Video (Terpisah di merger/inputs & merger/outputs)
  const MERGER_DIR = path.join(__dirname, 'merger');
  const MERGER_INPUTS_DIR = path.join(MERGER_DIR, 'inputs');
  const MERGER_OUTPUTS_DIR = path.join(MERGER_DIR, 'outputs');

  if (pathname === '/api/merger/upload' && req.method === 'POST') {
    const rawFilename = urlObj.searchParams.get('filename') || `clip-${Date.now()}.mp4`;
    const safeFilename = path.basename(rawFilename).replace(/[^\w.-]/g, '_');
    if (!fs.existsSync(MERGER_INPUTS_DIR)) {
      fs.mkdirSync(MERGER_INPUTS_DIR, { recursive: true });
    }
    const targetPath = path.join(MERGER_INPUTS_DIR, safeFilename);
    const tempPath = `${targetPath}.part`;

    appendLog(`[MERGER UPLOAD] Menerima file bahan gabungan: merger/inputs/${safeFilename}...`);
    const writeStream = fs.createWriteStream(tempPath, { highWaterMark: 4 * 1024 * 1024 });

    const cleanupTemp = () => {
      try { if (fs.existsSync(tempPath)) fs.unlinkSync(tempPath); } catch (_) { }
    };

    req.on('aborted', () => {
      writeStream.destroy();
      cleanupTemp();
    });

    req.pipe(writeStream);
    writeStream.on('finish', async () => {
      try {
        await fs.promises.rename(tempPath, targetPath);
        const stat = await fs.promises.stat(targetPath);
        const sizeMB = +(stat.size / (1024 * 1024)).toFixed(1);
        appendLog(`[MERGER UPLOAD] Tersimpan di merger/inputs/${safeFilename} (${sizeMB} MB)`);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: true, fileName: safeFilename, sizeMB }));
      } catch (err) {
        cleanupTemp();
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: err.message }));
      }
    });
    writeStream.on('error', (err) => {
      cleanupTemp();
      if (!res.headersSent) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: err.message }));
      }
    });
    return;
  }

  if (pathname === '/api/merger/sources' && req.method === 'GET') {
    try {
      if (!fs.existsSync(MERGER_INPUTS_DIR)) fs.mkdirSync(MERGER_INPUTS_DIR, { recursive: true });
      if (!fs.existsSync(MERGER_OUTPUTS_DIR)) fs.mkdirSync(MERGER_OUTPUTS_DIR, { recursive: true });

      const videoExts = new Set(['.mp4', '.mov', '.mkv', '.webm']);
      const scanIsolatedDir = (dirPath, bucket) => {
        const list = [];
        const entries = fs.readdirSync(dirPath, { withFileTypes: true });
        for (const entry of entries) {
          if (!entry.isFile()) continue;
          const ext = path.extname(entry.name).toLowerCase();
          if (!videoExts.has(ext) || entry.name.endsWith('.part') || entry.name.startsWith('.')) continue;
          const full = path.join(dirPath, entry.name);
          try {
            const stat = fs.statSync(full);
            const dur = getVideoDurationSec(full);
            list.push({
              bucket,
              fileName: entry.name,
              sizeMB: +(stat.size / (1024 * 1024)).toFixed(1),
              durationSec: dur ? Math.round(dur * 10) / 10 : null,
              mtimeMs: stat.mtimeMs,
              previewUrl: `/merger/${bucket}/${encodeURIComponent(entry.name)}`,
            });
          } catch (_) { }
        }
        list.sort((a, b) => b.mtimeMs - a.mtimeMs);
        return list;
      };

      const inputs = scanIsolatedDir(MERGER_INPUTS_DIR, 'inputs');
      const outputs = scanIsolatedDir(MERGER_OUTPUTS_DIR, 'outputs');

      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ inputs, outputs }));
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: err.message }));
    }
    return;
  }

  if (pathname === '/api/merger/file' && req.method === 'DELETE') {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', () => {
      try {
        const { bucket, fileName } = JSON.parse(body || '{}');
        const baseDir = bucket === 'outputs' ? MERGER_OUTPUTS_DIR : MERGER_INPUTS_DIR;
        const safeName = path.basename(String(fileName || ''));
        const target = path.resolve(baseDir, safeName);
        if (!safeName || !target.startsWith(baseDir) || !fs.existsSync(target)) {
          res.writeHead(404, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'File tidak ditemukan' }));
          return;
        }
        fs.unlinkSync(target);
        appendLog(`[MERGER] Menghapus file merger/${bucket === 'outputs' ? 'outputs' : 'inputs'}/${safeName}`);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: true }));
      } catch (err) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: err.message }));
      }
    });
    return;
  }

  // 20. API: Gabungkan Beberapa Video Menjadi Satu ke merger/outputs/ (FFmpeg Merger)
  if (pathname === '/api/merge-videos' && req.method === 'POST') {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', async () => {
      const sendJson = (code, obj) => {
        if (!res.headersSent) {
          res.writeHead(code, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify(obj));
        }
      };

      try {
        const payload = JSON.parse(body || '{}');
        const rawClips = Array.isArray(payload.clips) ? payload.clips : [];
        if (rawClips.length < 2) {
          sendJson(400, { error: 'Pilih minimal 2 klip video untuk digabungkan.' });
          return;
        }

        const resolveMergerInputPath = (fileName) => {
          const safeName = path.basename(String(fileName || ''));
          const resolved = path.resolve(MERGER_INPUTS_DIR, safeName);
          if (!safeName || !resolved.startsWith(MERGER_INPUTS_DIR)) {
            throw new Error('Path video di luar folder merger/inputs.');
          }
          if (!fs.existsSync(resolved)) {
            throw new Error(`File video tidak ditemukan di merger/inputs: ${safeName}`);
          }
          return resolved;
        };

        const probeMediaInfo = (filePath) => new Promise((resolve) => {
          const child = spawn('ffprobe', [
            '-v', 'error',
            '-show_entries', 'stream=codec_type,width,height:stream_tags=rotate:stream_side_data=rotation:format=duration',
            '-of', 'json',
            filePath,
          ], { windowsHide: true });
          let out = '';
          child.stdout.on('data', d => { out += d.toString(); });
          child.on('close', () => {
            try {
              const parsed = JSON.parse(out || '{}');
              const streams = Array.isArray(parsed.streams) ? parsed.streams : [];
              const vStream = streams.find(s => s.codec_type === 'video') || {};
              const hasAudio = streams.some(s => s.codec_type === 'audio');
              const duration = parseFloat(parsed.format?.duration) || getVideoDurationSec(filePath) || 5;
              let rawW = parseInt(vStream.width, 10) || 1080;
              let rawH = parseInt(vStream.height, 10) || 1920;
              let rot = parseFloat(vStream.tags?.rotate) || 0;
              if (!rot && Array.isArray(vStream.side_data_list)) {
                for (const sd of vStream.side_data_list) {
                  if (sd && sd.rotation !== undefined) {
                    rot = parseFloat(sd.rotation) || 0;
                    break;
                  }
                }
              }
              const normRot = Math.abs(Math.round(rot)) % 180;
              const isRotated90 = normRot === 90;
              resolve({
                width: isRotated90 ? rawH : rawW,
                height: isRotated90 ? rawW : rawH,
                duration: Math.max(0.2, duration),
                hasAudio,
              });
            } catch {
              resolve({ width: 1080, height: 1920, duration: getVideoDurationSec(filePath) || 5, hasAudio: true });
            }
          });
          child.on('error', () => {
            resolve({ width: 1080, height: 1920, duration: getVideoDurationSec(filePath) || 5, hasAudio: true });
          });
        });

        const resolvedClips = [];
        for (const c of rawClips) {
          const fullPath = resolveMergerInputPath(c.fileName || c.relPath);
          const info = await probeMediaInfo(fullPath);
          const startSec = Math.max(0, parseFloat(c.startSec) || 0);
          const rawEnd = c.endSec !== undefined && c.endSec !== null && c.endSec !== '' ? parseFloat(c.endSec) : null;
          const endSec = (rawEnd !== null && !isNaN(rawEnd) && rawEnd > startSec)
            ? Math.min(info.duration, rawEnd)
            : null;
          const effectiveDur = Math.max(0.2, (endSec !== null ? endSec : info.duration) - startSec);
          resolvedClips.push({
            ...c,
            fullPath,
            info,
            startSec,
            endSec,
            effectiveDur,
            muted: Boolean(c.muted),
          });
        }

        const rawOutName = String(payload.outputName || `gabungan-${Date.now()}`)
          .replace(/\.mp4$/i, '')
          .replace(/[^\w\s.-]/g, '')
          .trim()
          .replace(/\s+/g, '-') || `gabungan-${Date.now()}`;
        const outFileName = `${rawOutName}.mp4`;

        if (!fs.existsSync(MERGER_OUTPUTS_DIR)) {
          fs.mkdirSync(MERGER_OUTPUTS_DIR, { recursive: true });
        }

        const finalOutputPath = path.join(MERGER_OUTPUTS_DIR, outFileName);
        const tempOutputPath = path.join(os.tmpdir(), `merge_out_${Date.now()}_${Math.random().toString(36).slice(2, 7)}.mp4`);
        const totalExpectedSec = resolvedClips.reduce((acc, c) => acc + c.effectiveDur, 0);
        const previewUrl = `/merger/outputs/${encodeURIComponent(outFileName)}`;

        const mode = payload.mode === 'fast_copy' ? 'fast_copy' : 'smart_normalize';
        const hasTrimOrMute = resolvedClips.some(c => c.startSec > 0 || c.endSec !== null || c.muted);

        appendLog(`[MERGER] Menggabungkan ${resolvedClips.length} video (${totalExpectedSec.toFixed(1)}s) -> merger/outputs/${outFileName}...`);
        broadcast('merger_progress', { percent: 5, step: 'Menyiapkan klip sumber...' });

        let ffmpegArgs = [];
        let concatListPath = null;

        if (mode === 'fast_copy' && !hasTrimOrMute) {
          concatListPath = path.join(os.tmpdir(), `merge_list_${Date.now()}.txt`);
          const listContent = resolvedClips
            .map(c => `file '${c.fullPath.replace(/\\/g, '/').replace(/'/g, "'\\''")}'`)
            .join('\n');
          fs.writeFileSync(concatListPath, listContent, 'utf8');
          ffmpegArgs = [
            '-y',
            '-f', 'concat',
            '-safe', '0',
            '-i', concatListPath,
            '-c', 'copy',
            '-movflags', '+faststart',
            '-progress', 'pipe:1',
            '-nostats',
            tempOutputPath,
          ];
        } else {
          const resChoice = payload.resolution || '1080x1920';
          let targetW = 1080;
          let targetH = 1920;
          if (resChoice === '1920x1080') {
            targetW = 1920;
            targetH = 1080;
          } else if (resChoice === 'match_first') {
            targetW = Math.max(2, Math.floor(resolvedClips[0].info.width / 2) * 2);
            targetH = Math.max(2, Math.floor(resolvedClips[0].info.height / 2) * 2);
          }
          const targetFps = parseInt(payload.fps, 10) === 60 ? 60 : 30;
          const fitMode = payload.fitMode || 'cover_crop';

          ffmpegArgs = ['-y'];
          for (const c of resolvedClips) {
            if (c.startSec > 0) {
              ffmpegArgs.push('-ss', c.startSec.toFixed(3));
            }
            if (c.endSec !== null) {
              ffmpegArgs.push('-t', c.effectiveDur.toFixed(3));
            }
            ffmpegArgs.push('-i', c.fullPath);
          }

          const filterParts = [];
          resolvedClips.forEach((c, idx) => {
            if (fitMode === 'blur_pad') {
              filterParts.push(
                `[${idx}:v]split=2[bg${idx}][fg${idx}];` +
                `[bg${idx}]scale=${targetW}:${targetH}:force_original_aspect_ratio=increase,crop=${targetW}:${targetH},boxblur=20:5[bgb${idx}];` +
                `[fg${idx}]scale=${targetW}:${targetH}:force_original_aspect_ratio=decrease[fgs${idx}];` +
                `[bgb${idx}][fgs${idx}]overlay=(W-w)/2:(H-h)/2,setsar=1,fps=${targetFps},format=yuv420p[v${idx}]`
              );
            } else if (fitMode === 'contain_black') {
              filterParts.push(
                `[${idx}:v]scale=${targetW}:${targetH}:force_original_aspect_ratio=decrease,pad=${targetW}:${targetH}:(ow-iw)/2:(oh-ih)/2:black,setsar=1,fps=${targetFps},format=yuv420p[v${idx}]`
              );
            } else {
              filterParts.push(
                `[${idx}:v]scale=${targetW}:${targetH}:force_original_aspect_ratio=increase,crop=${targetW}:${targetH},setsar=1,fps=${targetFps},format=yuv420p[v${idx}]`
              );
            }

            if (!c.muted && c.info.hasAudio) {
              filterParts.push(
                `[${idx}:a]aresample=44100,aformat=sample_fmts=fltp:channel_layouts=stereo,asetpts=PTS-STARTPTS[a${idx}]`
              );
            } else {
              filterParts.push(
                `anullsrc=channel_layout=stereo:sample_rate=44100:d=${c.effectiveDur.toFixed(3)}[a${idx}]`
              );
            }
          });

          const concatInputs = resolvedClips.map((_, idx) => `[v${idx}][a${idx}]`).join('');
          filterParts.push(`${concatInputs}concat=n=${resolvedClips.length}:v=1:a=1[outv][outa]`);

          ffmpegArgs.push(
            '-filter_complex', filterParts.join(';'),
            '-map', '[outv]',
            '-map', '[outa]',
            '-c:v', 'libx264',
            '-preset', 'veryfast',
            '-crf', '20',
            '-c:a', 'aac',
            '-b:a', '192k',
            '-movflags', '+faststart',
            '-progress', 'pipe:1',
            '-nostats',
            tempOutputPath
          );
        }

        try {
          await new Promise((resolve, reject) => {
            const child = spawn('ffmpeg', ffmpegArgs, { windowsHide: true });
            let errLog = '';

            child.stdout.on('data', chunk => {
              const text = chunk.toString();
              const match = text.match(/out_time_us=(\d+)/) || text.match(/out_time_ms=(\d+)/);
              if (match && totalExpectedSec > 0) {
                const curSec = parseInt(match[1], 10) / 1_000_000;
                const pct = Math.max(8, Math.min(96, Math.round((curSec / totalExpectedSec) * 100)));
                broadcast('merger_progress', {
                  percent: pct,
                  step: `Menggabungkan video (${curSec.toFixed(1)}s / ${totalExpectedSec.toFixed(1)}s)...`,
                });
              }
            });

            child.stderr.on('data', chunk => {
              errLog += chunk.toString();
              if (errLog.length > 4000) errLog = errLog.slice(-4000);
            });

            child.on('error', err => reject(new Error(`Gagal menjalankan FFmpeg: ${err.message}`)));
            child.on('close', code => {
              if (code === 0 && fs.existsSync(tempOutputPath)) {
                resolve();
              } else {
                const tail = errLog.trim().split('\n').slice(-4).join(' ');
                const hint = mode === 'fast_copy'
                  ? ' (Coba ubah Mode Penggabungan ke Normalisasi Seragam karena codec/resolusi antar video berbeda)'
                  : '';
                reject(new Error(`FFmpeg gagal (kode ${code})${hint}: ${tail}`));
              }
            });
          });

          const replaced = safeReplaceFile(tempOutputPath, finalOutputPath);
          if (!replaced) {
            throw new Error('File video gabungan sedang terbuka di pemutar lain. Tutup pratinjau lalu coba lagi.');
          }
        } finally {
          if (concatListPath && fs.existsSync(concatListPath)) {
            try { fs.unlinkSync(concatListPath); } catch (_) { }
          }
          if (fs.existsSync(tempOutputPath)) {
            try { fs.unlinkSync(tempOutputPath); } catch (_) { }
          }
        }
        const outStat = fs.statSync(finalOutputPath);
        const sizeMB = +(outStat.size / (1024 * 1024)).toFixed(1);

        appendLog(`[MERGER SUKSES] Video gabungan tersimpan: merger/outputs/${outFileName} (${sizeMB} MB, ${totalExpectedSec.toFixed(1)}s)`);
        broadcast('merger_progress', { percent: 100, step: 'Penggabungan selesai!' });

        sendJson(200, {
          success: true,
          fileName: outFileName,
          folderPath: `merger/outputs/${outFileName}`,
          sizeMB,
          durationSec: +totalExpectedSec.toFixed(1),
          previewUrl,
        });
      } catch (err) {
        appendLog(`[MERGER ERROR] ${err.message}`);
        sendJson(500, { error: err.message });
      }
    });
    return;
  }

  res.writeHead(404, { 'Content-Type': 'text/plain' });
  res.end('404 Not Found');
});

// Handle unexpected stream / SSE socket errors cleanly without crashing
process.on('uncaughtException', (err) => {
  if (err.code === 'EOF' || err.code === 'EPIPE' || err.code === 'ECONNRESET') return;
  console.error('[UNCAUGHT ERROR]', err);
});
process.on('unhandledRejection', (reason) => {
  console.error('[UNHANDLED REJECTION]', reason);
});

// Nonaktifkan requestTimeout default (5 menit) agar upload file video besar tidak terputus
server.requestTimeout = 0;

// Start Server
server.listen(PORT, '0.0.0.0', () => {
  console.log(`\n======================================================`);
  console.log(`🎬 TikTok Affiliate Video Studio (Remotion 4.0 Pure Node)`);
  console.log(`🌐 Server berjalan di: http://localhost:${PORT}`);
  console.log(`   (Port 3000 bebas untuk Remotion Studio: npm run dev)`);
  console.log(`======================================================\n`);
  setTimeout(() => {
    warmupRemotionBrowser((msg) => console.log(msg));
  }, 1000);
  setTimeout(() => {
    cleanupRemotionTemp({
      maxAgeMs: 2 * 60 * 60 * 1000, // bersihkan temp > 2 jam saat startup
      onLog: (msg) => console.log(msg)
    });
  }, 4000);
});

process.on('SIGINT', () => {
  closeRemotionBrowser().finally(() => process.exit(0));
});
process.on('SIGTERM', () => {
  closeRemotionBrowser().finally(() => process.exit(0));
});
