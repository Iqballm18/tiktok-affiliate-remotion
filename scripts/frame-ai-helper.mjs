/**
 * frame-ai-helper.mjs
 * Integrasi OpenRouter API (default: meta/muse-ember-1.1:free + auto-fallback :free)
 * untuk generate 5 opsi Hook 2 baris, rekomendasi Gaya Tulisan, dan Caption Video Bingkai
 * menggunakan prompt penuh dari docs/prompt-gemini-hook-bingkai.md (Nama Produk + Kategori + Nomor Video).
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';

export const DEFAULT_AI_BASE_URL = 'https://openrouter.ai/api/v1';
export const DEFAULT_AI_MODEL = 'nvidia/nemotron-3-ultra-550b-a55b:free';

export const DEFAULT_LINK_IN_BIO_CATEGORIES = [
  'Fashion Wanita',
  'Fashion Muslim',
  'Blouse',
  'Hijab',
  'Abaya',
  'One Set',
  'Atasan',
  'Rok',
  'Outer',
  'Tunic',
  'Mukenah',
  'Flatshoes',
  'Tas',
  'Dompet',
  'Aksesoris',
  'Parfum',
  'Fashion Anak',
];

const OPENROUTER_FREE_FALLBACK_MODELS = [
  'nvidia/nemotron-3-ultra-550b-a55b:free',
  'nvidia/nemotron-3.5-super-vl:free',
  'meta/muse-ember-1.1:free',
  'google/gemma-4-31b-it:free',
  'openrouter/free',
];

const BG_NAME_TO_PRESET = new Map([
  ['satin pink', 'satin_blush'],
  ['pink', 'satin_blush'],
  ['satin_blush', 'satin_blush'],
  ['satin ivory', 'satin_ivory'],
  ['ivory', 'satin_ivory'],
  ['satin_ivory', 'satin_ivory'],
  ['linen krem', 'linen_cream'],
  ['linen', 'linen_cream'],
  ['linen_cream', 'linen_cream'],
  ['marmer putih', 'white_marble'],
  ['marmer', 'white_marble'],
  ['white_marble', 'white_marble'],
  ['rose lembut', 'rose_mist'],
  ['rose', 'rose_mist'],
  ['rose_mist', 'rose_mist'],
  ['sage hijau', 'sage_silk'],
  ['sage', 'sage_silk'],
  ['sage_silk', 'sage_silk'],
  ['cokelat mocha', 'mocha_velvet'],
  ['coklat mocha', 'mocha_velvet'],
  ['mocha', 'mocha_velvet'],
  ['mocha_velvet', 'mocha_velvet'],
  ['hitam elegan', 'midnight_silk'],
  ['hitam', 'midnight_silk'],
  ['midnight_silk', 'midnight_silk'],
]);

const STYLE_NAME_TO_ID = new Map([
  ['label+judul', 'eyebrow_serif'],
  ['eyebrow_serif', 'eyebrow_serif'],
  ['kutipan', 'quote_serif'],
  ['quote_serif', 'quote_serif'],
  ['judul+sub', 'title_sub'],
  ['title_sub', 'title_sub'],
  ['pil+judul', 'pill_eyebrow'],
  ['pill_eyebrow', 'pill_eyebrow'],
  ['garis halus', 'divider_serif'],
  ['divider_serif', 'divider_serif'],
  ['editorial', 'serif_editorial'],
  ['serif_editorial', 'serif_editorial'],
  ['modern+miring', 'modern_italic'],
  ['modern_italic', 'modern_italic'],
  ['miring+modern', 'italic_modern'],
  ['italic_modern', 'italic_modern'],
  ['modern', 'clean_sans'],
  ['clean_sans', 'clean_sans'],
  ['caps mewah', 'spaced_caps'],
  ['spaced_caps', 'spaced_caps'],
  ['miring', 'italic_grace'],
  ['italic_grace', 'italic_grace'],
  ['kaca', 'glass_card'],
  ['glass_card', 'glass_card'],
  ['kapsul', 'soft_pill'],
  ['soft_pill', 'soft_pill'],
  ['gelap', 'dark_pill'],
  ['dark_pill', 'dark_pill'],
  ['label', 'label_lines'],
  ['label_lines', 'label_lines'],
]);

function normalizeLookupKey(raw) {
  return String(raw || '')
    .trim()
    .replace(/^[\[\("'`*]+|[\]\)"'`*]+$/g, '')
    .replace(/\s*\([^)]*\)\s*/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

export function maskApiKey(key) {
  const s = String(key || '').trim();
  if (!s) return '';
  if (s.length <= 10) return '••••••••';
  return `${s.slice(0, 8)}••••••${s.slice(-4)}`;
}

/**
 * Bangun prompt teks penuh yang 100% mengikuti docs/prompt-gemini-hook-bingkai.md
 * (seluruh Contoh Rasa Bahasa, aturan anti-slop v3, dan Aturan Caption lengkap),
 * namun disesuaikan agar bekerja hanya dari Nama Produk, Kategori, dan Nomor Video (tanpa gambar).
 */
export function buildFrameTextOnlyPrompt({
  docsDir = '',
  productName = '',
  category = '',
  videoNo = '',
  extraNotes = '',
  allowedCategories = DEFAULT_LINK_IN_BIO_CATEGORIES,
}) {
  const cleanName = String(productName || '').trim();
  const catList = Array.isArray(allowedCategories) && allowedCategories.length
    ? allowedCategories
    : DEFAULT_LINK_IN_BIO_CATEGORIES;
  const matchedCat = normalizeBioCategory(category, catList);
  const cleanCat = matchedCat || String(category || '').trim() || '(pilih 1 paling cocok dari daftar kategori resmi web Bio)';
  const cleanNo = String(videoNo || '').trim() || '[NO]';
  const cleanExtra = String(extraNotes || '').trim();
  const nameWithNotes = cleanExtra ? `${cleanName} (${cleanExtra})` : cleanName;
  const catListText = catList.join(', ');

  if (docsDir) {
    const promptFilePath = path.join(docsDir, 'prompt-gemini-hook-bingkai.md');
    if (fs.existsSync(promptFilePath)) {
      const md = fs.readFileSync(promptFilePath, 'utf8');
      const m = md.match(/````text\r?\n([\s\S]*?)\r?\n````/);
      let fullPrompt = m ? m[1].trim() : '';
      if (fullPrompt) {
        // Sesuaikan bagian input visual menjadi input teks (Nama Produk + Kategori) sambil mempertahankan 100% aturan & contoh rasa bahasa
        fullPrompt = fullPrompt
          .replace(
            /TUGAS:\r?\n[^\r\n]+/,
            'TUGAS:\nBerdasarkan Nama produk dan Kategori yang saya berikan di bagian bawah (tanpa lampiran gambar/video), tulis 5 pilihan HOOK 2 BARIS untuk ruang latar atas video bingkai 9:16, 1 HOOK TAHAP 2 untuk paruh kedua video, rekomendasi tampilan studio, lalu 2 CAPTION siap posting: Caption Instagram/TikTok lengkap dan Caption Shopee Video (maksimal 150 huruf).'
          )
          .replace(
            /LANGKAH ANALISIS \(JANGAN DILEWATI\):[\s\S]*?(?=\r?\nTUJUAN HOOK:)/,
            'LANGKAH ANALISIS (JANGAN DILEWATI):\n1. Fokus pada Nama produk dan Kategori yang diberikan (jenis barang, potongan/kegunaan umum yang wajar dari nama produknya, dan momen pakai yang relevan untuk penonton).\n2. Jangan mengarang klaim harga, diskon, jumlah terjual, BPOM, atau detail spesifik yang tidak tertulis. Tetap hasilkan 5 hook dan caption lengkap tanpa menolak.\n'
          )
          .replace(/^Nama \/ detail produk:.*$/m, `Nama / detail produk: ${nameWithNotes}`)
          .replace(/^Kategori:.*$/m, `Kategori: ${cleanCat}`)
          .replace(/^Daftar kategori resmi web Bio:.*$/m, `Daftar kategori resmi web Bio: ${catListText}`)
          .replace(/^Nomor Bio \(opsional, mis\. 001\):.*$/m, `Nomor Bio (opsional, mis. 001): ${cleanNo}`);
        return fullPrompt;
      }
    }
  }

  return [
    'Kamu adalah copywriter konten pendek TikTok dan Instagram dengan gaya teman dekat: hangat, wajar, santai, bebas bahasa brosur kaku, dan bebas pola kalimat AI.',
    '',
    'DATA PRODUK:',
    `Nama produk: ${nameWithNotes}`,
    `Kategori: ${cleanCat}`,
    `Daftar kategori resmi web Bio: ${catListText}`,
    `Nomor keranjang / bio: ${cleanNo}`,
  ].join('\n');
}

/**
 * Baca template prompt v3 dari docs/prompt-gemini-hook-bingkai.md dan isi detail produk.
 */
export function buildFramePromptText({ docsDir, productName = '', category = '', spillId = '', extraNotes = '' }) {
  const promptFilePath = path.join(docsDir, 'prompt-gemini-hook-bingkai.md');
  let promptText = '';
  if (fs.existsSync(promptFilePath)) {
    const md = fs.readFileSync(promptFilePath, 'utf8');
    const m = md.match(/````text\r?\n([\s\S]*?)\r?\n````/);
    promptText = m ? m[1].trim() : md.trim();
  }
  if (!promptText) {
    throw new Error('File docs/prompt-gemini-hook-bingkai.md tidak ditemukan.');
  }

  const cleanName = String(productName || '').trim();
  const cleanCat = String(category || '').trim();
  const cleanNo = String(spillId || '').trim();
  const cleanExtra = String(extraNotes || '').trim();

  const nameWithNotes = cleanExtra
    ? (cleanName ? `${cleanName} (${cleanExtra})` : cleanExtra)
    : cleanName;

  return promptText
    .replace(/^Nama \/ detail produk:.*$/m, `Nama / detail produk: ${nameWithNotes}`)
    .replace(/^Kategori:.*$/m, `Kategori: ${cleanCat}`)
    .replace(/^Nomor Bio \(opsional, mis\. 001\):.*$/m, `Nomor Bio (opsional, mis. 001): ${cleanNo}`);
}

/**
 * Ekstrak kolase 4 frame (grid 2x2) dari video lokal menggunakan FFmpeg.
 */
export async function extractCollageDataUrl({ inputPath, durationSec = 10, format = 'jpeg', width = 380 }) {
  if (!inputPath || !fs.existsSync(inputPath)) return '';
  const ext = format === 'png' ? 'png' : 'jpg';
  const mime = format === 'png' ? 'image/png' : 'image/jpeg';
  const fpsSample = Math.max(0.15, 4 / Math.max(1.5, Number(durationSec) || 10));
  const tmpFile = path.join(
    os.tmpdir(),
    `frame_ai_collage_${Date.now()}_${Math.random().toString(36).slice(2, 6)}.${ext}`
  );

  try {
    const args = [
      '-y',
      '-i', inputPath,
      '-vf', `fps=${fpsSample.toFixed(4)},scale=${width}:-2,tile=2x2:padding=6:margin=6:color=black`,
      '-frames:v', '1',
    ];
    if (format !== 'png') {
      args.push('-q:v', '4');
    }
    args.push(tmpFile);

    await new Promise((resolve, reject) => {
      const ff = spawn('ffmpeg', args, { windowsHide: true });
      let errBuf = '';
      ff.stderr.on('data', d => { errBuf += d.toString(); });
      ff.on('error', reject);
      ff.on('close', code => {
        if (code === 0 && fs.existsSync(tmpFile)) resolve();
        else reject(new Error(errBuf.trim().split('\n').slice(-3).join(' | ') || `ffmpeg exited ${code}`));
      });
    });

    const buf = fs.readFileSync(tmpFile);
    return `data:${mime};base64,${buf.toString('base64')}`;
  } finally {
    if (fs.existsSync(tmpFile)) {
      try { fs.unlinkSync(tmpFile); } catch (_) { }
    }
  }
}

function cleanNoEmDash(text) {
  return String(text || '')
    .replace(/\s*[—–]\s*/g, ', ')
    .replace(/\s*--\s*/g, ', ')
    .trim();
}

function extractCodeBlockOrPlain(sectionBody) {
  const body = String(sectionBody || '').trim();
  if (!body) return { angle: '', content: '' };
  const codeMatch = body.match(/```(?:text|txt|markdown)?\r?\n([\s\S]*?)```/i);
  if (codeMatch) {
    const before = body.slice(0, codeMatch.index).trim();
    const firstAngleLine = before.split(/\r?\n/).map(s => s.trim()).filter(Boolean)[0] || '';
    return {
      angle: firstAngleLine,
      content: codeMatch[1].trim(),
    };
  }
  const lines = body.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  if (lines.length >= 3 && /^sudut\b/i.test(lines[0])) {
    return {
      angle: lines[0],
      content: lines.slice(1).join('\n').trim(),
    };
  }
  return {
    angle: '',
    content: lines.join('\n').trim(),
  };
}

/**
 * Parsing hasil teks terstruktur (=== PENGAMATAN ===, === HOOK 1..5 ===, === TAMPILAN STUDIO ===, === CAPTION ===).
 */
export function parseFrameAiResponse(rawText) {
  const cleanedRaw = String(rawText || '')
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .replace(/\r\n/g, '\n')
    .trim();

  const sections = new Map();
  const headerRegex = /^={2,}\s*([A-Z0-9 _-]+?)\s*={2,}\s*$/gm;
  const matches = [];
  let m;
  while ((m = headerRegex.exec(cleanedRaw)) !== null) {
    matches.push({
      name: m[1].trim().toUpperCase().replace(/\s+/g, ' '),
      start: m.index,
      bodyStart: m.index + m[0].length,
    });
  }

  for (let i = 0; i < matches.length; i++) {
    const cur = matches[i];
    const nextStart = i + 1 < matches.length ? matches[i + 1].start : cleanedRaw.length;
    sections.set(cur.name, cleanedRaw.slice(cur.bodyStart, nextStart).trim());
  }

  const observation = cleanNoEmDash(sections.get('PENGAMATAN') || '');

  const hooks = [];
  for (let idx = 1; idx <= 5; idx++) {
    const rawSec = sections.get(`HOOK ${idx}`);
    if (!rawSec) continue;
    const { angle, content } = extractCodeBlockOrPlain(rawSec);
    const cleanedHook = content
      .split('\n')
      .map(l => cleanNoEmDash(l))
      .filter(Boolean)
      .slice(0, 3)
      .join('\n');
    if (cleanedHook) {
      hooks.push({
        index: idx,
        angle: angle || `Opsi Hook ${idx}`,
        text: cleanedHook,
      });
    }
  }

  // Parse HOOK TAHAP 2 (opsional, untuk paruh kedua video)
  const hook2Raw = sections.get('HOOK TAHAP 2') || sections.get('HOOK 2 TAHAP') || sections.get('HOOK LANJUTAN') || '';
  const hook2Extracted = extractCodeBlockOrPlain(hook2Raw).content;
  const hookText2 = hook2Extracted
    .split('\n')
    .map(l => cleanNoEmDash(l))
    .filter(Boolean)
    .slice(0, 2)
    .join('\n');

  // Parse TAMPILAN STUDIO
  const studioRaw = sections.get('TAMPILAN STUDIO') || '';
  const bgMatch = studioRaw.match(/^Background\s*:\s*(.+)$/im);
  const bgReasonMatch = studioRaw.match(/^Alasan background\s*:\s*(.+)$/im);
  const styleMatch = studioRaw.match(/^Gaya tulisan\s*:\s*(.+)$/im);

  const backgroundLabel = bgMatch ? bgMatch[1].trim().replace(/^\[|\]$/g, '') : '';
  const backgroundReason = bgReasonMatch ? cleanNoEmDash(bgReasonMatch[1].trim()) : '';
  const hookFontLabel = styleMatch ? styleMatch[1].trim().replace(/^\[|\]$/g, '') : '';

  const bgPreset = BG_NAME_TO_PRESET.get(normalizeLookupKey(backgroundLabel)) || '';
  const hookFont = STYLE_NAME_TO_ID.get(normalizeLookupKey(hookFontLabel)) || '';

  // Parse CAPTION (Instagram / TikTok)
  const captionRaw = sections.get('CAPTION') || sections.get('CAPTION INSTAGRAM') || '';
  const captionExtracted = extractCodeBlockOrPlain(captionRaw).content;
  const caption = captionExtracted
    .split('\n')
    .map(line => line.replace(/\s*[—–]\s*/g, ', ').replace(/\s*--\s*/g, ', ').trimEnd())
    .join('\n')
    .trim();

  // Parse CAPTION SHOPEE (Shopee Video, maks. 150 huruf)
  const shopeeRaw =
    sections.get('CAPTION SHOPEE') ||
    sections.get('CAPTION SHOPEE VIDEO') ||
    sections.get('SHOPEE CAPTION') ||
    '';
  const shopeeExtracted = extractCodeBlockOrPlain(shopeeRaw).content;
  const shopeeCaption = shopeeExtracted
    .split('\n')
    .map(line => line.replace(/\s*[—–]\s*/g, ', ').replace(/\s*--\s*/g, ', ').trim())
    .filter(Boolean)
    .join('\n')
    .trim();

  const catLineMatch = caption.match(/^Kategori\s*:\s*(.+)$/im);
  const detectedCategory = catLineMatch ? catLineMatch[1].trim() : '';

  const unclear =
    hooks.length === 0 &&
    /produk tidak jelas/i.test(cleanedRaw);

  return {
    observation,
    hooks,
    hookText2,
    studio: {
      backgroundLabel,
      bgPreset,
      backgroundReason,
      hookFontLabel,
      hookFont,
    },
    caption,
    shopeeCaption,
    detectedCategory,
    unclear,
  };
}

export function normalizeBioCategory(rawCat, allowedCategories = DEFAULT_LINK_IN_BIO_CATEGORIES) {
  const clean = String(rawCat || '').trim();
  if (!clean) return '';
  const list = Array.isArray(allowedCategories) && allowedCategories.length
    ? allowedCategories
    : DEFAULT_LINK_IN_BIO_CATEGORIES;
  const lower = clean.toLowerCase();
  const exact = list.find(c => c.toLowerCase() === lower);
  if (exact) return exact;
  // Cocokkan variasi umum (mis. "Tunik" -> "Tunic", "Mukena" -> "Mukenah", "Sepatu" -> "Flatshoes")
  const aliasMap = {
    tunik: 'Tunic',
    mukena: 'Mukenah',
    'flat shoes': 'Flatshoes',
    sepatu: 'Flatshoes',
    bag: 'Tas',
    'sling bag': 'Tas',
    wallet: 'Dompet',
    perfume: 'Parfum',
    fragrance: 'Parfum',
    oneset: 'One Set',
    'one-set': 'One Set',
    setelan: 'One Set',
    kemeja: 'Atasan',
    shirt: 'Atasan',
    cardigan: 'Outer',
    vest: 'Outer',
    pashmina: 'Hijab',
    jilbab: 'Hijab',
    kerudung: 'Hijab',
    skirt: 'Rok',
    accessories: 'Aksesoris',
    aksesoris: 'Aksesoris',
  };
  const aliased = aliasMap[lower];
  if (aliased) {
    const foundAlias = list.find(c => c.toLowerCase() === aliased.toLowerCase());
    if (foundAlias) return foundAlias;
  }
  const partial = list.find(c => lower.includes(c.toLowerCase()) || c.toLowerCase().includes(lower));
  return partial || '';
}

export function inferBioCategoryFromProduct(productName = '', allowedCategories = DEFAULT_LINK_IN_BIO_CATEGORIES) {
  const low = String(productName || '').toLowerCase();
  if (!low) return '';
  const rules = [
    [/\b(abaya|gamis)\b/, 'Abaya'],
    [/\b(hijab|pashmina|shawl|jilbab|khimar|bergo|kerudung)\b/, 'Hijab'],
    [/\b(mukenah?)\b/, 'Mukenah'],
    [/\b(one\s*set|oneset|setelan)\b/, 'One Set'],
    [/\b(blouse|blus)\b/, 'Blouse'],
    [/\b(tunik|tunic)\b/, 'Tunic'],
    [/\b(outer|cardigan|cardi|blazer|vest|jaket|sweater|knit)\b/, 'Outer'],
    [/\b(rok|skirt)\b/, 'Rok'],
    [/\b(flatshoes|flat\s*shoes|ballerina|sandal|sepatu|heels|loafers)\b/, 'Flatshoes'],
    [/\b(dompet|wallet|card\s*holder)\b/, 'Dompet'],
    [/\b(tas|bag|sling|tote|pouch|ransel)\b/, 'Tas'],
    [/\b(parfum|edp|edt|perfume|mist)\b/, 'Parfum'],
    [/\b(gantungan|keychain|bros|kalung|gelang|cincin|anting|jepit|aksesoris|kacamata|jam\s*tangan|tumbler|tumblr|botol)\b/, 'Aksesoris'],
    [/\b(anak|kids|bayi)\b/, 'Fashion Anak'],
    [/\b(shirt|kemeja|kaos|tee|top|atasan)\b/, 'Atasan'],
  ];
  for (const [re, target] of rules) {
    if (re.test(low)) {
      const matched = normalizeBioCategory(target, allowedCategories);
      if (matched) return matched;
    }
  }
  return '';
}

export function applyBioCategoryToCaption(caption, resolvedCategory) {
  const cleanCaption = String(caption || '').trim();
  const cleanCat = String(resolvedCategory || '').trim();
  if (!cleanCaption || !cleanCat) return cleanCaption;
  if (/^Kategori\s*:/im.test(cleanCaption)) {
    return cleanCaption.replace(/^Kategori\s*:.*$/im, `Kategori: ${cleanCat}`);
  }
  return cleanCaption;
}

const GENERIC_PRODUCT_TYPE_WORDS = new Set([
  'abaya', 'gamis', 'blouse', 'blus', 'hijab', 'pashmina', 'shawl', 'jilbab', 'kerudung',
  'mukenah', 'mukena', 'oneset', 'setelan', 'tunik', 'tunic', 'outer', 'cardigan', 'blazer',
  'sweater', 'knit', 'rajut', 'rok', 'skirt', 'atasan', 'kemeja', 'shirt', 'top', 'dress',
  'celana', 'kulot', 'jeans', 'pants', 'flatshoes', 'shoes', 'sandal', 'sepatu', 'ballerina',
  'tas', 'bag', 'sling', 'slingbag', 'tote', 'totebag', 'dompet', 'wallet', 'puffer',
  'parfum', 'perfume', 'aksesoris', 'gantungan', 'kunci', 'keychain', 'tumbler', 'tumblr',
  'botol', 'minum', 'wanita', 'muslim', 'muslimah', 'anak', 'fashion', 'outfit', 'ootd',
  'korean', 'style', 'basic', 'striped', 'stripe', 'polka', 'serut', 'lipat', 'printed',
  'embroidery', 'bordir', 'katun', 'satin', 'viscose', 'crinkle', 'inner', 'aesthetic',
]);

const GENERAL_HASHTAG_POOLS = [
  { re: /abaya|mukenah|fashion muslim|hijab|tunic/i, tags: ['#fashionmuslim', '#hijabfashion', '#outfitmuslimah', '#inspooutfit', '#ootd', '#fashionwanita', '#hijabstyle'] },
  { re: /blouse|atasan|rok|outer|one set|fashion wanita/i, tags: ['#fashionwanita', '#outfitwanita', '#inspooutfit', '#fashioninspo', '#ootd', '#ootdindonesia', '#styleharian'] },
  { re: /tas|dompet/i, tags: ['#taswanita', '#fashionwanita', '#racunshopee', '#fashionfinds', '#ootd', '#inspooutfit', '#aksesorisfashion'] },
  { re: /flatshoes|sepatu/i, tags: ['#sepatuwanita', '#flatshoes', '#fashionwanita', '#inspooutfit', '#ootd', '#racunshopee', '#ootdindonesia'] },
  { re: /parfum/i, tags: ['#parfumwanita', '#rekomendasiparfum', '#beautyfinds', '#racunshopee', '#dailyessentials', '#wangi'] },
  { re: /aksesoris/i, tags: ['#aksesorislucu', '#racunshopee', '#dailyfinds', '#barangunik', '#rekomendasiproduk', '#inspoharian'] },
  { re: /anak/i, tags: ['#fashionanak', '#outfitanak', '#bajuanak', '#racunshopee', '#ootdanak'] },
];

/**
 * Pastikan baris hashtag di caption hanya memakai 5 hashtag general (tidak menautkan nama produk/merek spesifik).
 */
export function sanitizeCaptionGeneralHashtags(caption, productName = '', category = '') {
  const cleanCaption = String(caption || '').trim();
  if (!cleanCaption) return cleanCaption;

  // Ekstrak kata spesifik nama/merek produk (bukan kata benda kategori umum)
  const nameTokens = String(productName || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .map(w => w.trim())
    .filter(w => w.length >= 4 && !GENERIC_PRODUCT_TYPE_WORDS.has(w));
  const compactProductName = String(productName || '').toLowerCase().replace(/[^a-z0-9]/g, '');

  const lines = cleanCaption.split('\n');
  let hashLineIdx = -1;
  for (let i = lines.length - 1; i >= 0; i--) {
    if (/#[a-z0-9_]+/i.test(lines[i])) {
      hashLineIdx = i;
      break;
    }
  }
  if (hashLineIdx < 0) return cleanCaption;

  const rawTags = lines[hashLineIdx].match(/#[a-z0-9_]+/gi) || [];
  const kept = [];
  const seen = new Set();

  for (const tag of rawTags) {
    const body = tag.slice(1).toLowerCase();
    const containsBrandToken = nameTokens.some(tok => body.includes(tok));
    const matchesFullProduct = compactProductName.length >= 5 && body.includes(compactProductName);
    if (containsBrandToken || matchesFullProduct) continue;
    if (!seen.has(body)) {
      seen.add(body);
      kept.push(`#${body}`);
    }
    if (kept.length >= 5) break;
  }

  // Lengkapi hingga tepat 5 hashtag general sesuai kategori jika ada yang tersaring
  const poolMatch = GENERAL_HASHTAG_POOLS.find(p => p.re.test(`${category} ${productName}`));
  const fallbackPool = poolMatch
    ? poolMatch.tags
    : ['#fashionwanita', '#inspooutfit', '#racunshopee', '#fashioninspo', '#ootd'];

  for (const ft of fallbackPool) {
    if (kept.length >= 5) break;
    const body = ft.slice(1).toLowerCase();
    if (!seen.has(body)) {
      seen.add(body);
      kept.push(ft);
    }
  }

  lines[hashLineIdx] = kept.slice(0, 5).join(' ');
  return lines.join('\n').trim();
}

export function applyVideoNoToCaption(caption, videoNo) {
  const cleanCaption = String(caption || '').trim();
  const cleanNo = String(videoNo || '').trim();
  if (!cleanCaption || !cleanNo) return cleanCaption;
  return cleanCaption
    .replace(/\[(NO|NOMOR)\]/gi, cleanNo)
    .replace(new RegExp(`\\[${cleanNo.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\]`, 'g'), cleanNo);
}

const SHOPEE_SHORT_HASHTAG_POOLS = [
  { re: /abaya|mukenah|fashion muslim|hijab|tunic/i, tags: ['#hijab', '#fashionmuslim', '#ootd'] },
  { re: /blouse|atasan|rok|outer|one set|fashion wanita/i, tags: ['#ootd', '#fashionwanita', '#inspooutfit'] },
  { re: /tas|dompet/i, tags: ['#taswanita', '#racunshopee', '#ootd'] },
  { re: /flatshoes|sepatu/i, tags: ['#flatshoes', '#sepatuwanita', '#ootd'] },
  { re: /parfum/i, tags: ['#parfumwanita', '#racunshopee', '#wangi'] },
  { re: /aksesoris/i, tags: ['#aksesoris', '#racunshopee', '#dailyfinds'] },
  { re: /anak/i, tags: ['#fashionanak', '#bajuanak', '#ootd'] },
];

function trimTextAtWordBoundary(text, maxLen) {
  const s = String(text || '').replace(/\s+/g, ' ').trim();
  if (s.length <= maxLen) return s;
  if (maxLen <= 1) return s.slice(0, Math.max(0, maxLen));
  const sliced = s.slice(0, maxLen).trim();
  const lastSpace = sliced.lastIndexOf(' ');
  const cut = lastSpace >= Math.floor(maxLen * 0.55) ? sliced.slice(0, lastSpace) : sliced;
  return cut.replace(/[,;:\-–—]+$/g, '').trim();
}

/**
 * Pastikan Caption Shopee Video bersih, tanpa boiler-plate link bio, memakai 2-3 hashtag general singkat,
 * dan WAJIB maksimal 150 karakter total (UTF-16 length).
 */
export function enforceShopeeCaptionLimit(rawShopeeCaption, {
  fallbackCaption = '',
  productName = '',
  category = '',
  maxLen = 150,
} = {}) {
  const nameTokens = String(productName || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .map(w => w.trim())
    .filter(w => w.length >= 4 && !GENERIC_PRODUCT_TYPE_WORDS.has(w));
  const compactProductName = String(productName || '').toLowerCase().replace(/[^a-z0-9]/g, '');

  const poolMatch = SHOPEE_SHORT_HASHTAG_POOLS.find(p => p.re.test(`${category} ${productName}`));
  const defaultTags = poolMatch ? poolMatch.tags : ['#fashionwanita', '#racunshopee', '#ootd'];

  let source = String(rawShopeeCaption || '').trim();
  if (!source && fallbackCaption) {
    // Fallback cerdas dari kalimat utama caption IG/TikTok jika model lupa menulis blok CAPTION SHOPEE
    const igLines = String(fallbackCaption)
      .split(/\r?\n/)
      .map(l => l.trim())
      .filter(l => l && !/^(Kategori\s*:|\(Sumber\s*:|Follow\s+untuk|#)/i.test(l));
    source = (igLines[1] || igLines[0] || '')
      .replace(/Link\s+(?:ada\s+)?di\s+bio(?:[^.!?\n]|No\.)*[.!?]?\s*🛒?/gi, '')
      .trim();
  }
  if (!source && productName) {
    source = `${String(productName).trim()}, nyaman dipakai harian dan gampang dipadukan. Cek keranjang ya 🛒`;
  }

  // Bersihkan em dash & baris boiler-plate khusus IG
  const cleanLines = source
    .split(/\r?\n/)
    .map(l => l.replace(/\s*[—–]\s*/g, ', ').replace(/\s*--\s*/g, ', ').trim())
    .filter(l => l && !/^(Kategori\s*:|\(Sumber\s*:|Follow\s+untuk)/i.test(l));

  const joined = cleanLines.join(' ');
  const foundTags = joined.match(/#[a-z0-9_]+/gi) || [];
  let body = joined
    .replace(/#[a-z0-9_]+/gi, ' ')
    .replace(/Link\s+(?:ada\s+)?di\s+bio(?:[^.!?\n]|No\.)*[.!?]?\s*🛒?/gi, '')
    .replace(/\bNo\.\s*(?:\[\s*NO\s*\]|\d{1,4})\b/gi, '')
    .replace(/\.{2,}/g, '.')
    .replace(/\s+/g, ' ')
    .replace(/\s+([.,!?])/g, '$1')
    .trim();

  // Saring hashtag agar general (tanpa nama produk/merek), maksimal 3 tag singkat
  const tags = [];
  const seen = new Set();
  for (const t of foundTags) {
    const low = t.slice(1).toLowerCase();
    const hasBrand = nameTokens.some(tok => low.includes(tok));
    const hasFull = compactProductName.length >= 5 && low.includes(compactProductName);
    if (hasBrand || hasFull || low.length > 18) continue;
    if (!seen.has(low)) {
      seen.add(low);
      tags.push(`#${low}`);
    }
    if (tags.length >= 3) break;
  }
  for (const dt of defaultTags) {
    if (tags.length >= 3) break;
    const low = dt.slice(1).toLowerCase();
    if (!seen.has(low)) {
      seen.add(low);
      tags.push(dt);
    }
  }

  // Coba gabungkan body + 3 tag, lalu 2 tag, lalu potong body di batas kata hingga PASTI <= maxLen
  const tryCompose = (b, tagList) => {
    const tStr = tagList.join(' ').trim();
    if (!b) return tStr.slice(0, maxLen);
    if (!tStr) return b;
    return `${b}\n${tStr}`;
  };

  let chosenTags = tags.slice(0, 3);
  let out = tryCompose(body, chosenTags);
  if (out.length <= maxLen) return out;

  // Coba 2 hashtag dulu sebelum memotong kalimat
  chosenTags = tags.slice(0, 2);
  out = tryCompose(body, chosenTags);
  if (out.length <= maxLen) return out;

  // Potong body secara rapi di batas kata agar muat bersama 2 hashtag
  const tagLine = chosenTags.join(' ');
  const budgetForBody = Math.max(20, maxLen - (tagLine ? tagLine.length + 1 : 0));
  const trimmedBody = trimTextAtWordBoundary(body, budgetForBody);
  out = tryCompose(trimmedBody, chosenTags);
  if (out.length <= maxLen) return out;

  return trimTextAtWordBoundary(out, maxLen);
}

function extractAssistantText(payload) {
  const msg = payload?.choices?.[0]?.message;
  if (!msg) return '';
  if (typeof msg.content === 'string') return msg.content;
  if (Array.isArray(msg.content)) {
    return msg.content
      .map(part => (typeof part === 'string' ? part : part?.text || ''))
      .filter(Boolean)
      .join('\n');
  }
  return '';
}

function parseSseChatCompletion(sseText) {
  let content = '';
  let resolvedModel = '';
  let usage = null;
  const lines = String(sseText || '').split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line.startsWith('data:')) continue;
    const payloadStr = line.slice(5).trim();
    if (!payloadStr || payloadStr === '[DONE]') continue;
    try {
      const chunk = JSON.parse(payloadStr);
      if (chunk?.model && !resolvedModel) resolvedModel = chunk.model;
      if (chunk?.usage) usage = chunk.usage;
      const delta = chunk?.choices?.[0]?.delta;
      if (typeof delta?.content === 'string') {
        content += delta.content;
      } else if (Array.isArray(delta?.content)) {
        for (const part of delta.content) {
          if (typeof part === 'string') content += part;
          else if (part?.text) content += part.text;
        }
      }
    } catch (_) { }
  }
  return { content, model: resolvedModel, usage };
}

function formatProviderError(status, errBodyText, model) {
  let msg = '';
  try {
    const parsed = JSON.parse(errBodyText);
    msg = parsed?.error?.message || parsed?.message || '';
  } catch (_) {
    msg = String(errBodyText || '').slice(0, 220);
  }

  if (status === 401) {
    return 'API Key OpenRouter tidak valid atau belum aktif. Cek ulang API Key di Pengaturan OpenRouter.';
  }
  if (status === 402) {
    return `Saldo/kredit OpenRouter tidak mencukupi untuk model "${model}". Pastikan memakai model ":free".`;
  }
  if (status === 404) {
    return `Model "${model}" tidak ditemukan di OpenRouter (${msg || '404'}). Cek ejaan Model ID di Pengaturan OpenRouter.`;
  }
  if (status === 429) {
    return `Limit gratis OpenRouter sementara tercapai (429 Rate Limit). Tunggu sebentar lalu coba lagi.${msg ? ` Detail: ${msg}` : ''}`;
  }
  if (status === 503) {
    return `Server OpenRouter untuk "${model}" sedang sibuk (503). Tunggu beberapa detik lalu klik Generate Ulang.`;
  }
  return `OpenRouter mengembalikan error ${status}: ${msg || 'Permintaan gagal.'}`;
}

/**
 * Panggil OpenRouter Chat Completions API untuk Video Bingkai.
 * Mendukung auto-fallback antar model :free saat 429/404/kosong serta pengaturan reasoning otomatis.
 */
export async function generateFrameAiCopy({
  apiKey,
  baseUrl = DEFAULT_AI_BASE_URL,
  model = DEFAULT_AI_MODEL,
  promptText,
  imageDataUrl = '',
  onLog = () => { },
}) {
  const cleanKey = String(apiKey || '').trim();
  if (!cleanKey) {
    throw new Error('API Key OpenRouter belum diisi. Buka Pengaturan OpenRouter lalu tempel API Key Anda.');
  }
  const cleanBase = String(baseUrl || DEFAULT_AI_BASE_URL).trim().replace(/\/+$/, '');
  const primaryModel = String(model || DEFAULT_AI_MODEL).trim() || DEFAULT_AI_MODEL;
  const endpoint = `${cleanBase}/chat/completions`;

  const isFreeModel = primaryModel.endsWith(':free') || primaryModel === 'openrouter/free';
  const modelQueue = isFreeModel
    ? [primaryModel, ...OPENROUTER_FREE_FALLBACK_MODELS.filter(m => m !== primaryModel)]
    : [primaryModel];

  const callApi = async (targetModel, reasoningMode) => {
    const userContent = imageDataUrl
      ? [
        { type: 'text', text: promptText },
        { type: 'image_url', image_url: { url: imageDataUrl } },
      ]
      : promptText;

    const payload = {
      model: targetModel,
      temperature: 0.7,
      max_tokens: reasoningMode === 'low' ? 3500 : 2400,
      messages: [
        { role: 'user', content: userContent },
      ],
    };
    if (reasoningMode === 'off') {
      payload.reasoning = { enabled: false };
    } else if (reasoningMode === 'low') {
      payload.reasoning = { effort: 'low' };
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 60000);
    try {
      const resp = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${cleanKey}`,
          'Content-Type': 'application/json',
          'HTTP-Referer': 'http://localhost:3100',
          'X-Title': 'TikTok Affiliate Remotion Studio',
        },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });

      const text = await resp.text();
      if (!resp.ok) {
        const err = new Error(formatProviderError(resp.status, text, targetModel));
        err.status = resp.status;
        err.rawBody = text;
        throw err;
      }

      const contentType = String(resp.headers.get('content-type') || '').toLowerCase();
      if (contentType.includes('text/event-stream') || /^data:/m.test(text)) {
        const sse = parseSseChatCompletion(text);
        return {
          rawText: sse.content,
          model: sse.model || targetModel,
          usage: sse.usage,
        };
      }

      const json = JSON.parse(text);
      return {
        rawText: extractAssistantText(json),
        model: json.model || targetModel,
        usage: json.usage || null,
      };
    } catch (err) {
      if (err?.name === 'AbortError') {
        const te = new Error(`Permintaan ke OpenRouter (${targetModel}) melebihi batas waktu (60 detik). Coba lagi.`);
        te.status = 504;
        throw te;
      }
      throw err;
    } finally {
      clearTimeout(timeout);
    }
  };

  let lastError = null;
  for (let mIdx = 0; mIdx < modelQueue.length; mIdx++) {
    const targetModel = modelQueue[mIdx];
    let reasoningMode = /meta\/muse-ember/i.test(targetModel) ? 'low' : 'off';
    onLog(`[AI HOOK] Memanggil OpenRouter: ${targetModel}...`);

    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const result = await callApi(targetModel, reasoningMode);
        const rawText = String(result?.rawText || '').trim();
        if (!rawText) {
          throw Object.assign(new Error(`Model "${targetModel}" mengembalikan respons kosong.`), { status: 502 });
        }
        const parsed = parseFrameAiResponse(rawText);
        if (!parsed.hooks.length && !parsed.caption && mIdx + 1 < modelQueue.length) {
          throw Object.assign(new Error(`Format respons "${targetModel}" tidak lengkap.`), { status: 502 });
        }
        onLog(`[AI HOOK] Selesai! ${parsed.hooks.length} opsi hook & caption berhasil dibuat (${result.model || targetModel}).`);
        return {
          model: result.model || targetModel,
          usedVision: Boolean(imageDataUrl),
          usage: result.usage || null,
          rawText,
          parsed,
        };
      } catch (err) {
        lastError = err;
        if (err?.status === 401 || err?.status === 402) throw err;
        const rawLower = String(err?.rawBody || err?.message || '').toLowerCase();
        if (reasoningMode === 'off' && (err?.status === 400 || err?.status === 422) && /reasoning/i.test(rawLower)) {
          reasoningMode = 'low';
          continue;
        }
        if (mIdx + 1 < modelQueue.length) {
          onLog(`[AI HOOK] ${targetModel} gagal (${err.message}), otomatis beralih ke ${modelQueue[mIdx + 1]}...`);
          break;
        }
        throw err;
      }
    }
  }

  throw lastError || new Error('Gagal generate hook & caption dari OpenRouter.');
}
