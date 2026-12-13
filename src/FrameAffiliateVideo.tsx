import React from 'react';
import {
  AbsoluteFill,
  Audio,
  CalculateMetadataFunction,
  Img,
  Loop,
  OffthreadVideo,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { z } from 'zod';
import { loadThemeFonts } from './load-theme-fonts';
import * as HookTemplates from '../web/hook-templates.js';

export const frameAffiliateSchema = z.object({
  fps: z.number().optional(),
  renderMode: z.enum(['video', 'cover']).optional(),

  // Sumber video utama di dalam bingkai tengah
  videoSrc: z.string().default(''),
  isPlaceholder: z.boolean().optional(),
  startSec: z.number().default(0),
  endSec: z.number().default(15),
  playbackRate: z.number().min(0.75).max(1.5).default(1),
  videoFilter: z.enum(['none', 'clean_bright', 'warm_editorial', 'soft_film', 'vivid_crisp']).default('none'),

  // Latar belakang 9:16
  bgMode: z.enum(['preset', 'custom_image', 'custom_video', 'blur_video']).default('preset'),
  bgPreset: z
    .enum([
      'satin_blush',
      'satin_ivory',
      'linen_cream',
      'white_marble',
      'rose_mist',
      'sage_silk',
      'mocha_velvet',
      'midnight_silk',
    ])
    .default('satin_blush'),
  bgPresetImageSrc: z.string().optional(),
  bgCustomSrc: z.string().optional(),
  bgCustomDurationSec: z.number().optional(),
  bgDimOpacity: z.number().min(0).max(0.65).default(0),
  bgMotion: z.enum(['none', 'slow_zoom', 'gentle_pan']).default('slow_zoom'),

  // Hook di atas bingkai video (+ opsional Hook tahap 2 di tengah video)
  hookText: z.string().default('Kembaran sweater\nw/ my bestie'),
  hookText2: z.string().default(''),
  // Id template hook (lihat web/hook-templates.js). Kunci lama otomatis dipetakan.
  hookFont: z.string().default('serif_editorial'),
  hookColor: z.string().default(''),
  hookAccentColor: z.string().default(''),
  autoHookColor: z.string().optional(),
  // Palet Auto hasil analisis background (dihitung di web studio). Kosong = dihitung ulang dari preset.
  autoHookPalette: z.record(z.string(), z.unknown()).optional(),
  autoWmPalette: z.record(z.string(), z.unknown()).optional(),
  hookSize: z.number().min(28).max(96).default(58),
  hookAnimation: z.enum(['soft_float', 'gentle_pop', 'fade_in', 'static']).default('fade_in'),

  // Proporsi & gaya bingkai video tengah
  frameWidthPct: z.number().min(48).max(92).default(85),
  frameAspect: z.enum(['9_16', '4_5', '3_4', '1_1']).default('9_16'),
  frameRadius: z.number().min(0).max(56).default(0),
  frameBorder: z.enum(['none', 'thin_white', 'warm_cream', 'glass', 'polaroid']).default('none'),
  frameShadow: z.enum(['none', 'soft', 'deep']).default('soft'),
  frameOffsetY: z.number().min(-120).max(120).default(24),
  showProgressBar: z.boolean().default(true),

  // CTA Nomor Bio halus di 3-4 detik terakhir
  showEndingCta: z.boolean().default(true),
  endingCtaText: z.string().default(''),
  videoNo: z.string().optional(),

  // Watermark bawah & tengah transparan anti-repost
  bottomWatermark: z.string().default('@spillbyna'),
  bottomWatermarkFont: z.string().default('clean'),
  bottomWatermarkColor: z.string().default(''),
  autoWatermarkColor: z.string().optional(),
  bottomWatermarkSize: z.number().min(18).max(56).default(29),
  centerWatermark: z.string().default(''),
  centerWatermarkOpacity: z.number().min(0).max(0.65).default(0.22),

  // Audio
  audioMode: z.enum(['original', 'bgm_only', 'original_plus_bgm', 'mute']).default('original'),
  videoVolume: z.number().min(0).max(1.5).default(1),
  bgmTrack: z.string().optional(),
  bgmVolume: z.number().min(0).max(1).default(0.25),
});

export type FrameAffiliateProps = z.infer<typeof frameAffiliateSchema>;

export const defaultFrameAffiliateProps: FrameAffiliateProps = {
  videoSrc: '',
  isPlaceholder: true,
  startSec: 0,
  endSec: 12,
  playbackRate: 1,
  videoFilter: 'none',
  bgMode: 'preset',
  bgPreset: 'satin_blush',
  bgDimOpacity: 0,
  bgMotion: 'slow_zoom',
  hookText: 'Kembaran sweater\nw/ my bestie',
  hookText2: '',
  hookFont: 'serif_editorial',
  hookColor: '',
  hookAccentColor: '',
  hookSize: 58,
  hookAnimation: 'fade_in',
  frameWidthPct: 85,
  frameAspect: '9_16',
  frameRadius: 0,
  frameBorder: 'none',
  frameShadow: 'soft',
  frameOffsetY: 24,
  showProgressBar: true,
  showEndingCta: true,
  endingCtaText: '',
  bottomWatermark: '@spillbyna',
  bottomWatermarkFont: 'clean',
  bottomWatermarkColor: '',
  bottomWatermarkSize: 29,
  centerWatermark: '@spillbyna',
  centerWatermarkOpacity: 0.22,
  audioMode: 'original',
  videoVolume: 1,
  bgmVolume: 0.25,
};

export const calculateFrameAffiliateMetadata: CalculateMetadataFunction<FrameAffiliateProps> = ({
  props,
}) => {
  const targetFps = props.fps || 60;
  if (props.renderMode === 'cover') {
    return { durationInFrames: 1, fps: targetFps };
  }
  const rate = Math.min(1.5, Math.max(0.75, Number(props.playbackRate) || 1));
  const spanSec = Math.max(1, ((props.endSec || 12) - (props.startSec || 0)) / rate);
  return {
    durationInFrames: Math.max(1, Math.round(spanSec * targetFps)),
    fps: targetFps,
  };
};

const VIDEO_FILTER_CSS: Record<string, string> = {
  none: 'none',
  clean_bright: 'brightness(1.06) contrast(1.04) saturate(1.06)',
  warm_editorial: 'brightness(1.03) contrast(1.04) saturate(1.08) sepia(0.11)',
  soft_film: 'brightness(1.04) contrast(0.96) saturate(0.94) sepia(0.08)',
  vivid_crisp: 'brightness(1.02) contrast(1.09) saturate(1.16)',
};

interface PresetPaletteInfo {
  isDark: boolean;
  defaultHookColor: string;
  defaultWatermarkColor: string;
  cssBackground: string;
}

const PRESET_STYLES: Record<string, PresetPaletteInfo> = {
  satin_blush: {
    isDark: false,
    defaultHookColor: '#3B2F2F',
    defaultWatermarkColor: '#FFFFFF',
    cssBackground:
      'radial-gradient(ellipse at 22% 18%, rgba(255,252,250,0.92) 0%, rgba(246,226,225,0.55) 38%, transparent 70%), ' +
      'radial-gradient(ellipse at 78% 82%, rgba(255,248,246,0.85) 0%, rgba(235,205,204,0.5) 42%, transparent 72%), ' +
      'repeating-linear-gradient(128deg, #F5E1DF 0px, #FCEFED 110px, #E9CECC 220px, #FAF0EE 340px, #F5E1DF 460px)',
  },
  satin_ivory: {
    isDark: false,
    defaultHookColor: '#382E25',
    defaultWatermarkColor: '#FFFFFF',
    cssBackground:
      'radial-gradient(ellipse at 26% 16%, rgba(255,255,252,0.95) 0%, rgba(245,236,222,0.5) 42%, transparent 72%), ' +
      'repeating-linear-gradient(132deg, #F6EFE4 0px, #FFFDF9 115px, #E8DCCB 230px, #FBF6EE 350px, #F6EFE4 460px)',
  },
  linen_cream: {
    isDark: false,
    defaultHookColor: '#332920',
    defaultWatermarkColor: '#5C4D3F',
    cssBackground:
      'radial-gradient(circle at 30% 20%, rgba(255,252,245,0.8) 0%, transparent 60%), ' +
      'linear-gradient(160deg, #F5EFE6 0%, #EAE0D2 52%, #F2ECE1 100%)',
  },
  white_marble: {
    isDark: false,
    defaultHookColor: '#27272A',
    defaultWatermarkColor: '#52525B',
    cssBackground:
      'radial-gradient(ellipse at 70% 25%, rgba(255,255,255,0.95) 0%, transparent 55%), ' +
      'linear-gradient(145deg, #FAFAFA 0%, #ECEAE6 48%, #F7F6F3 100%)',
  },
  rose_mist: {
    isDark: false,
    defaultHookColor: '#4A2B33',
    defaultWatermarkColor: '#FFFFFF',
    cssBackground:
      'radial-gradient(circle at 20% 15%, #FFF5F7 0%, transparent 50%), ' +
      'radial-gradient(circle at 85% 80%, #FCE7F3 0%, transparent 55%), ' +
      'linear-gradient(165deg, #F9DCE3 0%, #F2C6D2 50%, #F7DFE6 100%)',
  },
  sage_silk: {
    isDark: false,
    defaultHookColor: '#24332A',
    defaultWatermarkColor: '#FFFFFF',
    cssBackground:
      'radial-gradient(ellipse at 25% 20%, rgba(248,252,249,0.85) 0%, transparent 58%), ' +
      'repeating-linear-gradient(130deg, #DCE7DF 0px, #EEF4F0 120px, #C9D8CE 240px, #E6EFE8 360px, #DCE7DF 480px)',
  },
  mocha_velvet: {
    isDark: true,
    defaultHookColor: '#FAF5EF',
    defaultWatermarkColor: 'rgba(255,248,240,0.9)',
    cssBackground:
      'radial-gradient(ellipse at 30% 18%, rgba(122,94,77,0.55) 0%, transparent 60%), ' +
      'linear-gradient(165deg, #3D2E26 0%, #261C17 55%, #352720 100%)',
  },
  midnight_silk: {
    isDark: true,
    defaultHookColor: '#F8FAFC',
    defaultWatermarkColor: 'rgba(248,250,252,0.88)',
    cssBackground:
      'radial-gradient(ellipse at 28% 18%, rgba(71,85,105,0.42) 0%, transparent 58%), ' +
      'linear-gradient(165deg, #18181B 0%, #0F1014 56%, #1C1D22 100%)',
  },
};

function resolveAspectRatio(aspect: FrameAffiliateProps['frameAspect']): number {
  switch (aspect) {
    case '4_5':
      return 4 / 5;
    case '3_4':
      return 3 / 4;
    case '1_1':
      return 1;
    case '9_16':
    default:
      return 9 / 16;
  }
}

export const FrameAffiliateVideo: React.FC<FrameAffiliateProps> = (props) => {
  loadThemeFonts();

  const frame = useCurrentFrame();
  const { fps, width, height, durationInFrames } = useVideoConfig();
  const isCover = props.renderMode === 'cover';
  const rate = Math.min(1.5, Math.max(0.75, Number(props.playbackRate) || 1));

  const presetInfo = PRESET_STYLES[props.bgPreset] || PRESET_STYLES.satin_blush;
  // Warna Auto: palet dari web studio (hasil sampling background asli: foto/video/preset).
  // Bila tidak ada (render CLI / proyek lama) dihitung dari preset memakai mesin yang sama.
  const fallbackPalettes = HookTemplates.fallbackPalettes(props as unknown as Record<string, unknown>);
  const hookPalette =
    props.autoHookPalette && (props.autoHookPalette as { v?: number }).v
      ? (props.autoHookPalette as unknown as HookTemplates.HookPalette)
      : fallbackPalettes.hook;
  const wmPalette =
    props.autoWmPalette && (props.autoWmPalette as { v?: number }).v
      ? (props.autoWmPalette as unknown as HookTemplates.HookPalette)
      : fallbackPalettes.wm;
  const bottomWmStyle = HookTemplates.watermarkStyle(
    wmPalette,
    props.bottomWatermarkColor || '',
    1,
    props.bottomWatermarkFont || 'clean',
  );

  // Dimensi bingkai video tengah (pertahankan rasio aspek asli agar video tidak ter-crop/zoom)
  const clampedWidthPct = Math.max(48, Math.min(92, props.frameWidthPct || 85));
  const ratio = resolveAspectRatio(props.frameAspect);
  const maxBoxHeight = Math.round(height * 0.72);
  let boxWidth = Math.round((width * clampedWidthPct) / 100);
  let boxHeight = Math.round(boxWidth / ratio);
  if (boxHeight > maxBoxHeight) {
    boxHeight = maxBoxHeight;
    boxWidth = Math.round(boxHeight * ratio);
  }

  const startFromFrames = Math.max(0, Math.round((props.startSec || 0) * fps));
  const endAtFrames = Math.max(startFromFrames + 1, Math.round((props.endSec || 12) * fps));

  const playOriginalAudio =
    !isCover && (props.audioMode === 'original' || props.audioMode === 'original_plus_bgm');
  const playBgmAudio =
    !isCover &&
    Boolean(props.bgmTrack) &&
    (props.audioMode === 'bgm_only' || props.audioMode === 'original_plus_bgm');

  // 1. Micro-Motion Halus untuk Hook (tetap terbaca jelas di frame 0 / thumbnail)
  let hookOpacity = 1;
  let hookTranslateY = 0;
  let hookScale = 1;
  const animMode = isCover ? 'static' : (props.hookAnimation || 'fade_in');
  if (animMode === 'fade_in') {
    hookOpacity = interpolate(frame, [0, Math.max(1, Math.round(fps * 0.45))], [0.76, 1], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });
    hookTranslateY = interpolate(frame, [0, Math.max(1, Math.round(fps * 0.45))], [10, 0], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });
  } else if (animMode === 'gentle_pop') {
    const sp = spring({ frame, fps, config: { damping: 16, stiffness: 140, mass: 0.8 } });
    hookScale = 0.94 + sp * 0.06;
    hookOpacity = 0.82 + sp * 0.18;
  } else if (animMode === 'soft_float') {
    const enter = interpolate(frame, [0, Math.max(1, Math.round(fps * 0.4))], [0, 1], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });
    hookOpacity = 0.8 + enter * 0.2;
    hookTranslateY = Math.sin((frame / Math.max(1, fps)) * 2.1) * 3.5;
  }

  // 2. Micro-Motion Halus untuk Background (Slow Zoom / Gentle Pan)
  const bgMotionMode = isCover ? 'none' : (props.bgMotion || 'slow_zoom');
  let bgMotionTransform = 'scale(1)';
  if (bgMotionMode === 'slow_zoom') {
    const s = interpolate(frame, [0, Math.max(1, durationInFrames - 1)], [1.0, 1.07], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });
    bgMotionTransform = `scale(${s.toFixed(4)})`;
  } else if (bgMotionMode === 'gentle_pan') {
    const tx = interpolate(frame, [0, Math.max(1, durationInFrames - 1)], [-1.6, 1.6], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });
    bgMotionTransform = `scale(1.07) translateX(${tx.toFixed(3)}%)`;
  }

  // 2b. Durasi loop untuk background video kustom (otomatis terulang menyesuaikan durasi video utama)
  const bgCustomDurSec = Math.max(0.5, Number(props.bgCustomDurationSec) || 6);
  const bgLoopFrames = Math.max(
    1,
    Math.floor(bgCustomDurSec * fps) - (bgCustomDurSec > 0.5 ? 1 : 0)
  );

  // 3. Hook 2 Tahap (crossfade halus di tengah video jika hookText2 diisi)
  const hasHook2 = !isCover && Boolean(props.hookText2 && props.hookText2.trim());
  const switchFrame = Math.min(Math.round(fps * 4.5), Math.round(durationInFrames * 0.48));
  const fadeFrames = Math.max(6, Math.round(fps * 0.35));
  const hook1StageOpacity = hasHook2
    ? interpolate(frame, [switchFrame - fadeFrames, switchFrame], [1, 0], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    })
    : 1;
  const hook2StageOpacity = hasHook2
    ? interpolate(frame, [switchFrame, switchFrame + fadeFrames], [0, 1], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    })
    : 0;
  const showSecondHookNow = hasHook2 && frame >= switchFrame;
  const activeHookLines = String((showSecondHookNow ? props.hookText2 : props.hookText) || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l, idx, arr) => l.length > 0 || arr.length === 1);
  const activeHookStageOpacity = showSecondHookNow ? hook2StageOpacity : hook1StageOpacity;

  // 4. Gaya border & bayangan bingkai video (termasuk Polaroid Lookbook)
  const isPolaroid = props.frameBorder === 'polaroid';
  const borderStyle: React.CSSProperties =
    props.frameBorder === 'thin_white'
      ? { border: '3px solid rgba(255, 255, 255, 0.88)' }
      : props.frameBorder === 'warm_cream'
        ? { border: '6px solid #FAF5EE' }
        : props.frameBorder === 'glass'
          ? {
            border: '2px solid rgba(255, 255, 255, 0.55)',
            outline: '8px solid rgba(255, 255, 255, 0.16)',
          }
          : {};

  const shadowCss =
    props.frameShadow === 'deep'
      ? '0 28px 68px rgba(24, 16, 14, 0.34), 0 8px 22px rgba(24, 16, 14, 0.16)'
      : props.frameShadow === 'soft'
        ? '0 16px 42px rgba(42, 28, 26, 0.16), 0 4px 14px rgba(42, 28, 26, 0.08)'
        : 'none';

  // Template Hook dari modul bersama, identik dengan pratinjau web studio
  const hookRender = HookTemplates.render(props.hookFont, {
    lines: activeHookLines,
    size: props.hookSize || 58,
    scale: 1,
    palette: hookPalette,
    userColor: props.hookColor || '',
    accentColor: props.hookAccentColor || '',
  });

  // 5. Filter tone warna video & progress bar tipis
  const videoFilterCss = VIDEO_FILTER_CSS[props.videoFilter || 'none'] || 'none';
  const progressPct = isCover
    ? 0
    : interpolate(frame, [0, Math.max(1, durationInFrames - 1)], [0, 100], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });

  // 6. CTA Nomor Bio halus di 3,5 detik terakhir
  const cleanVideoNo = String(props.videoNo || '').trim();
  const resolvedEndingCta = String(props.endingCtaText || '').trim()
    || (cleanVideoNo ? `Link di bio · No. ${cleanVideoNo}` : 'Link ada di bio');
  const ctaStartFrame = Math.max(
    Math.round(durationInFrames * 0.45),
    durationInFrames - Math.round(fps * 3.5)
  );
  const ctaFadeFrames = Math.max(8, Math.round(fps * 0.45));
  const ctaVisible = !isCover && props.showEndingCta !== false && Boolean(resolvedEndingCta);
  const ctaOpacity = ctaVisible
    ? interpolate(frame, [ctaStartFrame, ctaStartFrame + ctaFadeFrames], [0, 1], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    })
    : 0;
  const ctaTranslateY = ctaVisible
    ? interpolate(frame, [ctaStartFrame, ctaStartFrame + ctaFadeFrames], [14, 0], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    })
    : 14;
  const ctaBgDark = !(wmPalette as { isDarkBg?: boolean })?.isDarkBg;

  // 7. Audio fade-in & fade-out halus (BGM & suara asli)
  const getAudioVolume = (f: number, baseVol: number, fadeInSec: number, fadeOutSec: number) => {
    const fadeInF = Math.max(1, Math.round(fps * fadeInSec));
    const fadeOutF = Math.max(1, Math.round(fps * fadeOutSec));
    const inGain = interpolate(f, [0, fadeInF], [0, 1], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });
    const outStart = Math.max(fadeInF, durationInFrames - fadeOutF);
    const outGain = interpolate(f, [outStart, Math.max(outStart + 1, durationInFrames - 1)], [1, 0], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });
    return Math.max(0, baseVol * inGain * outGain);
  };

  const hasValidMainVideo = Boolean(props.videoSrc && !props.isPlaceholder);
  const hasMediaBg =
    (props.bgMode === 'custom_image' && Boolean(props.bgCustomSrc)) ||
    (props.bgMode === 'custom_video' && Boolean(props.bgCustomSrc)) ||
    (props.bgMode === 'blur_video' && hasValidMainVideo);

  return (
    <AbsoluteFill style={{ backgroundColor: '#0d0e11', overflow: 'hidden' }}>
      {/* 1. LAYER BACKGROUND 9:16 (dengan Slow Zoom / Gentle Pan halus) */}
      <AbsoluteFill
        style={{
          background: hasMediaBg ? '#0d0e11' : presetInfo.cssBackground,
          transform: props.bgMode !== 'blur_video' ? bgMotionTransform : undefined,
        }}
      >
        {props.bgMode === 'preset' && props.bgPresetImageSrc ? (
          <Img
            src={staticFile(props.bgPresetImageSrc)}
            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
          />
        ) : null}

        {props.bgMode === 'custom_image' && props.bgCustomSrc ? (
          <Img
            src={staticFile(props.bgCustomSrc)}
            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
          />
        ) : null}

        {props.bgMode === 'custom_video' && props.bgCustomSrc ? (
          isCover ? (
            <OffthreadVideo
              src={staticFile(props.bgCustomSrc)}
              muted
              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
            />
          ) : (
            <Loop durationInFrames={bgLoopFrames}>
              <OffthreadVideo
                src={staticFile(props.bgCustomSrc)}
                muted
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              />
            </Loop>
          )
        ) : null}

        {props.bgMode === 'blur_video' && hasValidMainVideo ? (
          <OffthreadVideo
            src={staticFile(props.videoSrc)}
            startFrom={startFromFrames}
            endAt={endAtFrames}
            playbackRate={rate}
            muted
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              filter: 'blur(38px) brightness(0.92) saturate(1.12)',
              transform: 'scale(1.12)',
            }}
          />
        ) : null}
      </AbsoluteFill>

      {/* Opsional peredup lembut di atas background */}
      {props.bgDimOpacity > 0 ? (
        <AbsoluteFill
          style={{
            backgroundColor: `rgba(18, 15, 14, ${props.bgDimOpacity})`,
          }}
        />
      ) : null}

      {/* 2. KOMPOSISI UTAMA: HOOK ATAS + BINGKAI VIDEO + WATERMARK BAWAH */}
      <AbsoluteFill
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          paddingLeft: 56,
          paddingRight: 56,
          transform: `translateY(${props.frameOffsetY || 0}px)`,
        }}
      >
        {/* Hook Teks di Atas Bingkai Video */}
        {activeHookLines.length && activeHookLines.some((l) => l.length > 0) ? (
          <div
            style={{
              maxWidth: 920,
              marginBottom: isPolaroid ? 26 : 34,
              opacity: hookOpacity * activeHookStageOpacity,
              ...(hookRender.box as React.CSSProperties),
              transform: [`translateY(${hookTranslateY}px) scale(${hookScale})`, (hookRender.box as React.CSSProperties).transform]
                .filter(Boolean)
                .join(' '),
            }}
          >
            {hookRender.lines.map((line, i) => (
              <div key={i} style={{ whiteSpace: 'pre-wrap' }}>
                <span style={line.style as React.CSSProperties}>
                  {line.parts.map((part, j) => (
                    <span key={j} style={part.style as React.CSSProperties | undefined}>
                      {part.text}
                    </span>
                  ))}
                </span>
              </div>
            ))}
          </div>
        ) : null}

        {/* Bingkai Video Tengah (mendukung gaya Polaroid Lookbook & border editorial) */}
        <div
          style={
            isPolaroid
              ? {
                backgroundColor: '#FAF8F4',
                padding: '16px 16px 46px 16px',
                borderRadius: Math.max(8, props.frameRadius || 10),
                boxShadow: shadowCss || '0 22px 54px rgba(24, 16, 14, 0.24)',
                flexShrink: 0,
                position: 'relative',
              }
              : {
                flexShrink: 0,
                position: 'relative',
              }
          }
        >
          <div
            style={{
              position: 'relative',
              width: isPolaroid ? Math.round(boxWidth * 0.94) : boxWidth,
              height: isPolaroid ? Math.round(boxHeight * 0.94) : boxHeight,
              borderRadius: isPolaroid ? Math.max(0, (props.frameRadius || 0) - 4) : (props.frameRadius || 0),
              overflow: 'hidden',
              boxShadow: isPolaroid ? 'none' : shadowCss,
              backgroundColor: '#18181B',
              flexShrink: 0,
              ...borderStyle,
            }}
          >
            {hasValidMainVideo ? (
              <OffthreadVideo
                src={staticFile(props.videoSrc)}
                startFrom={startFromFrames}
                endAt={endAtFrames}
                playbackRate={rate}
                muted={!playOriginalAudio}
                volume={
                  playOriginalAudio
                    ? (f) => getAudioVolume(f, props.videoVolume ?? 1, 0.2, 0.55)
                    : 0
                }
                style={{
                  width: '100%',
                  height: '100%',
                  objectFit: 'cover',
                  filter: videoFilterCss,
                }}
              />
            ) : (
              <AbsoluteFill
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  background: 'linear-gradient(160deg, #27272A 0%, #18181B 100%)',
                  color: 'rgba(255,255,255,0.65)',
                  fontFamily: 'Inter, sans-serif',
                  fontSize: 28,
                  fontWeight: 600,
                  padding: 40,
                  textAlign: 'center',
                }}
              >
                Pilih atau tempel link video TikTok / IG
              </AbsoluteFill>
            )}

            {/* Watermark Tengah Transparan (Anti-Repost) */}
            {props.centerWatermark && props.centerWatermark.trim() && props.centerWatermarkOpacity > 0 ? (
              <AbsoluteFill
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  pointerEvents: 'none',
                }}
              >
                <span
                  style={{
                    fontFamily: bottomWmStyle.fontFamily,
                    fontWeight: bottomWmStyle.fontWeight,
                    fontStyle: bottomWmStyle.fontStyle as React.CSSProperties['fontStyle'],
                    fontSize: Math.round((props.bottomWatermarkSize || 29) * bottomWmStyle.fontScale * 1.04),
                    letterSpacing: bottomWmStyle.letterSpacing,
                    textTransform: bottomWmStyle.textTransform as React.CSSProperties['textTransform'],
                    color: `rgba(255, 255, 255, ${props.centerWatermarkOpacity})`,
                    textShadow: `0 1px 6px rgba(0, 0, 0, ${Math.min(0.35, props.centerWatermarkOpacity)})`,
                    userSelect: 'none',
                  }}
                >
                  {props.centerWatermark.trim()}
                </span>
              </AbsoluteFill>
            ) : null}

            {/* Garis Progress Tipis Estetik di Tepi Bawah Dalam Bingkai */}
            {!isCover && props.showProgressBar !== false ? (
              <div
                style={{
                  position: 'absolute',
                  left: 0,
                  right: 0,
                  bottom: 0,
                  height: 5,
                  backgroundColor: 'rgba(255, 255, 255, 0.22)',
                  pointerEvents: 'none',
                }}
              >
                <div
                  style={{
                    width: `${progressPct.toFixed(2)}%`,
                    height: '100%',
                    backgroundColor: 'rgba(255, 255, 255, 0.92)',
                    boxShadow: '0 0 8px rgba(255, 255, 255, 0.45)',
                  }}
                />
              </div>
            ) : null}
          </div>

          {isPolaroid && cleanVideoNo ? (
            <div
              style={{
                position: 'absolute',
                left: 20,
                right: 20,
                bottom: 12,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                fontFamily: 'DM Sans, Inter, sans-serif',
                fontSize: 18,
                fontWeight: 600,
                letterSpacing: '0.08em',
                color: '#6B625C',
                textTransform: 'uppercase',
              }}
            >
              <span>{props.bottomWatermark?.trim() || '@spillbyna'}</span>
              <span>NO. {cleanVideoNo}</span>
            </div>
          ) : null}
        </div>

        {/* CTA Nomor Bio Halus di 3-4 Detik Terakhir */}
        {ctaVisible && ctaOpacity > 0.01 ? (
          <div
            style={{
              marginTop: 22,
              opacity: ctaOpacity,
              transform: `translateY(${ctaTranslateY.toFixed(2)}px)`,
              padding: '10px 24px',
              borderRadius: 999,
              backgroundColor: ctaBgDark ? 'rgba(24, 20, 18, 0.78)' : 'rgba(255, 255, 255, 0.90)',
              border: ctaBgDark
                ? '1px solid rgba(255, 255, 255, 0.16)'
                : '1px solid rgba(24, 20, 18, 0.12)',
              color: ctaBgDark ? '#FAF7F2' : '#1E1A18',
              fontFamily: 'DM Sans, Plus Jakarta Sans, Inter, sans-serif',
              fontSize: 24,
              fontWeight: 600,
              letterSpacing: '0.02em',
              boxShadow: '0 8px 24px rgba(0, 0, 0, 0.16)',
              textAlign: 'center',
            }}
          >
            {resolvedEndingCta}
          </div>
        ) : null}

        {/* Watermark Bawah Bingkai */}
        {props.bottomWatermark && props.bottomWatermark.trim() && !isPolaroid ? (
          <div
            style={{
              marginTop: ctaVisible && ctaOpacity > 0.01 ? 14 : 26,
              fontFamily: bottomWmStyle.fontFamily,
              fontWeight: bottomWmStyle.fontWeight,
              fontStyle: bottomWmStyle.fontStyle as React.CSSProperties['fontStyle'],
              fontSize: Math.round((props.bottomWatermarkSize || 29) * bottomWmStyle.fontScale),
              letterSpacing: bottomWmStyle.letterSpacing,
              textTransform: bottomWmStyle.textTransform as React.CSSProperties['textTransform'],
              color: bottomWmStyle.color,
              textShadow: bottomWmStyle.textShadow,
              textAlign: 'center',
            }}
          >
            {props.bottomWatermark.trim()}
          </div>
        ) : null}
      </AbsoluteFill>

      {/* 3. MUSIK LATAR OPSIONAL (dengan Fade-In 0.5s & Fade-Out 1.2s Halus) */}
      {playBgmAudio && props.bgmTrack ? (
        <Audio
          src={staticFile(props.bgmTrack)}
          volume={(f) => getAudioVolume(f, props.bgmVolume ?? 0.25, 0.5, 1.2)}
          loop
        />
      ) : null}
    </AbsoluteFill>
  );
};
