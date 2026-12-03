import React from 'react';
import {
  AbsoluteFill,
  Audio,
  CalculateMetadataFunction,
  Img,
  OffthreadVideo,
  staticFile,
  useVideoConfig,
} from 'remotion';
import { z } from 'zod';
import { loadThemeFonts } from './load-theme-fonts';

export const frameAffiliateSchema = z.object({
  fps: z.number().optional(),
  renderMode: z.enum(['video', 'cover']).optional(),

  // Sumber video utama di dalam bingkai tengah
  videoSrc: z.string().default(''),
  isPlaceholder: z.boolean().optional(),
  startSec: z.number().default(0),
  endSec: z.number().default(15),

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
  bgDimOpacity: z.number().min(0).max(0.65).default(0),

  // Hook di atas bingkai video
  hookText: z.string().default('Kembaran sweater\nw/ my bestie'),
  hookFont: z
    .enum([
      'serif_editorial',
      'italic_grace',
      'bodoni_vogue',
      'dm_serif',
      'fraunces_soft',
      'handwritten_note',
      'coquette_script',
      'clean_sans',
      'soft_pill',
      'dark_pill',
      // Legacy keys tetap diterima agar proyek lama tidak error saat render
      'playfair_luxe',
      'glass_frosted',
      'outline_bold',
      'cream_tag',
      'highlight_marker',
    ])
    .default('serif_editorial'),
  hookColor: z.string().default(''),
  autoHookColor: z.string().optional(),
  hookSize: z.number().min(28).max(96).default(58),
  hookAnimation: z.enum(['soft_float', 'gentle_pop', 'fade_in', 'static']).default('static'),

  // Proporsi & gaya bingkai video tengah
  frameWidthPct: z.number().min(48).max(92).default(85),
  frameAspect: z.enum(['9_16', '4_5', '3_4', '1_1']).default('9_16'),
  frameRadius: z.number().min(0).max(56).default(0),
  frameBorder: z.enum(['none', 'thin_white', 'warm_cream', 'glass']).default('none'),
  frameShadow: z.enum(['none', 'soft', 'deep']).default('soft'),
  frameOffsetY: z.number().min(-120).max(120).default(24),

  // Watermark bawah & tengah transparan anti-repost
  bottomWatermark: z.string().default('@spillbyna'),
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
  bgMode: 'preset',
  bgPreset: 'satin_blush',
  bgDimOpacity: 0,
  hookText: 'Kembaran sweater\nw/ my bestie',
  hookFont: 'serif_editorial',
  hookColor: '',
  hookSize: 58,
  hookAnimation: 'static',
  frameWidthPct: 85,
  frameAspect: '9_16',
  frameRadius: 0,
  frameBorder: 'none',
  frameShadow: 'soft',
  frameOffsetY: 24,
  bottomWatermark: '@spillbyna',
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
  const spanSec = Math.max(1, (props.endSec || 12) - (props.startSec || 0));
  return {
    durationInFrames: Math.max(1, Math.round(spanSec * targetFps)),
    fps: targetFps,
  };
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

function isDarkHexColor(hex: string): boolean {
  const clean = String(hex || '').trim().replace('#', '');
  if (clean.length !== 6) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return false;
  return 0.299 * r + 0.587 * g + 0.114 * b < 145;
}

export const FrameAffiliateVideo: React.FC<FrameAffiliateProps> = (props) => {
  loadThemeFonts();

  const { fps, width, height } = useVideoConfig();
  const isCover = props.renderMode === 'cover';

  const presetInfo = PRESET_STYLES[props.bgPreset] || PRESET_STYLES.satin_blush;
  const explicitHookColor = (props.hookColor && props.hookColor.trim()) || '';
  const autoHookFallback =
    (props.autoHookColor && props.autoHookColor.trim()) ||
    (props.bgMode === 'blur_video' || props.bgMode === 'custom_video' ? '#FFFFFF' : presetInfo.defaultHookColor);
  const resolvedHookColor = explicitHookColor || autoHookFallback;

  const autoWmFallback =
    (props.autoWatermarkColor && props.autoWatermarkColor.trim()) ||
    (props.bgMode === 'blur_video' || props.bgMode === 'custom_video' ? '#FFFFFF' : presetInfo.defaultWatermarkColor);
  const resolvedBottomWmColor =
    (props.bottomWatermarkColor && props.bottomWatermarkColor.trim()) || autoWmFallback;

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

  // Tulisan Hook tampil langsung dari frame 0 tanpa transisi awal
  const hookOpacity = 1;
  const hookTranslateY = 0;
  const hookScale = 1;

  // Gaya border & bayangan bingkai video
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

  // Tipografi Hook
  const getHookTypography = (): React.CSSProperties => {
    const baseSize = props.hookSize || 58;
    const textGlow = isDarkHexColor(resolvedHookColor)
      ? '0 2px 18px rgba(255, 255, 255, 0.65)'
      : '0 2px 14px rgba(0, 0, 0, 0.45)';
    switch (props.hookFont) {
      case 'italic_grace':
        return {
          fontFamily: '"Instrument Serif", Georgia, serif',
          fontWeight: 400,
          fontStyle: 'italic',
          fontSize: Math.round(baseSize * 1.12),
          lineHeight: 1.12,
          letterSpacing: '0em',
          color: resolvedHookColor,
          textShadow: textGlow,
        };
      case 'bodoni_vogue':
        return {
          fontFamily: '"Bodoni Moda", Georgia, serif',
          fontWeight: 600,
          fontSize: Math.round(baseSize * 0.96),
          lineHeight: 1.16,
          letterSpacing: '-0.01em',
          color: resolvedHookColor,
          textShadow: textGlow,
        };
      case 'dm_serif':
      case 'playfair_luxe':
        return {
          fontFamily: '"DM Serif Display", Georgia, serif',
          fontWeight: 400,
          fontSize: Math.round(baseSize * 0.98),
          lineHeight: 1.16,
          letterSpacing: '-0.005em',
          color: resolvedHookColor,
          textShadow: textGlow,
        };
      case 'fraunces_soft':
      case 'cream_tag':
        return {
          fontFamily: '"Fraunces", Georgia, serif',
          fontWeight: 600,
          fontSize: Math.round(baseSize * 0.92),
          lineHeight: 1.18,
          letterSpacing: '-0.01em',
          color: resolvedHookColor,
          textShadow: textGlow,
        };
      case 'handwritten_note':
        return {
          fontFamily: '"Caveat", cursive',
          fontWeight: 700,
          fontSize: Math.round(baseSize * 1.22),
          lineHeight: 1.08,
          letterSpacing: '0.005em',
          color: resolvedHookColor,
          textShadow: textGlow,
        };
      case 'coquette_script':
        return {
          fontFamily: '"Dancing Script", cursive',
          fontWeight: 700,
          fontSize: Math.round(baseSize * 1.16),
          lineHeight: 1.14,
          letterSpacing: '0em',
          color: resolvedHookColor,
          textShadow: textGlow,
        };
      case 'clean_sans':
      case 'outline_bold':
      case 'highlight_marker':
        return {
          fontFamily: '"Plus Jakarta Sans", Inter, -apple-system, BlinkMacSystemFont, sans-serif',
          fontWeight: 700,
          fontSize: Math.round(baseSize * 0.86),
          lineHeight: 1.22,
          letterSpacing: '-0.02em',
          color: resolvedHookColor,
          textShadow: textGlow,
        };
      case 'soft_pill':
        return {
          fontFamily: '"Plus Jakarta Sans", Inter, -apple-system, BlinkMacSystemFont, sans-serif',
          fontWeight: 700,
          fontSize: Math.round(baseSize * 0.78),
          lineHeight: 1.3,
          letterSpacing: '-0.015em',
          color: explicitHookColor || '#292220',
          backgroundColor: 'rgba(255, 255, 255, 0.92)',
          padding: '16px 34px',
          borderRadius: 28,
          boxShadow: '0 10px 28px rgba(36, 24, 22, 0.12)',
        };
      case 'dark_pill':
        return {
          fontFamily: '"Plus Jakarta Sans", Inter, -apple-system, BlinkMacSystemFont, sans-serif',
          fontWeight: 700,
          fontSize: Math.round(baseSize * 0.78),
          lineHeight: 1.3,
          letterSpacing: '-0.015em',
          color: explicitHookColor || '#FAF7F2',
          backgroundColor: 'rgba(20, 18, 18, 0.86)',
          padding: '16px 34px',
          borderRadius: 28,
          boxShadow: '0 12px 30px rgba(0, 0, 0, 0.28)',
        };
      case 'serif_editorial':
      case 'glass_frosted':
      default:
        return {
          fontFamily: '"Cormorant Garamond", Georgia, serif',
          fontWeight: 600,
          fontSize: Math.round(baseSize * 1.06),
          lineHeight: 1.16,
          letterSpacing: '-0.005em',
          color: resolvedHookColor,
          textShadow: textGlow,
        };
    }
  };

  const hookLines = String(props.hookText || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l, idx, arr) => l.length > 0 || arr.length === 1);

  const hasValidMainVideo = Boolean(props.videoSrc && !props.isPlaceholder);

  return (
    <AbsoluteFill style={{ backgroundColor: '#F5E1DF', overflow: 'hidden' }}>
      {/* 1. LAYER BACKGROUND 9:16 */}
      <AbsoluteFill style={{ background: presetInfo.cssBackground }}>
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
          <OffthreadVideo
            src={staticFile(props.bgCustomSrc)}
            muted
            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
          />
        ) : null}

        {props.bgMode === 'blur_video' && hasValidMainVideo ? (
          <OffthreadVideo
            src={staticFile(props.videoSrc)}
            startFrom={startFromFrames}
            endAt={endAtFrames}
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
        {props.hookText && props.hookText.trim() ? (
          <div
            style={{
              maxWidth: 920,
              marginBottom: 34,
              textAlign: 'center',
              opacity: hookOpacity,
              transform: `translateY(${hookTranslateY}px) scale(${hookScale})`,
              ...getHookTypography(),
            }}
          >
            {hookLines.map((line, i) => (
              <div key={i} style={{ whiteSpace: 'pre-wrap' }}>
                {line}
              </div>
            ))}
          </div>
        ) : null}

        {/* Bingkai Video Tengah */}
        <div
          style={{
            position: 'relative',
            width: boxWidth,
            height: boxHeight,
            borderRadius: props.frameRadius || 0,
            overflow: 'hidden',
            boxShadow: shadowCss,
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
              muted={!playOriginalAudio}
              volume={playOriginalAudio ? props.videoVolume : 0}
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'cover',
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
                  fontFamily: 'Inter, -apple-system, sans-serif',
                  fontWeight: 600,
                  fontSize: Math.round((props.bottomWatermarkSize || 29) * 1.04),
                  letterSpacing: '0.02em',
                  color: `rgba(255, 255, 255, ${props.centerWatermarkOpacity})`,
                  textShadow: `0 1px 6px rgba(0, 0, 0, ${Math.min(0.35, props.centerWatermarkOpacity)})`,
                  userSelect: 'none',
                }}
              >
                {props.centerWatermark.trim()}
              </span>
            </AbsoluteFill>
          ) : null}
        </div>

        {/* Watermark Bawah Bingkai */}
        {props.bottomWatermark && props.bottomWatermark.trim() ? (
          <div
            style={{
              marginTop: 26,
              fontFamily: 'Inter, -apple-system, BlinkMacSystemFont, sans-serif',
              fontWeight: 600,
              fontSize: props.bottomWatermarkSize || 29,
              letterSpacing: '0.01em',
              color: resolvedBottomWmColor,
              textShadow: presetInfo.isDark
                ? '0 2px 10px rgba(0, 0, 0, 0.5)'
                : '0 1px 10px rgba(120, 88, 84, 0.28)',
              textAlign: 'center',
            }}
          >
            {props.bottomWatermark.trim()}
          </div>
        ) : null}
      </AbsoluteFill>

      {/* 3. MUSIK LATAR OPSIONAL */}
      {playBgmAudio && props.bgmTrack ? (
        <Audio src={staticFile(props.bgmTrack)} volume={props.bgmVolume ?? 0.25} loop />
      ) : null}
    </AbsoluteFill>
  );
};
