// scripts/smart-cover-frame.mjs
// Deteksi otomatis frame terbaik yang menampilkan produk secara tajam & fokus (Mode 1, 100% lokal via FFmpeg)

import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';

const SAMPLE_W = 160;
const SAMPLE_H = 284;
const FRAME_BYTES = SAMPLE_W * SAMPLE_H * 3;

function extractRgbFrameAt(videoPath, sec) {
  return new Promise((resolve) => {
    const safeSec = Math.max(0, Number(sec) || 0);
    const args = [
      '-hide_banner',
      '-loglevel', 'error',
      '-ss', safeSec.toFixed(3),
      '-i', videoPath,
      '-frames:v', '1',
      '-vf', `scale=${SAMPLE_W}:${SAMPLE_H}:flags=bilinear`,
      '-f', 'rawvideo',
      '-pix_fmt', 'rgb24',
      'pipe:1',
    ];
    execFile(
      'ffmpeg',
      args,
      { encoding: 'buffer', maxBuffer: FRAME_BYTES * 2, timeout: 8000, windowsHide: true },
      (err, stdout) => {
        if (err || !Buffer.isBuffer(stdout) || stdout.length < FRAME_BYTES) {
          resolve(null);
          return;
        }
        resolve(stdout.subarray(0, FRAME_BYTES));
      }
    );
  });
}

function buildCenterColorHist(buf, w, h) {
  const hist = new Float64Array(64); // 4x4x4 RGB bins
  const x0 = Math.floor(w * 0.18);
  const x1 = Math.ceil(w * 0.82);
  const y0 = Math.floor(h * 0.20);
  const y1 = Math.ceil(h * 0.80);
  let total = 0;
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const idx = (y * w + x) * 3;
      const r = buf[idx] >> 6;
      const g = buf[idx + 1] >> 6;
      const b = buf[idx + 2] >> 6;
      hist[(r << 4) | (g << 2) | b] += 1;
      total += 1;
    }
  }
  if (total > 0) {
    for (let i = 0; i < hist.length; i++) hist[i] /= total;
  }
  return hist;
}

function cosineSimilarity(a, b) {
  if (!a || !b || a.length !== b.length) return 0;
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  if (na <= 0 || nb <= 0) return 0;
  return dot / (Math.sqrt(na) * Math.sqrt(nb));
}

function scoreFrameRgb(buf, w, h, refHist = null) {
  const luma = new Float32Array(w * h);
  let sumLuma = 0;
  let sumLumaSq = 0;
  let sumSatCenter = 0;
  let countCenter = 0;

  const cx0 = Math.floor(w * 0.18);
  const cx1 = Math.ceil(w * 0.82);
  const cy0 = Math.floor(h * 0.22);
  const cy1 = Math.ceil(h * 0.78);

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const p = y * w + x;
      const idx = p * 3;
      const r = buf[idx];
      const g = buf[idx + 1];
      const b = buf[idx + 2];
      const Y = 0.299 * r + 0.587 * g + 0.114 * b;
      luma[p] = Y;
      sumLuma += Y;
      sumLumaSq += Y * Y;

      if (x >= cx0 && x < cx1 && y >= cy0 && y < cy1) {
        const maxC = Math.max(r, g, b);
        const minC = Math.min(r, g, b);
        sumSatCenter += maxC > 0 ? (maxC - minC) / maxC : 0;
        countCenter += 1;
      }
    }
  }

  const totalPx = w * h;
  const avgLuma = sumLuma / totalPx;
  const stdLuma = Math.sqrt(Math.max(0, sumLumaSq / totalPx - avgLuma * avgLuma));
  const avgSatCenter = countCenter > 0 ? sumSatCenter / countCenter : 0;

  // Hitung ketajaman (Laplacian variance / gradient energy) di area tengah vs pinggir
  let centerEdgeSum = 0;
  let centerEdgeCount = 0;
  let borderEdgeSum = 0;
  let borderEdgeCount = 0;

  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const p = y * w + x;
      const lap = Math.abs(
        4 * luma[p] - luma[p - 1] - luma[p + 1] - luma[p - w] - luma[p + w]
      );
      if (x >= cx0 && x < cx1 && y >= cy0 && y < cy1) {
        centerEdgeSum += lap;
        centerEdgeCount += 1;
      } else {
        borderEdgeSum += lap;
        borderEdgeCount += 1;
      }
    }
  }

  const centerSharpness = centerEdgeCount > 0 ? centerEdgeSum / centerEdgeCount : 0;
  const borderSharpness = borderEdgeCount > 0 ? borderEdgeSum / borderEdgeCount : 0;
  const centerSaliency = centerSharpness / Math.max(3, borderSharpness + 2);

  // Penalti eksposur ekstrem (terlalu gelap / fade-in hitam / terlalu silau)
  let exposureFactor = 1;
  if (avgLuma < 38) exposureFactor = 0.25;
  else if (avgLuma < 60) exposureFactor = 0.72;
  else if (avgLuma > 235) exposureFactor = 0.35;
  else if (avgLuma > 215) exposureFactor = 0.8;

  // Penalti frame terlalu datar (dinding kosong / transisi blur)
  const contrastFactor = stdLuma < 16 ? 0.35 : Math.min(1.25, stdLuma / 48);

  // Skor gabungan
  let score =
    (centerSharpness * 2.4 + Math.min(3.0, centerSaliency) * 14 + avgSatCenter * 18) *
    exposureFactor *
    contrastFactor;

  let colorSim = 0;
  if (refHist) {
    const frameHist = buildCenterColorHist(buf, w, h);
    colorSim = cosineSimilarity(frameHist, refHist);
    score += colorSim * 28;
  }

  return {
    score: Math.round(score * 100) / 100,
    centerSharpness: Math.round(centerSharpness * 10) / 10,
    centerSaliency: Math.round(centerSaliency * 100) / 100,
    avgLuma: Math.round(avgLuma),
    stdLuma: Math.round(stdLuma),
    colorSim: Math.round(colorSim * 100) / 100,
  };
}

function resolveLocalVideoPath(publicDir, relPath) {
  if (!relPath) return '';
  const clean = String(relPath).replace(/\\/g, '/').replace(/^\/+/, '');
  const direct = path.resolve(publicDir, clean);
  if (direct.startsWith(path.resolve(publicDir)) && fs.existsSync(direct)) {
    return direct;
  }
  return '';
}

async function extractReferenceHist(publicDir, product) {
  const refUrl = String(product?.productImageUrl || '').trim();
  const refPath = /^https?:\/\//i.test(refUrl)
    ? refUrl
    : resolveLocalVideoPath(publicDir, refUrl);
  if (!refPath) return null;
  const buf = await extractRgbFrameAt(refPath, 0);
  if (!buf) return null;
  return buildCenterColorHist(buf, SAMPLE_W, SAMPLE_H);
}

/**
 * Menganalisis klip-klip Mode 1 untuk menemukan frame paling tajam & menonjolkan produk.
 */
export async function detectBestCoverFrame({ product, variantKey = 'v1', publicDir, onLog = () => {} }) {
  const variant = product?.variants?.[variantKey] || product?.variants?.v1 || {};
  const clips = Array.isArray(variant.clips) ? variant.clips : [];
  const fallbackSrc = product?.videoSource || '';

  const clipList = clips.length > 0
    ? clips.slice(0, 4)
    : [{ src: fallbackSrc, startSec: 0, endSec: 6 }];

  const refHist = await extractReferenceHist(publicDir, product).catch(() => null);
  const candidates = [];

  // Sedikit prioritas untuk Klip 2 (Demo) & Klip 3 (Detail Produk) yang paling sering menampilkan produk jelas
  const clipWeights = [1.0, 1.08, 1.12, 1.02];

  for (let i = 0; i < clipList.length; i++) {
    const clip = clipList[i] || {};
    const relSrc = clip.src || fallbackSrc;
    const videoPath = resolveLocalVideoPath(publicDir, relSrc);
    if (!videoPath) continue;

    const startSec = Math.max(0, Number(clip.startSec) || 0);
    const rawEnd = Number(clip.endSec);
    const endSec = Number.isFinite(rawEnd) && rawEnd > startSec + 0.4 ? rawEnd : startSec + 4;
    const span = Math.max(0.5, endSec - startSec);
    const margin = Math.min(0.25, span * 0.12);
    const usableStart = startSec + margin;
    const usableEnd = Math.max(usableStart, endSec - margin);

    const sampleRatios = span >= 2.4 ? [0.18, 0.5, 0.82] : [0.35, 0.7];
    for (const r of sampleRatios) {
      const sec = Math.round((usableStart + (usableEnd - usableStart) * r) * 10) / 10;
      const rgb = await extractRgbFrameAt(videoPath, sec);
      if (!rgb) continue;
      const metrics = scoreFrameRgb(rgb, SAMPLE_W, SAMPLE_H, refHist);
      const weightedScore = Math.round(metrics.score * (clipWeights[i] || 1) * 100) / 100;
      candidates.push({
        clipIndex: i,
        frameSec: sec,
        score: weightedScore,
        ...metrics,
      });
    }
  }

  if (candidates.length === 0) {
    return null;
  }

  candidates.sort((a, b) => b.score - a.score);
  const best = candidates[0];

  const reasonParts = [];
  if (best.centerSharpness >= 12) reasonParts.push('fokus tajam');
  if (best.centerSaliency >= 1.15) reasonParts.push('subjek dominan di tengah');
  if (best.colorSim >= 0.55) reasonParts.push('warna cocok dengan foto produk');
  if (reasonParts.length === 0) reasonParts.push('pencahayaan & detail paling stabil');

  const reason = `Klip ${best.clipIndex + 1} · ${best.frameSec.toFixed(1)}s (${reasonParts.join(', ')})`;
  onLog(`[SMART COVER] Frame terbaik terdeteksi: ${reason} [skor ${best.score}]`);

  return {
    clipIndex: best.clipIndex,
    frameSec: best.frameSec,
    score: best.score,
    reason,
    checkedCount: candidates.length,
  };
}
