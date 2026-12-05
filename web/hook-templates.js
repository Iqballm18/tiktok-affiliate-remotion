/**
 * hook-templates.js
 * ---------------------------------------------------------------------------
 * SUMBER TUNGGAL untuk template tulisan Hook di menu "Video Bingkai" +
 * mesin warna otomatis (Auto) yang mengikuti background.
 *
 * Dipakai di dua tempat supaya preview web dan hasil render MP4 SELALU sama:
 *   1. web/app.js                 -> window.HookTemplates   (preview langsung)
 *   2. src/FrameAffiliateVideo.tsx -> import dari modul ini  (render Remotion)
 *
 * Tanpa dependensi, tanpa DOM. Semua fungsi murni, jadi aman dijalankan di
 * browser maupun di bundler Remotion.
 *
 * Cara menambah template baru: cukup tambah satu blok `add({...})` di bagian
 * "DAFTAR TEMPLATE" di bawah. Chip di web, font, dan render ikut otomatis.
 * ---------------------------------------------------------------------------
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module && module.exports) module.exports = api;
  if (root) root.HookTemplates = api;
})(
  typeof self !== 'undefined' ? self : typeof globalThis !== 'undefined' ? globalThis : this,
  function () {
    'use strict';

    /* ======================================================================
     * 1. UTILITAS WARNA
     * ==================================================================== */
    function clamp(n, a, b) {
      return Math.min(b, Math.max(a, n));
    }

    function hexToRgb(hex) {
      var h = String(hex || '').trim().replace('#', '');
      if (h.length === 3) h = h.split('').map(function (c) { return c + c; }).join('');
      if (!/^[0-9a-fA-F]{6}$/.test(h)) return null;
      return { r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16) };
    }

    function cssToRgb(color) {
      var s = String(color || '').trim();
      var m = s.match(/^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/i);
      if (m) return { r: +m[1], g: +m[2], b: +m[3] };
      return hexToRgb(s);
    }

    function toHex2(n) {
      var v = Math.round(clamp(n, 0, 255)).toString(16);
      return v.length === 1 ? '0' + v : v;
    }

    function rgbToHex(c) {
      return ('#' + toHex2(c.r) + toHex2(c.g) + toHex2(c.b)).toUpperCase();
    }

    function rgbToHsl(c) {
      var r = c.r / 255, g = c.g / 255, b = c.b / 255;
      var max = Math.max(r, g, b), min = Math.min(r, g, b);
      var l = (max + min) / 2, h = 0, s = 0;
      var d = max - min;
      if (d > 0) {
        s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
        if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
        else if (max === g) h = (b - r) / d + 2;
        else h = (r - g) / d + 4;
        h *= 60;
      }
      return { h: h, s: s, l: l };
    }

    function hslToRgb(h, s, l) {
      h = ((h % 360) + 360) % 360;
      var c = (1 - Math.abs(2 * l - 1)) * s;
      var x = c * (1 - Math.abs(((h / 60) % 2) - 1));
      var m = l - c / 2;
      var r = 0, g = 0, b = 0;
      if (h < 60) { r = c; g = x; }
      else if (h < 120) { r = x; g = c; }
      else if (h < 180) { g = c; b = x; }
      else if (h < 240) { g = x; b = c; }
      else if (h < 300) { r = x; b = c; }
      else { r = c; b = x; }
      return { r: (r + m) * 255, g: (g + m) * 255, b: (b + m) * 255 };
    }

    function hslHex(h, s, l) {
      return rgbToHex(hslToRgb(h, s, l));
    }

    function channelLin(v) {
      v = v / 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    }

    /** Luminans relatif WCAG (0 = hitam, 1 = putih). */
    function luminance(c) {
      return 0.2126 * channelLin(c.r) + 0.7152 * channelLin(c.g) + 0.0722 * channelLin(c.b);
    }

    /** Rasio kontras WCAG antara dua warna {r,g,b}. 1 = sama, 21 = hitam vs putih. */
    function contrast(a, b) {
      var la = luminance(a), lb = luminance(b);
      return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
    }

    function mixRgb(a, b, t) {
      return { r: a.r + (b.r - a.r) * t, g: a.g + (b.g - a.g) * t, b: a.b + (b.b - a.b) * t };
    }

    /** Jarak warna berbobot (aproksimasi persepsi), cukup untuk memilih aksen yang tidak "menyatu". */
    function colorDistance(a, b) {
      var rm = (a.r + b.r) / 2;
      var dr = a.r - b.r, dg = a.g - b.g, db = a.b - b.b;
      return Math.sqrt((2 + rm / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rm) / 256) * db * db);
    }

    function rgbaHex(hex, a) {
      var c = hexToRgb(hex) || { r: 0, g: 0, b: 0 };
      return 'rgba(' + c.r + ', ' + c.g + ', ' + c.b + ', ' + a + ')';
    }

    /** true bila warna teks tergolong gelap (lebih kontras terhadap putih daripada hitam). */
    function isDarkColor(color) {
      var c = cssToRgb(color);
      if (!c) return false;
      return luminance(c) < 0.179;
    }

    function isValidColor(color) {
      return Boolean(cssToRgb(color));
    }

    function px(n) {
      return Math.round(n * 100) / 100 + 'px';
    }

    /* ======================================================================
     * 2. ANALISIS BACKGROUND -> PALET OTOMATIS
     * ==================================================================== */

    /**
     * Warna rata-rata tiap preset background (diambil dari gradien CSS-nya).
     * `std` = seberapa "ramai" teksturnya (0-255, skala luma).
     */
    var PRESET_AVG = {
      satin_blush: { r: 243, g: 220, b: 217, std: 9 },
      satin_ivory: { r: 245, g: 237, b: 224, std: 9 },
      linen_cream: { r: 239, g: 231, b: 219, std: 5 },
      white_marble: { r: 243, g: 241, b: 238, std: 5 },
      rose_mist: { r: 245, g: 211, b: 221, std: 6 },
      sage_silk: { r: 219, g: 230, b: 221, std: 9 },
      mocha_velvet: { r: 50, g: 38, b: 31, std: 7 },
      midnight_silk: { r: 21, g: 22, b: 27, std: 5 },
    };

    var DIM_COLOR = { r: 18, g: 15, b: 14 };

    /** Analisis (rata-rata warna + keramaian) untuk preset, termasuk peredup bgDimOpacity. */
    function presetAnalysis(presetKey, dimOpacity) {
      var p = PRESET_AVG[presetKey] || PRESET_AVG.satin_blush;
      var d = clamp(Number(dimOpacity) || 0, 0, 0.65);
      var c = mixRgb(p, DIM_COLOR, d);
      return { r: c.r, g: c.g, b: c.b, std: p.std * (1 - d) };
    }

    /**
     * Ukur satu zona pada buffer piksel RGBA (misalnya hasil getImageData dari kanvas kecil
     * yang sudah digambar ala object-fit: cover pada kanvas 1080x1920 yang diskalakan).
     *
     * @param {ArrayLike<number>} data  array RGBA
     * @param {number} w lebar buffer
     * @param {number} h tinggi buffer
     * @param {{x0:number,y0:number,x1:number,y1:number}} zone zona dalam piksel desain (1080x1920)
     * @param {{dim?:number, mul?:number, stdMul?:number, designW?:number, designH?:number}} [opt]
     * @returns {{r:number,g:number,b:number,std:number}}
     */
    function measureZone(data, w, h, zone, opt) {
      opt = opt || {};
      var dW = opt.designW || 1080, dH = opt.designH || 1920;
      var kx = w / dW, ky = h / dH;
      var x0 = clamp(Math.floor(zone.x0 * kx), 0, w - 1);
      var x1 = clamp(Math.ceil(zone.x1 * kx), x0 + 1, w);
      var y0 = clamp(Math.floor(zone.y0 * ky), 0, h - 1);
      var y1 = clamp(Math.ceil(zone.y1 * ky), y0 + 1, h);
      var dim = clamp(Number(opt.dim) || 0, 0, 0.65);
      var mul = opt.mul == null ? 1 : opt.mul;
      var sr = 0, sg = 0, sb = 0, sl = 0, sl2 = 0, n = 0;
      for (var y = y0; y < y1; y++) {
        for (var x = x0; x < x1; x++) {
          var i = (y * w + x) * 4;
          var r = data[i] * mul, g = data[i + 1] * mul, b = data[i + 2] * mul;
          if (dim > 0) {
            r = r + (DIM_COLOR.r - r) * dim;
            g = g + (DIM_COLOR.g - g) * dim;
            b = b + (DIM_COLOR.b - b) * dim;
          }
          var l = 0.299 * r + 0.587 * g + 0.114 * b;
          sr += r; sg += g; sb += b; sl += l; sl2 += l * l; n++;
        }
      }
      if (!n) return { r: 40, g: 36, b: 34, std: 0 };
      var meanL = sl / n;
      var variance = Math.max(0, sl2 / n - meanL * meanL);
      return {
        r: sr / n, g: sg / n, b: sb / n,
        std: Math.sqrt(variance) * (opt.stdMul == null ? 1 : opt.stdMul),
      };
    }

    function normalizeSamples(analysis) {
      var list = [];
      if (analysis && analysis.samples && analysis.samples.length) list = analysis.samples;
      else if (analysis && typeof analysis.r === 'number') list = [analysis];
      list = list.filter(function (s) {
        return s && isFinite(s.r) && isFinite(s.g) && isFinite(s.b);
      });
      if (!list.length) list = [{ r: 243, g: 220, b: 217, std: 8 }];
      return list;
    }

    var PASTELS = ['#FFE27A', '#FFC2D6', '#BDE7FF', '#C8F0CF', '#E4D6FF', '#FFD3B0'];

    /**
     * Bangun palet otomatis dari analisis background.
     *
     * Aturan utama:
     *  - Kandidat teks = versi gelap & versi terang yang MEMBAWA NADA (hue) background,
     *    jadi tidak hitam/putih mati. Dipilih yang kontras WCAG terburuknya paling tinggi
     *    di seluruh sampel (cocok untuk background video yang terang-gelapnya berubah).
     *  - Background "ramai" atau kontras rendah -> `boost` naik, template memperkuat
     *    bayangan/halo supaya tetap terbaca.
     *  - `ink` / `ink2` = warna aksen dekoratif yang dijamin terbaca di atas background.
     *  - `fillLight` / `fillDeep` = warna isian untuk stabilo, label, sticky note, dsb.
     *
     * @param {object|null} analysis {r,g,b,std} atau {samples:[...]}
     */
    function buildPalette(analysis) {
      var samples = normalizeSamples(analysis);
      var sum = { r: 0, g: 0, b: 0 }, maxStd = 0;
      samples.forEach(function (s) {
        sum.r += s.r; sum.g += s.g; sum.b += s.b;
        maxStd = Math.max(maxStd, s.std || 0);
      });
      var avg = { r: sum.r / samples.length, g: sum.g / samples.length, b: sum.b / samples.length };
      var hsl = rgbToHsl(avg);
      var tinted = hsl.s > 0.08;
      var hue = tinted ? hsl.h : 18; // latar netral -> nada hangat

      var darkText = hslHex(hue, clamp(hsl.s * 0.55, 0.14, 0.32), 0.14);
      var lightText = hslHex(hue, clamp(hsl.s * 0.45, 0.1, 0.28), 0.97);

      function worst(rgb) {
        var m = Infinity;
        samples.forEach(function (s) { m = Math.min(m, contrast(rgb, s)); });
        return m;
      }
      var wd = worst(hexToRgb(darkText));
      var wl = worst(hexToRgb(lightText));
      var useDark = wd >= wl;
      var ratio = Math.max(wd, wl);
      var mode = useDark ? 'light' : 'dark'; // nada background

      var busy = clamp((maxStd - 26) / 44, 0, 1);
      var weak = clamp((4.5 - ratio) / 2.5, 0, 1);
      var boost = Math.max(busy, weak);

      // Warna aksen dekoratif (garis, tanda kutip, gradien) yang dijamin terbaca di atas latar
      var inkHue = tinted ? hue : mode === 'light' ? 345 : 38;
      function pickInk(h, s) {
        var l = mode === 'light' ? 0.36 : 0.76;
        var step = mode === 'light' ? -0.03 : 0.03;
        var out = hslHex(h, s, l);
        for (var i = 0; i < 14; i++) {
          out = hslHex(h, s, l);
          if (worst(hexToRgb(out)) >= 3.2) break;
          l = clamp(l + step, 0.05, 0.95);
        }
        return out;
      }
      var inkSat = mode === 'light' ? 0.58 : 0.85;
      var ink = pickInk(inkHue, inkSat);
      var ink2 = pickInk(inkHue + 38, inkSat);

      // Isian pastel: pilih yang paling "beda" dari latar supaya stabilo/label tidak menyatu
      var fillLight = PASTELS[0];
      var best = -1;
      PASTELS.forEach(function (hex, idx) {
        var score = colorDistance(avg, hexToRgb(hex)) + (idx === 0 ? 28 : 0);
        if (score > best) { best = score; fillLight = hex; }
      });
      var fillHue = rgbToHsl(hexToRgb(fillLight)).h;
      var fillDeep = hslHex(tinted ? hue : fillHue, 0.55, 0.3);
      if (colorDistance(avg, hexToRgb(fillDeep)) < 110) fillDeep = hslHex(tinted ? hue : fillHue, 0.6, 0.42);

      // Permukaan kapsul
      var plateLight = rgbToHex(mixRgb({ r: 255, g: 255, b: 255 }, avg, mode === 'light' ? 0.12 : 0.04));
      var plateDark = hslHex(hue, 0.12, mode === 'dark' ? 0.18 : 0.09);

      return {
        v: 2,
        mode: mode, // 'light' = latar terang (teks gelap), 'dark' = latar gelap (teks terang)
        text: useDark ? darkText : lightText,
        darkText: darkText,
        lightText: lightText,
        ratio: Math.round(ratio * 10) / 10,
        boost: Math.round(boost * 100) / 100,
        busy: Math.round(busy * 100) / 100,
        bg: rgbToHex(avg),
        hue: Math.round(hue),
        ink: ink,
        ink2: ink2,
        fillLight: fillLight,
        fillDeep: fillDeep,
        plateLight: plateLight,
        plateDark: plateDark,
        plateLightBorder: mode === 'light' ? 'rgba(60, 40, 36, 0.12)' : '',
        plateDarkBorder: mode === 'dark' ? 'rgba(255, 255, 255, 0.22)' : '',
      };
    }

    /** Ringkasan satu baris untuk UI. */
    function describePalette(P) {
      if (!P) return '';
      var tone = P.mode === 'light' ? 'Latar terang → teks gelap' : 'Latar gelap → teks terang';
      var out = tone + ' · kontras ' + P.ratio + ':1';
      if (P.ratio < 3 || P.busy >= 0.7) out += ' · latar ramai/campur, template Kapsul, Label, Stiker atau Sticky Note lebih terbaca';
      else if (P.boost >= 0.5) out += ' · latar ramai, bayangan diperkuat';
      else if (P.boost >= 0.25) out += ' · bayangan ditambah';
      return out;
    }

    /* ======================================================================
     * 3. ZONA LETAK TEKS (agar sampling mengukur area yang benar-benar tertutup teks)
     * ==================================================================== */

    /**
     * Perkiraan letak blok hook & watermark pada kanvas 1080x1920, meniru tata letak
     * FrameAffiliateVideo.tsx (kolom di tengah: hook -> bingkai video -> watermark).
     */
    function computeZones(v, W, H) {
      W = W || 1080;
      H = H || 1920;
      v = v || {};
      var t = getTemplate(v.hookFont);
      var size = Number(v.hookSize) || 58;
      var fs = size * t.fm;
      var lines = String(v.hookText || '')
        .split(/\r?\n/)
        .map(function (l) { return l.trim(); })
        .filter(function (l) { return l.length > 0; });
      var hasHook = lines.length > 0;
      var maxW = 920;
      var charW = fs * t.cw;
      var nLines = 0, maxLineW = 0;
      lines.forEach(function (l) {
        var w = l.length * charW;
        maxLineW = Math.max(maxLineW, Math.min(w, maxW));
        nLines += Math.max(1, Math.ceil(w / Math.max(200, maxW - 2 * t.padX)));
      });
      var hookH = hasHook ? nLines * fs * t.lh + 2 * t.padY : 0;
      var hookW = hasHook ? Math.min(maxW, maxLineW + 2 * t.padX) : 0;

      var wPct = clamp(Number(v.frameWidthPct) || 85, 48, 92);
      var ratioMap = { '9_16': 9 / 16, '4_5': 4 / 5, '3_4': 3 / 4, '1_1': 1 };
      var ratio = ratioMap[v.frameAspect] || 9 / 16;
      var maxBoxH = Math.round(H * 0.72);
      var boxW = Math.round((W * wPct) / 100);
      var boxH = Math.round(boxW / ratio);
      if (boxH > maxBoxH) boxH = maxBoxH;

      var wmTxt = String(v.bottomWatermark || '').trim();
      var wmSize = Number(v.bottomWatermarkSize) || 29;
      var wmH = wmTxt ? wmSize * 1.25 : 0;
      var wmW = wmTxt ? wmTxt.length * wmSize * 0.58 : 0;

      var total = hookH + (hasHook ? 34 : 0) + boxH + (wmTxt ? 26 : 0) + wmH;
      var top = (H - total) / 2 + (Number(v.frameOffsetY) || 0);

      function zone(cx, halfW, y0, y1) {
        return {
          x0: clamp(cx - halfW, 0, W - 2),
          x1: clamp(cx + halfW, 2, W),
          y0: clamp(y0, 0, H - 2),
          y1: clamp(y1, 2, H),
        };
      }
      var hookZone = hasHook
        ? zone(W / 2, hookW / 2 + 40, top - 24, top + hookH + 24)
        : zone(W / 2, 360, top - 24, top + 220); // tanpa hook: pakai area atas bingkai
      var wmZone = wmTxt
        ? zone(W / 2, wmW / 2 + 40, top + total - wmH - 14, top + total + 14)
        : zone(W / 2, 260, top + total - 60, top + total + 14);
      return { hook: hookZone, wm: wmZone, hookH: hookH, boxH: boxH, top: top };
    }

    /* ======================================================================
     * 4. DAFTAR TEMPLATE
     * ==================================================================== */
    var FONTS = {
      cormorant: '"Cormorant Garamond", Georgia, serif',
      instrument: '"Instrument Serif", Georgia, serif',
      bodoni: '"Bodoni Moda", Georgia, serif',
      dmserif: '"DM Serif Display", Georgia, serif',
      fraunces: '"Fraunces", Georgia, serif',
      caveat: '"Caveat", cursive',
      dancing: '"Dancing Script", cursive',
      jakarta: '"Plus Jakarta Sans", Inter, -apple-system, BlinkMacSystemFont, sans-serif',
      dmsans: '"DM Sans", "Plus Jakarta Sans", Inter, -apple-system, sans-serif',
      inter: 'Inter, -apple-system, BlinkMacSystemFont, sans-serif',
      mono: '"JetBrains Mono", "IBM Plex Mono", monospace',
      bebas: '"Bebas Neue", Impact, "Arial Narrow", sans-serif',
    };

    var WM_FONTS = [
      {
        id: 'creative',
        name: 'Modern',
        desc: 'DM Sans Bold rapat ala Magnific/Degular',
        fontFamily: FONTS.dmsans,
        fontWeight: '700',
        fontStyle: 'normal',
        letterSpacing: '-0.025em',
        textTransform: 'none',
        fontScale: 1,
      },
      {
        id: 'clean',
        name: 'Clean',
        desc: 'Inter rapi netral (bawaan studio)',
        fontFamily: FONTS.inter,
        fontWeight: '600',
        fontStyle: 'normal',
        letterSpacing: '0.01em',
        textTransform: 'none',
        fontScale: 1,
      },
      {
        id: 'jakarta',
        name: 'Studio Bold',
        desc: 'Plus Jakarta Sans geometris tegas',
        fontFamily: FONTS.jakarta,
        fontWeight: '800',
        fontStyle: 'normal',
        letterSpacing: '-0.02em',
        textTransform: 'none',
        fontScale: 0.98,
      },
      {
        id: 'editorial',
        name: 'Editorial',
        desc: 'Instrument Serif Italic gaya majalah',
        fontFamily: FONTS.instrument,
        fontWeight: '400',
        fontStyle: 'italic',
        letterSpacing: '0.01em',
        textTransform: 'none',
        fontScale: 1.15,
      },
      {
        id: 'mono',
        name: 'Label',
        desc: 'JetBrains Mono kapital ala tag produk',
        fontFamily: FONTS.mono,
        fontWeight: '700',
        fontStyle: 'normal',
        letterSpacing: '0.06em',
        textTransform: 'uppercase',
        fontScale: 0.85,
      },
      {
        id: 'signature',
        name: 'Signature',
        desc: 'Caveat tulisan tangan personal',
        fontFamily: FONTS.caveat,
        fontWeight: '700',
        fontStyle: 'normal',
        letterSpacing: '0.01em',
        textTransform: 'none',
        fontScale: 1.2,
      },
    ];

    function getWmFont(id) {
      for (var i = 0; i < WM_FONTS.length; i++) {
        if (WM_FONTS[i].id === id) return WM_FONTS[i];
      }
      return WM_FONTS[1]; // default 'clean' agar proyek lama tetap konsisten
    }

    var CATEGORIES = [
      { id: 'editorial', name: 'Editorial' },
      { id: 'tangan', name: 'Tulisan Tangan' },
      { id: 'modern', name: 'Modern & Pop' },
      { id: 'label', name: 'Label & Kartu' },
    ];

    var TEMPLATES = [];
    function add(t) {
      // fm = pengali ukuran font, lh = line-height, cw = lebar rata-rata huruf (em),
      // padX/padY = padding kartu (px desain). Hanya dipakai untuk memperkirakan zona.
      t.fm = t.fm || 1;
      t.lh = t.lh || 1.18;
      t.cw = t.cw || 0.5;
      t.padX = t.padX || 0;
      t.padY = t.padY || 0;
      TEMPLATES.push(t);
    }

    /** Bayangan penjaga keterbacaan; makin ramai latar (boost) makin kuat. */
    function legibilityShadow(P, color, u) {
      var dark = isDarkColor(color);
      var halo = dark ? '255, 255, 255' : '0, 0, 0';
      var b = P.boost || 0;
      var a1 = (dark ? 0.55 : 0.42) + 0.3 * b;
      var parts = ['0 ' + u(2) + ' ' + u(14) + ' rgba(' + halo + ', ' + a1.toFixed(2) + ')'];
      if (b > 0.25) parts.push('0 0 ' + u(4) + ' rgba(' + halo + ', ' + (0.35 + 0.4 * b).toFixed(2) + ')');
      if (b > 0.6) parts.push('0 ' + u(3) + ' ' + u(30) + ' rgba(' + halo + ', 0.55)');
      return parts.join(', ');
    }

    function typo(c, font, weight, mult, lh, ls, extra) {
      var o = {
        fontFamily: font,
        fontWeight: weight,
        fontSize: px(c.size * mult),
        lineHeight: String(lh),
        letterSpacing: ls,
        color: c.color,
        textShadow: c.shadow,
      };
      if (extra) for (var k in extra) o[k] = extra[k];
      return o;
    }

    /* ---------- EDITORIAL ---------- */
    add({
      id: 'serif_editorial', name: 'Editorial', cat: 'editorial', fm: 1.06, lh: 1.16, cw: 0.44,
      desc: 'Cormorant · quiet luxury, abaya & dress',
      build: function (c) { return { box: typo(c, FONTS.cormorant, 600, 1.06, 1.16, '-0.005em') }; },
    });
    add({
      id: 'italic_grace', name: 'Miring', cat: 'editorial', fm: 1.12, lh: 1.12, cw: 0.4,
      desc: 'Instrument Serif Italic · tren utama Reels fashion',
      build: function (c) { return { box: typo(c, FONTS.instrument, 400, 1.12, 1.12, '0em', { fontStyle: 'italic' }) }; },
    });
    add({
      id: 'bodoni_vogue', name: 'Vogue', cat: 'editorial', fm: 0.96, lh: 1.16, cw: 0.5,
      desc: 'Bodoni Moda · majalah fashion & kondangan',
      build: function (c) { return { box: typo(c, FONTS.bodoni, 600, 0.96, 1.16, '-0.01em') }; },
    });
    add({
      id: 'dm_serif', name: 'Klasik', cat: 'editorial', fm: 0.98, lh: 1.16, cw: 0.5,
      desc: 'DM Serif Display · tegas & jelas di layar HP',
      build: function (c) { return { box: typo(c, FONTS.dmserif, 400, 0.98, 1.16, '-0.005em') }; },
    });
    add({
      id: 'fraunces_soft', name: 'Soft Serif', cat: 'editorial', fm: 0.92, lh: 1.18, cw: 0.52,
      desc: 'Fraunces · serif hangat gaya Pinterest lookbook',
      build: function (c) { return { box: typo(c, FONTS.fraunces, 600, 0.92, 1.18, '-0.01em') }; },
    });
    add({
      id: 'quote_serif', name: 'Kutipan', cat: 'editorial', hasAccent: true, fm: 1.1, lh: 1.14, cw: 0.42,
      desc: 'Italic dalam tanda kutip beraksen · cocok untuk testimoni',
      build: function (c) {
        function mark(extra) {
          var s = { color: c.ink, fontSize: '1.4em', lineHeight: '0', verticalAlign: '-0.14em', textShadow: 'none' };
          for (var k in extra) s[k] = extra[k];
          return s;
        }
        return {
          box: typo(c, FONTS.instrument, 400, 1.1, 1.14, '0em', { fontStyle: 'italic' }),
          parts: function (text, i, n) {
            var out = [];
            if (i === 0) out.push({ text: '\u201C', style: mark({ marginRight: '0.05em' }) });
            out.push({ text: text });
            if (i === n - 1) out.push({ text: '\u201D', style: mark({ marginLeft: '0.05em' }) });
            return out;
          },
        };
      },
    });
    add({
      id: 'eyebrow_serif', name: 'Label+Judul', cat: 'editorial', hasAccent: true, fm: 1.25, lh: 1.1, cw: 0.4,
      desc: 'Baris 1 = label kecil kapital, baris 2 = judul italic',
      build: function (c) {
        return {
          box: typo(c, FONTS.instrument, 400, 1.25, 1.1, '0em', { fontStyle: 'italic' }),
          line: function (i, n) {
            if (n > 1 && i === 0) {
              return {
                fontFamily: FONTS.jakarta, fontStyle: 'normal', fontWeight: 700,
                fontSize: px(c.size * 0.46), letterSpacing: '0.3em', paddingLeft: '0.3em',
                textTransform: 'uppercase', color: c.ink, lineHeight: '1.8', textShadow: 'none',
              };
            }
            return {};
          },
        };
      },
    });
    add({
      id: 'rule_lines', name: 'Garis Majalah', cat: 'editorial', hasAccent: true, fm: 0.86, lh: 1.3, cw: 0.62, padX: 14, padY: 18,
      desc: 'Kapital berjarak dengan garis atas & bawah ala cover majalah',
      build: function (c) {
        return {
          box: typo(c, FONTS.cormorant, 700, 0.86, 1.3, '0.14em', {
            textTransform: 'uppercase',
            borderTop: c.u(2.5) + ' solid ' + c.ink,
            borderBottom: c.u(2.5) + ' solid ' + c.ink,
            padding: c.u(18) + ' ' + c.u(14) + ' ' + c.u(18) + ' calc(' + c.u(14) + ' + 0.14em)',
          }),
        };
      },
    });

    /* ---------- TULISAN TANGAN ---------- */
    add({
      id: 'handwritten_note', name: 'Catatan', cat: 'tangan', fm: 1.22, lh: 1.08, cw: 0.38,
      desc: 'Caveat · tulisan tangan santai untuk spill harian',
      build: function (c) { return { box: typo(c, FONTS.caveat, 700, 1.22, 1.08, '0.005em') }; },
    });
    add({
      id: 'coquette_script', name: 'Coquette', cat: 'tangan', fm: 1.16, lh: 1.14, cw: 0.42,
      desc: 'Dancing Script · feminin untuk dress/oneset',
      build: function (c) { return { box: typo(c, FONTS.dancing, 700, 1.16, 1.14, '0em') }; },
    });
    add({
      id: 'script_duo', name: 'Duo Script', cat: 'tangan', hasAccent: true, fm: 1.3, lh: 1.15, cw: 0.42,
      desc: 'Baris awal serif tipis, baris akhir script besar beraksen',
      build: function (c) {
        return {
          box: typo(c, FONTS.dancing, 700, 1, 1.15, '0em'),
          line: function (i, n) {
            if (n === 1 || i === n - 1) {
              return { fontFamily: FONTS.dancing, fontWeight: 700, fontSize: px(c.size * (n === 1 ? 1.3 : 1.55)), color: c.ink, lineHeight: '1.1' };
            }
            return { fontFamily: FONTS.cormorant, fontWeight: 600, fontSize: px(c.size * 0.8), letterSpacing: '0.02em', color: c.color };
          },
        };
      },
    });
    add({
      id: 'underline_scribble', name: 'Garis Tangan', cat: 'tangan', hasAccent: true, fm: 1.25, lh: 1.14, cw: 0.38,
      desc: 'Caveat dengan garis bawah bergelombang ala coretan spidol',
      build: function (c) {
        return {
          box: typo(c, FONTS.caveat, 700, 1.25, 1.14, '0.005em'),
          line: {
            textDecoration: 'underline wavy', textDecorationColor: c.ink, textDecorationThickness: '0.06em',
            textUnderlineOffset: '0.16em', textDecorationSkipInk: 'none',
          },
        };
      },
    });
    add({
      id: 'sticky_note', name: 'Sticky Note', cat: 'tangan', hasAccent: true, fm: 1.08, lh: 1.12, cw: 0.38, padX: 40, padY: 26,
      desc: 'Kertas catatan miring dengan bayangan · gaya “spill” santai',
      build: function (c) {
        var P = c.P, paper, ink;
        ink = c.userColor ? c.color : P.darkText;
        if (c.hasAccent) paper = c.ink;
        else paper = c.userColor ? (isDarkColor(c.color) ? P.fillLight : P.fillDeep) : P.fillLight;
        return {
          box: {
            fontFamily: FONTS.caveat, fontWeight: 700, fontSize: px(c.size * 1.08), lineHeight: '1.12', color: ink,
            background: 'linear-gradient(180deg, rgba(255,255,255,0.4) 0%, rgba(255,255,255,0) 34%), ' + paper,
            padding: c.u(24) + ' ' + c.u(40) + ' ' + c.u(28), borderRadius: c.u(6), transform: 'rotate(-2deg)',
            boxShadow: '0 ' + c.u(16) + ' ' + c.u(30) + ' rgba(30, 20, 16, 0.22), 0 ' + c.u(2) + ' ' + c.u(5) + ' rgba(30, 20, 16, 0.14)',
          },
        };
      },
    });

    /* ---------- MODERN & POP ---------- */
    add({
      id: 'clean_sans', name: 'Clean', cat: 'modern', fm: 0.86, lh: 1.22, cw: 0.54,
      desc: 'Plus Jakarta Sans · clean-girl modern & rapi',
      build: function (c) { return { box: typo(c, FONTS.jakarta, 700, 0.86, 1.22, '-0.02em') }; },
    });
    add({
      id: 'spaced_caps', name: 'Caps Mewah', cat: 'modern', fm: 0.56, lh: 1.75, cw: 0.9,
      desc: 'Kapital berjarak lebar · kesan butik & minimalis',
      build: function (c) {
        return { box: typo(c, FONTS.jakarta, 600, 0.56, 1.75, '0.26em', { textTransform: 'uppercase', paddingLeft: '0.26em' }) };
      },
    });
    add({
      id: 'bold_impact', name: 'Impact', cat: 'modern', fm: 1.6, lh: 0.98, cw: 0.38,
      desc: 'Bebas Neue besar · hook tegas untuk promo & flash sale',
      build: function (c) {
        return { box: typo(c, FONTS.bebas, 400, 1.6, 0.98, '0.015em', { textTransform: 'uppercase' }) };
      },
    });
    add({
      id: 'retro_shadow', name: 'Retro 3D', cat: 'modern', hasAccent: true, fm: 0.92, lh: 1.2, cw: 0.56,
      desc: 'Huruf tebal dengan bayangan keras berwarna · gen-z playful',
      build: function (c) {
        // Bayangan keras harus BEDA dari warna teks: pakai aksen manual bila diisi, atau pastel/aksen Auto.
        var d = c.hasAccent ? c.ink : (c.userColor ? c.P.ink : c.P.mode === 'light' ? c.P.fillLight : c.P.ink);
        if (!c.hasAccent && c.userColor && colorDistance(cssToRgb(c.color), cssToRgb(d)) < 90) d = isDarkColor(c.color) ? c.P.fillLight : c.P.fillDeep;
        return {
          box: typo(c, FONTS.jakarta, 800, 0.92, 1.2, '-0.02em', {
            textShadow: '0.05em 0.05em 0 ' + d + ', 0.1em 0.1em 0 ' + d + ', 0.1em 0.1em 0.12em rgba(0, 0, 0, 0.25)',
          }),
        };
      },
    });
    add({
      id: 'gradient_glow', name: 'Gradien', cat: 'modern', hasAccent: true, fm: 0.94, lh: 1.2, cw: 0.56,
      desc: 'Gradasi dua warna dari nada background (atau kombinasi warna utama + aksen)',
      build: function (c) {
        var halo = isDarkColor(c.P.ink) ? '255, 255, 255' : '0, 0, 0';
        var shadowFilter = 'drop-shadow(0 ' + c.u(3) + ' ' + c.u(10) + ' rgba(' + halo + ', 0.35))';
        var solidOnly = c.userColor && !c.hasAccent;
        var gStart = c.userColor ? c.color : c.P.ink;
        var gEnd = c.hasAccent ? c.ink : c.P.ink2;
        return {
          box: typo(c, FONTS.jakarta, 800, 0.94, 1.2, '-0.025em', { textShadow: 'none', filter: shadowFilter }),
          line: solidOnly ? {} : {
            backgroundImage: 'linear-gradient(100deg, ' + gStart + ', ' + gEnd + ')',
            WebkitBackgroundClip: 'text', backgroundClip: 'text',
            WebkitTextFillColor: 'transparent', color: 'transparent',
            WebkitBoxDecorationBreak: 'clone', boxDecorationBreak: 'clone',
          },
        };
      },
    });
    add({
      id: 'sticker_outline', name: 'Stiker', cat: 'modern', hasAccent: true, fm: 1.0, lh: 1.14, cw: 0.56,
      desc: 'Huruf tebal dengan kontur tebal ala stiker TikTok · aman di latar ramai',
      build: function (c) {
        var outline = c.hasAccent ? c.ink : (isDarkColor(c.color) ? '#FFFFFF' : '#1B1513');
        return {
          box: typo(c, FONTS.jakarta, 800, 1.0, 1.14, '-0.02em', {
            textShadow: 'none',
            WebkitTextStroke: px(c.size * 0.2) + ' ' + outline,
            paintOrder: 'stroke fill',
            filter: 'drop-shadow(0 ' + c.u(6) + ' ' + c.u(10) + ' rgba(0, 0, 0, 0.28))',
          }),
        };
      },
    });

    /* ---------- LABEL & KARTU ---------- */
    add({
      id: 'soft_pill', name: 'Kapsul', cat: 'label', hasAccent: true, fm: 0.78, lh: 1.3, cw: 0.54, padX: 34, padY: 16,
      desc: 'Kapsul terang native Reels · aman di latar ramai',
      build: function (c) {
        var P = c.P;
        var darkText = c.userColor ? isDarkColor(c.color) : true;
        var plate = c.hasAccent ? c.ink : (darkText ? P.plateLight : P.plateDark);
        var border = c.hasAccent ? '' : (darkText ? P.plateLightBorder : P.plateDarkBorder);
        var ring = border ? ', 0 0 0 ' + c.u(1.5) + ' ' + border : '';
        return {
          box: {
            fontFamily: FONTS.jakarta, fontWeight: 700, fontSize: px(c.size * 0.78), lineHeight: '1.3', letterSpacing: '-0.015em',
            color: c.userColor ? c.color : P.darkText, background: rgbaHex(plate, 0.94),
            padding: c.u(16) + ' ' + c.u(34), borderRadius: c.u(28),
            boxShadow: '0 ' + c.u(10) + ' ' + c.u(28) + ' rgba(36, 24, 22, 0.14)' + ring, textShadow: 'none',
          },
        };
      },
    });
    add({
      id: 'dark_pill', name: 'Gelap', cat: 'label', hasAccent: true, fm: 0.78, lh: 1.3, cw: 0.54, padX: 34, padY: 16,
      desc: 'Kapsul gelap kontras tinggi · cocok untuk latar terang',
      build: function (c) {
        var P = c.P;
        var lightText = c.userColor ? !isDarkColor(c.color) : true;
        var plate = c.hasAccent ? c.ink : (lightText ? P.plateDark : P.plateLight);
        var border = c.hasAccent ? '' : (lightText ? P.plateDarkBorder : P.plateLightBorder);
        var ring = border ? ', 0 0 0 ' + c.u(1.5) + ' ' + border : '';
        return {
          box: {
            fontFamily: FONTS.jakarta, fontWeight: 700, fontSize: px(c.size * 0.78), lineHeight: '1.3', letterSpacing: '-0.015em',
            color: c.userColor ? c.color : P.lightText, background: rgbaHex(plate, 0.9),
            padding: c.u(16) + ' ' + c.u(34), borderRadius: c.u(28),
            boxShadow: '0 ' + c.u(12) + ' ' + c.u(30) + ' rgba(0, 0, 0, 0.28)' + ring, textShadow: 'none',
          },
        };
      },
    });
    add({
      id: 'marker_stabilo', name: 'Stabilo', cat: 'label', hasAccent: true, fm: 0.84, lh: 1.5, cw: 0.55,
      desc: 'Highlight stabilo di separuh bawah tiap baris',
      build: function (c) {
        var fill = c.hasAccent ? c.ink : (isDarkColor(c.color) ? c.P.fillLight : c.P.fillDeep);
        return {
          box: typo(c, FONTS.jakarta, 800, 0.84, 1.5, '-0.02em', { textShadow: c.P.boost > 0.3 ? c.shadow : 'none' }),
          line: {
            display: 'inline', padding: '0 0.3em',
            background: 'linear-gradient(transparent 50%, ' + fill + ' 50%, ' + fill + ' 94%, transparent 94%)',
            WebkitBoxDecorationBreak: 'clone', boxDecorationBreak: 'clone',
          },
        };
      },
    });
    add({
      id: 'label_lines', name: 'Label', cat: 'label', hasAccent: true, fm: 0.78, lh: 1.55, cw: 0.56, padX: 28, padY: 6,
      desc: 'Tiap baris di dalam label berwarna ala caption TikTok',
      build: function (c) {
        var P = c.P, plate, text;
        text = c.userColor ? c.color : P.darkText;
        if (c.hasAccent) plate = c.ink;
        else plate = c.userColor ? (isDarkColor(text) ? P.fillLight : P.fillDeep) : P.fillLight;
        return {
          box: typo(c, FONTS.jakarta, 800, 0.78, 1.55, '-0.015em', { color: text, textShadow: 'none' }),
          line: {
            display: 'inline', background: plate, color: text, padding: '0.12em 0.5em', borderRadius: '0.35em',
            WebkitBoxDecorationBreak: 'clone', boxDecorationBreak: 'clone',
          },
        };
      },
    });
    add({
      id: 'glass_card', name: 'Kaca', cat: 'label', hasAccent: true, fm: 0.8, lh: 1.28, cw: 0.54, padX: 40, padY: 22,
      desc: 'Kartu kaca buram (frosted) · elegan di atas foto/video',
      build: function (c) {
        var darkText = isDarkColor(c.color);
        var blur = 'blur(' + c.u(18) + ') saturate(1.5)';
        var bg = c.hasAccent ? rgbaHex(c.ink, 0.38) : (darkText ? 'rgba(255, 255, 255, 0.36)' : 'rgba(20, 16, 15, 0.34)');
        var borderCol = c.hasAccent ? rgbaHex(c.ink, 0.65) : (darkText ? 'rgba(255, 255, 255, 0.7)' : 'rgba(255, 255, 255, 0.36)');
        return {
          box: {
            fontFamily: FONTS.jakarta, fontWeight: 700, fontSize: px(c.size * 0.8), lineHeight: '1.28', letterSpacing: '-0.015em',
            color: c.color, textShadow: 'none',
            background: bg,
            backdropFilter: blur, WebkitBackdropFilter: blur,
            border: c.u(1.5) + ' solid ' + borderCol,
            borderRadius: c.u(30), padding: c.u(22) + ' ' + c.u(40),
            boxShadow: '0 ' + c.u(14) + ' ' + c.u(34) + ' rgba(30, 20, 16, 0.14)',
          },
        };
      },
    });

    /** Kunci lama (proyek tersimpan) -> template yang sekarang berlaku. */
    var ALIASES = {
      playfair_luxe: 'dm_serif',
      glass_frosted: 'serif_editorial',
      outline_bold: 'clean_sans',
      cream_tag: 'fraunces_soft',
      highlight_marker: 'clean_sans',
    };

    var BY_ID = {};
    TEMPLATES.forEach(function (t) { BY_ID[t.id] = t; });

    function resolveId(id) {
      id = ALIASES[id] || id;
      return BY_ID[id] ? id : 'serif_editorial';
    }

    function getTemplate(id) {
      return BY_ID[resolveId(id)];
    }

    /* ======================================================================
     * 5. RENDER -> objek gaya yang sama untuk DOM dan React
     * ==================================================================== */

    /**
     * @param {string} id        id template (kunci lama otomatis dipetakan)
     * @param {object} o
     *   o.lines      string[]  baris teks hook
     *   o.size       number    hookSize dalam px desain (1080 lebar)
     *   o.scale      number    px layar per px desain (preview = lebar stage / 1080, render = 1)
     *   o.palette    object    hasil buildPalette (Auto). Tanpa ini dipakai palet bawaan.
     *   o.userColor   string    warna utama manual; kosong = Auto
     *   o.accentColor string    warna aksen/latar kedua manual; kosong = Auto
     * @returns {{box:object, lines:Array<{style:object, parts:Array<{text:string, style?:object}>}>, color:string, template:object}}
     */
    function render(id, o) {
      o = o || {};
      var t = getTemplate(id);
      var P = o.palette && o.palette.v ? o.palette : buildPalette(o.palette || null);
      var scale = o.scale || 1;
      var userColor = isValidColor(o.userColor) ? String(o.userColor).trim() : '';
      var accentColor = isValidColor(o.accentColor) ? String(o.accentColor).trim() : '';
      var color = userColor || P.text;
      var c = {
        P: P,
        size: (Number(o.size) || 58) * scale,
        scale: scale,
        u: function (n) { return px(n * scale); },
        color: color,
        userColor: Boolean(userColor),
        hasAccent: Boolean(accentColor),
        ink: accentColor || P.ink,
        ink2: accentColor || P.ink2,
      };
      c.shadow = legibilityShadow(P, color, c.u);
      var spec = t.build(c);
      var lines = (o.lines || []).slice();
      var n = lines.length;
      var box = { textAlign: 'center' };
      for (var k in spec.box) box[k] = spec.box[k];
      return {
        template: t,
        color: color,
        box: box,
        lines: lines.map(function (text, i) {
          var st = typeof spec.line === 'function' ? spec.line(i, n) : spec.line || {};
          var parts = spec.parts ? spec.parts(text, i, n) : [{ text: text }];
          return { style: st, parts: parts };
        }),
      };
    }

    /** Warna, font & bayangan watermark otomatis dari palet zona watermark. */
    function watermarkStyle(P, userColor, scale, fontId) {
      scale = scale || 1;
      var pal = P && P.v ? P : buildPalette(P || null);
      var color = isValidColor(userColor) ? String(userColor).trim() : pal.text;
      var dark = isDarkColor(color);
      var halo = dark ? '255, 255, 255' : '0, 0, 0';
      var b = pal.boost || 0;
      var a = (dark ? 0.6 : 0.5) + 0.3 * b;
      var wf = getWmFont(fontId);
      return {
        color: color,
        textShadow: '0 ' + px(1.5 * scale) + ' ' + px(10 * scale) + ' rgba(' + halo + ', ' + a.toFixed(2) + ')',
        fontFamily: wf.fontFamily,
        fontWeight: wf.fontWeight,
        fontStyle: wf.fontStyle,
        letterSpacing: wf.letterSpacing,
        textTransform: wf.textTransform,
        fontScale: wf.fontScale,
      };
    }

    /**
     * Palet cadangan tanpa sampling piksel (dipakai Remotion bila palet dari web tidak ada,
     * misalnya render lewat CLI). Preset dihitung nyata; foto/video diasumsikan gelap-netral
     * seperti perilaku lama (teks putih).
     */
    function fallbackPalettes(v) {
      v = v || {};
      var a;
      if (!v.bgMode || v.bgMode === 'preset') a = presetAnalysis(v.bgPreset, v.bgDimOpacity);
      else a = { r: 40, g: 36, b: 34, std: 18 };
      var P = buildPalette(a);
      return { hook: P, wm: P };
    }

    return {
      templates: TEMPLATES,
      categories: CATEGORIES,
      aliases: ALIASES,
      fonts: FONTS,
      wmFonts: WM_FONTS,
      getWmFont: getWmFont,
      presetAvg: PRESET_AVG,
      getTemplate: getTemplate,
      resolveId: resolveId,
      render: render,
      buildPalette: buildPalette,
      describePalette: describePalette,
      presetAnalysis: presetAnalysis,
      fallbackPalettes: fallbackPalettes,
      measureZone: measureZone,
      computeZones: computeZones,
      watermarkStyle: watermarkStyle,
      isDarkColor: isDarkColor,
      isValidColor: isValidColor,
      contrast: contrast,
      hexToRgb: hexToRgb,
    };
  }
);
