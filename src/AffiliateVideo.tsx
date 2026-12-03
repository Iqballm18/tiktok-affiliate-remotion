import React from 'react';
import {
    AbsoluteFill,
    Sequence,
    OffthreadVideo,
    Audio,
    staticFile,
    useCurrentFrame,
    useVideoConfig,
    spring,
    interpolate,
    CalculateMetadataFunction,
} from 'remotion';
import { z } from 'zod';
import { getTheme, THEMES, ThemeDefinition } from './theme';
import { TikTokSafeZone } from './components/TikTokSafeZone';
import { FloatingWatermark } from './components/FloatingWatermark';
import { HookSubtitle } from './components/HookSubtitle';
import { HookBadge, resolveBadgeVariant } from './components/HookBadge';
import { HeadlineLayout, resolveHookSelection } from './components/HookLayouts';
import { resolvePreset, resolveVariantVersion, VariantVersion } from './presets';
import { loadThemeFonts } from './load-theme-fonts';
import { FONT } from './load-hook-fonts';
import { Caption } from '@remotion/captions';
import { AffiliateHook, HookStyleName, HookStyles } from './affiliate-styles/hooks';
import { AffiliateSubtitles, SubtitleStyleName, SubtitleStyles, toSubWords } from './affiliate-styles/subtitles';
import { PALETTES, PaletteName, Palette } from './affiliate-styles/tokens';
import { DEFAULT_PRESET, PRESETS as STYLE_PRESETS } from './affiliate-styles/registry';
import { CoverBackground, VideoCover, resolveCoverTemplate } from './components/VideoCover';

// Muat Inter + JetBrains Mono sekali saat bundle dibuka (render tetap menunggu via delayRender).
loadThemeFonts();

// Daftar transisi dipakai skema Zod (di bawah) sekaligus sistem transisi (LAYER 2).
export const TRANSITION_TYPES = [
    'zoom_flash', // zoom punch + lens flare (default hook)
    'whip_pan', // geser cepat + motion blur + streak
    'light_leak', // kebocoran cahaya hangat
    'glitch', // RGB-split, jitter, slice digital
    'blur_zoom', // zoom menembus + speed lines
    'push_up', // geser vertikal ala scroll TikTok
    'flash_cut', // kilatan putih + hard cut
    'shutter', // rana kamera menutup lalu membuka
    'split_wipe', // belahan layar menyapu dengan garis aksen (bang-motion)
    'iris_pop', // bukaan fokus lingkar kamera dari tengah (bang-motion)
    'tilt_whip', // banting sudut kamera miring + motion blur (bang-motion)
    'none',
] as const;
export type TransitionType = (typeof TRANSITION_TYPES)[number];
const normalizeTransitionName = (val: unknown) => {
    if (typeof val !== 'string') return val;
    const norm = val.trim().toLowerCase();
    return norm === 'glitch_stamp' ? 'glitch' : norm;
};

export const timedSubtitleSchema = z.object({
    text: z.string(),
    startSec: z.number().optional(),
    endSec: z.number().optional(),
});

export const captionSchema = z.object({
    text: z.string(),
    startMs: z.number(),
    endMs: z.number(),
    timestampMs: z.number().nullable().default(null),
    confidence: z.number().nullable().default(null),
    pageBreakAfter: z.boolean().optional(),
});

export const clipItemSchema = z.object({
    src: z.string(),
    startSec: z.number(),
    endSec: z.number(),
    muted: z.boolean().optional(),
    volume: z.number().optional(),
    unmuteStartSec: z.number().optional(),
    unmuteEndSec: z.number().optional(),
    autoDucking: z.boolean().optional(),
    fitMode: z.enum(['cover', 'blur_backdrop']).optional(),
    objectPosition: z.string().optional(),
    isPlaceholder: z.boolean().optional(),
});

export const affiliateSchema = z.object({
    // Preset desain: skincare | gadget | flash_sale | lifestyle | household | parenting | podcast_hook | luxury.
    // Mengisi themeStyle, cardStyle, hookVariant, badgeStyle, captionStyle, captionVariant, dan transisi yang kosong.
    // Field eksplisit di bawah selalu menang atas preset.
    preset: z.string().optional(),
    // Versi preset: v1 | v2 | v3.
    presetVariant: z.enum(['v1', 'v2', 'v3']).optional(),
    // Palet warna flat motion-graphics: pastel_rose | fresh_mint | sale_yellow | tech_blue | ink_mono
    palette: z.string().optional(),
    // Gaya animasi hook flat: marker_highlight | stack_slam | struck_swap | tilt_card | mask_wipe
    hookStyle: z.string().optional(),
    // Gaya subtitle kata-per-kata flat: karaoke_block | pop_scale | highlighter_bar | fill_sweep | typewriter_band | sticker_label
    subtitleStyle: z.string().optional(),
    themeStyle: z.string().optional(),
    // Layout hook. Baru: sticky_note | receipt | chat_thread | type_stack | label_tape | quiet_serif
    // (beserta alias spesifik: kinetic_pill, strike_box, white_catalog, comment_reply, grid_memo, paper_pocket, cyber_tape).
    // Lama: unified_glass | editorial_minimal | creator_aesthetic | clean_capsule | tiktok_native_ugc | top_banner_promo.
    cardStyle: z.string().optional(),
    // Versi desain hook di dalam cardStyle: v1 | v2 | v3.
    hookVariant: z.enum(['v1', 'v2', 'v3']).optional(),
    // Gaya subtitle: outline_pop | marker_sweep | reveal | plate (atau alias: pill_sparkle, under_draw, dim_focus, paper_ink).
    captionStyle: z.string().optional(),
    // Versi desain subtitle di dalam captionStyle: v1 | v2 | v3.
    captionVariant: z.enum(['v1', 'v2', 'v3']).optional(),
    // Alasan singkat pemilihan desain oleh Gemini. Hanya catatan, tidak memengaruhi render.
    designReason: z.string().optional(),
    // Gaya badge: sticker | alert | marker | glass. Kosong = otomatis (hook: sticker, demo & spec: glass).
    badgeStyle: z.string().optional(),
    showProgressBar: z.boolean().optional(),
    fitMode: z.enum(['cover', 'blur_backdrop']).optional(),
    productHeadlineMaxSec: z.number().optional(),
    enableSfx: z.boolean().optional(),
    sfxPreset: z.enum(['viral', 'beauty', 'tech', 'minimal']).optional(),
    ctaSound: z.enum(['kaching', 'ding', 'glockenspiel', 'sparkle', 'notify']).optional(),
    // SFX khas per layout kartu hook (struk = tick printer, catatan tempel = kertas, chat = notifikasi). Default aktif.
    cardSfx: z.boolean().optional(),
    sfxVolume: z.number().optional(),
    showSafeZoneGuide: z.boolean().optional(),
    watermarkText: z.string().optional(),
    showWatermark: z.boolean().optional(),
    watermarkOpacity: z.number().optional(),
    watermarkPosition: z.enum(['floating', 'top_left', 'top_right', 'mid_left', 'mid_right']).optional(),
    bgmTrack: z.string().optional(),
    bgmVolume: z.number().optional(),
    unmuteHook: z.boolean().optional(),
    hookVolume: z.number().optional(),
    showHookHeadline: z.boolean().optional(),
    karaokeHighlight: z.boolean().optional(),
    // Transisi hook -> klip produk pertama. Lihat TRANSITION_TYPES.
    hookTransition: z.preprocess(normalizeTransitionName, z.enum(TRANSITION_TYPES).optional()),
    // Transisi antarklip produk (demo -> spec -> CTA). 'auto' = dipilih dari preset SFX/tema & transitionVariant.
    clipTransition: z.preprocess(normalizeTransitionName, z.enum([...TRANSITION_TYPES, 'auto']).optional()),
    // Versi gerak transisi: v1 | v2 | v3.
    transitionVariant: z.enum(['v1', 'v2', 'v3']).optional(),
    hookSubtitle: z.string().optional(),
    hookSubtitles: z.array(z.union([z.string(), timedSubtitleSchema])).optional(),
    hookCaptions: z.array(captionSchema).optional(),
    voiceOver: z.string().optional(),
    voiceOverVolume: z.number().optional(),
    voiceOverDelaySec: z.number().optional(),
    voiceOverCaptions: z.array(captionSchema).optional(),
    badgeText: z.string(),
    demoBadge: z.string().optional(),
    specBadge: z.string().optional(),
    hookLine1: z.string(),
    hookHighlight: z.string(),
    demoLine1: z.string(),
    demoHighlight: z.string(),
    specLine1: z.string(),
    specHighlight: z.string(),
    ctaText: z.string(),
    // Label kecil di atas teks CTA (mis. "PROMO 11.11"). Kosong = tidak ditampilkan.
    // Isi hanya jika klaimnya benar; klaim promo palsu bisa melanggar kebijakan iklan TikTok.
    ctaLabel: z.string().optional(),
    // Tag di ujung kanan strip top_banner_promo (mis. "STOK TERBATAS"). Kosong = tidak ditampilkan.
    urgencyTag: z.string().optional(),
    // Target Platform CTA: universal (multi-platform: TikTok & IG) | tiktok (khusus TikTok ↙) | instagram (khusus IG Reels 🔗)
    ctaPlatform: z.enum(['universal', 'tiktok', 'instagram']).optional(),
    fps: z.number().optional(),
    clips: z.array(clipItemSchema),
    // Mode Before vs After Split-Screen / Slider
    beforeAfter: z.object({
        enabled: z.boolean().optional(),
        targetClipIndex: z.number().optional(),
        mode: z.enum(['slider_lr', 'split_tb']).optional(),
        beforeSrc: z.string().optional(),
        beforeStartSec: z.number().optional(),
        beforeLabel: z.string().optional(),
        afterLabel: z.string().optional(),
    }).optional(),
    // Floating Social Proof Badge (mis. "⭐ 4.9 • 10rb+ Terjual") di Babak 3 & 4
    socialProofText: z.string().optional(),

    // ---- COVER / THUMBNAIL (TikTok & Instagram Reels) ----
    // 'video' = render video biasa. 'cover' = komposisi menggambar cover diam (dipakai renderStill frame 0).
    renderMode: z.enum(['video', 'cover']).optional(),
    // Template cover: hook_card (kartu hook sama seperti video) | big_headline | promo_split.
    coverTemplate: z.string().optional(),
    // Teks cover. Kosong = otomatis dari hookHighlight / hookLine1 / badgeText / ctaText.
    coverTitle: z.string().optional(),
    coverSubtitle: z.string().optional(),
    coverBadge: z.string().optional(),
    // Gambar latar kustom di public/ (mis. foto produk). Kosong = frame dari footage mentah.
    coverImage: z.string().optional(),
    // Klip sumber footage latar (index di clips, default 0 = hook) dan detik di video mentahnya.
    coverClipIndex: z.number().optional(),
    coverFrameSec: z.number().optional(),
    // Mode auto-crop fokus produk pada cover: auto | center_close | lower_product | upper_face | full
    coverFocus: z.string().optional(),
    // Sisipkan cover beberapa frame di akhir video agar bisa dipilih di cover picker TikTok HP.
    coverEmbed: z.boolean().optional(),
    coverEmbedSec: z.number().optional(),
});

export type ClipItem = z.infer<typeof clipItemSchema>;
export type AffiliateProps = z.infer<typeof affiliateSchema>;

export const defaultAffiliateProps: AffiliateProps = {
    themeStyle: 'editorial',
    cardStyle: 'unified_glass',
    showProgressBar: true,
    enableSfx: true,
    showSafeZoneGuide: false,
    watermarkText: '@spillbyna | @inanikmatul01',
    showWatermark: true,
    watermarkOpacity: 0.70,
    unmuteHook: false,
    hookVolume: 1.0,
    hookTransition: 'zoom_flash',
    badgeText: 'KAHF FACE WASH & SUNSCREEN 🔥',
    hookLine1: 'Wajah Kusam dan Berminyak?',
    hookHighlight: 'Bersihkan Pakai Kahf Ini Bro!',
    demoLine1: 'Busa Lembut Angkat Kotoran',
    demoHighlight: 'Bikin Kulit Segar Seharian',
    specLine1: 'Ekstrak Alami HydroBalance',
    specHighlight: 'Jaga Kelembapan Tanpa Kering',
    ctaText: 'Cek Promo di Keranjang Kuning',
    clips: [
        {
            src: 'sample.mp4',
            startSec: 0,
            endSec: 5,
            isPlaceholder: true,
        },
        {
            src: 'sample.mp4',
            startSec: 5,
            endSec: 12,
            isPlaceholder: true,
        },
        {
            src: 'sample.mp4',
            startSec: 12,
            endSec: 19,
            isPlaceholder: true,
        },
        {
            src: 'sample.mp4',
            startSec: 19,
            endSec: 24,
            isPlaceholder: true,
        },
    ],
};

export const calculateAffiliateMetadata: CalculateMetadataFunction<AffiliateProps> = ({ props }) => {
    const fps = props.fps || 60;
    const totalClipsSec = props.clips.reduce(
        (acc, c) => acc + Math.max(0, c.endSec - c.startSec),
        0
    );
    const durationInSeconds = Math.max(1, totalClipsSec);

    return {
        fps,
        durationInFrames: Math.round(durationInSeconds * fps) + coverEmbedFrames(props, fps),
    };
};

/** Jumlah frame cover yang disisipkan di akhir video (0 jika tidak aktif atau mode cover). */
export const coverEmbedFrames = (props: Pick<AffiliateProps, 'coverEmbed' | 'coverEmbedSec' | 'renderMode'>, fps: number) =>
    props.coverEmbed && props.renderMode !== 'cover'
        ? Math.max(1, Math.round(Math.min(1, Math.max(0.05, props.coverEmbedSec ?? 0.2)) * fps))
        : 0;

// ==========================================
// LAYER 0: RETENTION PROGRESS BAR (TikTok Story Style)
// ==========================================
const VideoProgressBar: React.FC<{
    theme: ThemeDefinition;
    durationInFrames: number;
    segmentDurations?: number[];
    accentColor?: string;
}> = ({ theme, durationInFrames, segmentDurations, accentColor }) => {
    const frame = useCurrentFrame();
    const barColor = accentColor || theme.colors.indicatorColor;

    if (segmentDurations && segmentDurations.length > 1) {
        let acc = 0;
        const segments = segmentDurations.map((rawDur, idx) => {
            const dur = Math.max(1, rawDur);
            const start = acc;
            acc += dur;
            const fillPct = interpolate(frame, [start, start + dur], [0, 100], {
                extrapolateLeft: 'clamp',
                extrapolateRight: 'clamp',
            });
            return { idx, dur, fillPct };
        });

        return (
            <div
                style={{
                    position: 'absolute',
                    top: 10,
                    left: 16,
                    right: 16,
                    height: 6,
                    display: 'flex',
                    gap: 6,
                    zIndex: 200,
                    pointerEvents: 'none',
                }}
            >
                {segments.map((seg) => (
                    <div
                        key={seg.idx}
                        style={{
                            flexGrow: seg.dur,
                            flexBasis: 0,
                            height: '100%',
                            borderRadius: 999,
                            backgroundColor: 'rgba(255, 255, 255, 0.22)',
                            overflow: 'hidden',
                        }}
                    >
                        <div
                            style={{
                                height: '100%',
                                width: `${seg.fillPct}%`,
                                borderRadius: 999,
                                background: barColor,
                                boxShadow: `0 0 10px ${barColor}`,
                            }}
                        />
                    </div>
                ))}
            </div>
        );
    }

    const progress = interpolate(frame, [0, durationInFrames], [0, 100], {
        extrapolateRight: 'clamp',
    });

    return (
        <div
            style={{
                position: 'absolute',
                top: 0,
                left: 0,
                right: 0,
                height: 8,
                backgroundColor: 'rgba(255, 255, 255, 0.15)',
                zIndex: 200,
                overflow: 'hidden',
                pointerEvents: 'none',
            }}
        >
            <div
                style={{
                    height: '100%',
                    width: `${progress}%`,
                    background: barColor,
                    boxShadow: `0 0 16px ${barColor}`,
                }}
            />
        </div>
    );
};

// ==========================================
// LAYER 4 & 5: COLOR GRADE + VIGNETTE
// ==========================================
const CinematicOverlays: React.FC<{ theme: ThemeDefinition; strongTopScrim?: boolean }> = ({
    theme,
    strongTopScrim = false,
}) => {
    const topStop = strongTopScrim ? '36%' : '25%';
    return (
        <AbsoluteFill style={{ pointerEvents: 'none' }}>
            {/* L4: Subtle Scrim adaptif mengikuti tema & kebutuhan kontras teks */}
            <AbsoluteFill
                style={{
                    background: `linear-gradient(
            180deg,
            ${strongTopScrim ? 'rgba(0, 0, 0, 0.56)' : theme.colors.scrimTop} 0%,
            ${strongTopScrim ? 'rgba(0, 0, 0, 0.18)' : 'rgba(0, 0, 0, 0.00)'} ${strongTopScrim ? '20%' : topStop},
            rgba(0, 0, 0, 0.00) 75%,
            ${theme.colors.scrimBottom} 100%
          )`,
                }}
            />

            {/* L5a: Soft Vignette */}
            <AbsoluteFill
                style={{
                    boxShadow: `inset 0 0 90px ${theme.colors.vignetteColor}`,
                }}
            />
        </AbsoluteFill>
    );
};

// ==========================================
// SISTEM TRANSISI (efek keluar klip A + efek masuk klip B + overlay + SFX)
// ==========================================
type ActiveTransition = Exclude<TransitionType, 'none'>;
type SfxPresetId = 'viral' | 'beauty' | 'tech' | 'minimal';

// Pilihan otomatis transisi antarklip produk (demo -> spec -> CTA) berdasarkan preset SFX/tema & transitionVariant.
const AUTO_CLIP_TRANSITION: Record<SfxPresetId, Record<VariantVersion, TransitionType>> = {
    beauty: { v1: 'light_leak', v2: 'shutter', v3: 'split_wipe' },
    tech: { v1: 'glitch', v2: 'split_wipe', v3: 'tilt_whip' },
    viral: { v1: 'push_up', v2: 'flash_cut', v3: 'whip_pan' },
    minimal: { v1: 'blur_zoom', v2: 'split_wipe', v3: 'shutter' },
};

// SFX per transisi. `at` = detik relatif ke titik cut (negatif = sebelum cut, agar puncak suara jatuh PAS di cut).
// Volume sudah disetel relatif antar-file (glitch.wav jauh lebih keras dari whoosh, jadi dikecilkan).
interface SfxCue {
    file: string;
    at: number;
    vol: number;
}
const TRANSITION_SFX: Record<TransitionType, SfxCue[]> = {
    zoom_flash: [
        { file: 'swish-fast', at: -0.117, vol: 0.55 },
        { file: 'boom-sub', at: 0, vol: 0.3 },
    ],
    whip_pan: [{ file: 'swish-fast', at: -0.117, vol: 0.55 }],
    light_leak: [{ file: 'shimmer-up', at: -0.12, vol: 0.35 }],
    glitch: [{ file: 'glitch', at: -0.1, vol: 0.38 }],
    blur_zoom: [
        { file: 'reverse-swell', at: -0.5, vol: 0.45 },
        { file: 'boom-sub', at: 0, vol: 0.4 },
    ],
    push_up: [{ file: 'swipe-soft', at: -0.1, vol: 0.6 }],
    flash_cut: [
        { file: 'swipe-soft', at: -0.08, vol: 0.4 },
        { file: 'boom-sub', at: 0, vol: 0.45 },
    ],
    shutter: [{ file: 'camera-shutter', at: -0.03, vol: 0.5 }],
    split_wipe: [
        { file: 'swipe-soft', at: -0.09, vol: 0.55 },
        { file: 'click-tactile', at: 0, vol: 0.38 },
    ],
    iris_pop: [
        { file: 'shimmer-up', at: -0.1, vol: 0.35 },
        { file: 'pop', at: 0, vol: 0.45 },
    ],
    tilt_whip: [
        { file: 'swish-fast', at: -0.11, vol: 0.55 },
        { file: 'boom-sub', at: 0, vol: 0.3 },
    ],
    none: [{ file: 'transition', at: 0, vol: 0.45 }],
};

// SFX khas layout kartu hook, diputar saat kartu muncul. Tipis & pendek: pelengkap, bukan fokus.
const CARD_SFX: Record<string, SfxCue[]> = {
    receipt: [
        { file: 'tick', at: 0.3, vol: 0.4 },
        { file: 'tick', at: 0.42, vol: 0.4 },
        { file: 'tick', at: 0.54, vol: 0.4 },
    ],
    promo_coupon: [
        { file: 'tick', at: 0.3, vol: 0.4 },
        { file: 'paper-flip', at: 0.45, vol: 0.45 },
    ],
    white_catalog: [{ file: 'click-tactile', at: 0.3, vol: 0.45 }],
    label_tape: [
        { file: 'tick', at: 0.3, vol: 0.45 },
        { file: 'tick', at: 0.5, vol: 0.45 },
    ],
    cyber_tape: [
        { file: 'click-tactile', at: 0.28, vol: 0.45 },
        { file: 'tick', at: 0.46, vol: 0.4 },
    ],
    sticky_note: [{ file: 'paper-flip', at: 0.25, vol: 0.45 }],
    grid_memo: [{ file: 'paper-flip', at: 0.25, vol: 0.45 }],
    chat_thread: [{ file: 'notify-ping', at: 0.35, vol: 0.4 }],
    comment_reply: [{ file: 'notify-ping', at: 0.28, vol: 0.45 }],
};

interface TransitionFx {
    scale: number;
    x: number;
    y: number;
    rotate: number;
    blur: number;
    brightness: number;
    hue: number;
    contrast: number;
    saturate: number;
}

// Noise deterministik per frame (render harus identik antar-run, jadi tidak boleh Math.random).
const frameNoise = (seed: number): number => {
    const s = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
    return s - Math.floor(s);
};

const CLAMP = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;

// Efek visual pada klip yang sedang KELUAR (frame mendekati akhir klip).
const computeOutFx = (
    type: TransitionType,
    frame: number,
    durationInFrames: number,
    fps: number,
    theme: ThemeDefinition,
    ver: VariantVersion = 'v1'
): Partial<TransitionFx> => {
    const safeTotalFrames = Math.max(2, durationInFrames);
    const outroDuration = Math.max(1, Math.min(14, Math.round(0.22 * fps), safeTotalFrames - 1));
    const outroStart = Math.max(0, safeTotalFrames - outroDuration);
    const range: [number, number] = [outroStart, Math.max(outroStart + 1, safeTotalFrames)];
    const eased = { easing: theme.easings.inCubic, ...CLAMP };
    const dir = ver === 'v2' ? -1 : 1;

    switch (type) {
        case 'whip_pan':
            return {
                x: interpolate(frame, range, [0, -96 * dir], eased),
                y: ver === 'v3' ? interpolate(frame, range, [0, -48], eased) : 0,
                scale: interpolate(frame, range, [1.0, 1.06], eased),
                blur: interpolate(frame, range, [0, 6], CLAMP),
            };
        case 'tilt_whip':
            return {
                x: interpolate(frame, range, [0, -82 * dir], eased),
                y: ver === 'v3' ? interpolate(frame, range, [0, -44], eased) : 0,
                rotate: interpolate(frame, range, [0, -3.6 * dir], eased),
                scale: interpolate(frame, range, [1.0, 1.12], eased),
                blur: interpolate(frame, range, [0, 6], CLAMP),
            };
        case 'split_wipe':
            return {
                x: ver === 'v3' ? 0 : interpolate(frame, range, [0, -36 * dir], eased),
                y: ver === 'v3' ? interpolate(frame, range, [0, -36], eased) : 0,
                scale: interpolate(frame, range, [1.0, 1.04], eased),
            };
        case 'iris_pop':
            return {
                scale: interpolate(frame, range, [1.0, ver === 'v2' ? 1.08 : 1.14], eased),
                blur: interpolate(frame, range, [0, 4], CLAMP),
            };
        case 'zoom_flash':
        case 'light_leak':
            return {
                scale: interpolate(frame, range, [1.0, ver === 'v2' ? 1.12 : ver === 'v3' ? 1.05 : 1.08], eased),
                blur: interpolate(frame, range, [0, 4], CLAMP),
            };
        case 'glitch': {
            const amp = interpolate(frame, range, [0, 1], CLAMP);
            return glitchFx(frame, amp * (ver === 'v2' ? 1.18 : ver === 'v3' ? 0.85 : 1));
        }
        case 'blur_zoom':
            return {
                scale: interpolate(frame, range, [1.0, ver === 'v2' ? 1.10 : ver === 'v3' ? 1.05 : 1.18], eased),
                blur: interpolate(frame, range, [0, ver === 'v3' ? 8 : 11], eased),
                brightness: interpolate(frame, range, [1.0, 1.06], CLAMP),
            };
        case 'push_up':
            return {
                y: interpolate(frame, range, [0, (ver === 'v3' ? -185 : -150) * dir], eased),
                scale: interpolate(frame, range, [1.0, ver === 'v3' ? 1.08 : 1.04], eased),
                blur: interpolate(frame, range, [0, 5], CLAMP),
                brightness: interpolate(frame, range, [1.0, 0.9], CLAMP),
            };
        case 'flash_cut': {
            const r: [number, number] = [Math.max(0, safeTotalFrames - Math.max(1, Math.round(0.07 * fps))), safeTotalFrames];
            return { brightness: interpolate(frame, r, [1.0, 1.28], eased) };
        }
        case 'shutter':
            return {
                scale: interpolate(frame, range, [1.0, 1.03], eased),
                brightness: interpolate(frame, range, [1.0, 0.72], eased),
            };
        default:
            return {};
    }
};

// Efek visual pada klip yang sedang MASUK (frame awal klip).
const computeInFx = (
    type: TransitionType,
    frame: number,
    fps: number,
    theme: ThemeDefinition,
    ver: VariantVersion = 'v1'
): Partial<TransitionFx> => {
    const introDuration = Math.min(14, Math.round(0.24 * fps));
    const settle = Math.round(0.12 * fps);
    const easedIntro = { easing: theme.easings.outExpo, extrapolateRight: 'clamp' } as const;
    const dir = ver === 'v2' ? -1 : 1;

    switch (type) {
        case 'whip_pan':
            return {
                x: interpolate(frame, [0, introDuration], [96 * dir, 0], easedIntro),
                y: ver === 'v3' ? interpolate(frame, [0, introDuration], [48, 0], easedIntro) : 0,
                scale: interpolate(frame, [0, introDuration], [1.06, 1.0], easedIntro),
                blur: interpolate(frame, [0, introDuration], [6, 0], easedIntro),
                brightness: interpolate(frame, [0, settle], [1.14, 1.0], easedIntro),
            };
        case 'tilt_whip':
            return {
                x: interpolate(frame, [0, introDuration], [82 * dir, 0], easedIntro),
                y: ver === 'v3' ? interpolate(frame, [0, introDuration], [44, 0], easedIntro) : 0,
                rotate: interpolate(frame, [0, introDuration], [3.6 * dir, 0], easedIntro),
                scale: interpolate(frame, [0, introDuration], [1.14, 1.0], easedIntro),
                blur: interpolate(frame, [0, introDuration], [6, 0], easedIntro),
            };
        case 'split_wipe':
            return {
                x: ver === 'v3' ? 0 : interpolate(frame, [0, introDuration], [38 * dir, 0], easedIntro),
                y: ver === 'v3' ? interpolate(frame, [0, introDuration], [38, 0], easedIntro) : 0,
                scale: interpolate(frame, [0, introDuration], [1.05, 1.0], easedIntro),
                brightness: interpolate(frame, [0, settle], [1.1, 1.0], easedIntro),
            };
        case 'iris_pop': {
            const popSpring = spring({
                fps,
                frame,
                config: { damping: 16, mass: 0.7, stiffness: 220 },
            });
            return {
                scale: interpolate(popSpring, [0, 1], [ver === 'v2' ? 1.15 : 1.08, 1.0], { extrapolateRight: 'clamp' }),
                blur: interpolate(frame, [0, settle], [4, 0], easedIntro),
                brightness: interpolate(frame, [0, settle], [1.12, 1.0], easedIntro),
            };
        }
        case 'zoom_flash':
        case 'light_leak': {
            const settleSpring = spring({
                fps,
                frame,
                config: { damping: 17, mass: 0.75, stiffness: 210 },
            });
            return {
                scale: interpolate(settleSpring, [0, 1], [ver === 'v2' ? 1.13 : ver === 'v3' ? 1.06 : 1.09, 1.0], { extrapolateRight: 'clamp' }),
                blur: interpolate(frame, [0, settle], [5, 0], easedIntro),
                brightness: interpolate(frame, [0, settle], [1.18, 1.0], easedIntro),
            };
        }
        case 'glitch': {
            const amp = 1 - interpolate(frame, [0, introDuration], [0, 1], CLAMP);
            return { ...glitchFx(frame, amp * (ver === 'v2' ? 1.18 : ver === 'v3' ? 0.85 : 1)), brightness: 1 + amp * 0.14 };
        }
        case 'blur_zoom':
            return {
                scale: interpolate(frame, [0, introDuration], [ver === 'v2' ? 1.12 : ver === 'v3' ? 1.06 : 1.18, 1.0], easedIntro),
                blur: interpolate(frame, [0, introDuration], [ver === 'v3' ? 8 : 11, 0], easedIntro),
                brightness: interpolate(frame, [0, introDuration], [1.08, 1.0], easedIntro),
            };
        case 'push_up':
            return {
                y: interpolate(frame, [0, introDuration], [(ver === 'v3' ? 185 : 150) * dir, 0], easedIntro),
                scale: interpolate(frame, [0, introDuration], [ver === 'v3' ? 1.08 : 1.04, 1.0], easedIntro),
                blur: interpolate(frame, [0, introDuration], [5, 0], easedIntro),
                brightness: interpolate(frame, [0, introDuration], [0.92, 1.0], easedIntro),
            };
        case 'flash_cut':
            return {
                scale: interpolate(frame, [0, Math.round(0.1 * fps)], [1.03, 1.0], easedIntro),
                brightness: interpolate(frame, [0, Math.round(0.1 * fps)], [1.34, 1.0], easedIntro),
            };
        case 'shutter':
            return {
                scale: interpolate(frame, [0, introDuration], [1.04, 1.0], easedIntro),
                brightness: interpolate(frame, [0, introDuration], [0.72, 1.0], easedIntro),
            };
        default:
            return {
                scale: interpolate(frame, [0, Math.round(0.1 * fps)], [1.02, 1.0], easedIntro),
                brightness: interpolate(frame, [0, Math.round(0.08 * fps)], [1.08, 1.0], easedIntro),
            };
    }
};

// Glitch dipakai dua arah (keluar: amp naik, masuk: amp turun) dengan pergeseran terkontrol.
const glitchFx = (frame: number, amp: number): Partial<TransitionFx> => ({
    x: (frameNoise(frame) - 0.5) * 2 * amp * 28,
    y: (frameNoise(frame + 91) - 0.5) * amp * 10,
    scale: 1.04 + amp * 0.03 * frameNoise(frame + 53),
    hue: (frameNoise(frame + 37) - 0.5) * amp * 24,
    contrast: 1 + amp * 0.22,
    saturate: 1 + amp * 0.35,
    blur: amp * 1.2,
});

// Gabungkan efek keluar + masuk. Di luar jendelanya masing-masing, hasil interpolate yang
// di-clamp otomatis netral, jadi keduanya aman dihitung setiap frame.
const composeFx = (
    inType: TransitionType | undefined,
    outType: TransitionType | undefined,
    frame: number,
    durationInFrames: number,
    fps: number,
    theme: ThemeDefinition,
    inVer: VariantVersion = 'v1',
    outVer: VariantVersion = inVer
): TransitionFx => {
    const fx: TransitionFx = { scale: 1, x: 0, y: 0, rotate: 0, blur: 0, brightness: 1, hue: 0, contrast: 1, saturate: 1 };
    const merge = (p: Partial<TransitionFx>) => {
        if (p.scale !== undefined) fx.scale *= p.scale;
        if (p.x !== undefined) fx.x += p.x;
        if (p.y !== undefined) fx.y += p.y;
        if (p.rotate !== undefined) fx.rotate += p.rotate;
        if (p.blur !== undefined) fx.blur = Math.max(fx.blur, p.blur);
        if (p.brightness !== undefined) fx.brightness *= p.brightness;
        if (p.hue !== undefined) fx.hue += p.hue;
        if (p.contrast !== undefined) fx.contrast *= p.contrast;
        if (p.saturate !== undefined) fx.saturate *= p.saturate;
    };
    if (outType && outType !== 'none') merge(computeOutFx(outType, frame, durationInFrames, fps, theme, outVer));
    if (inType) merge(computeInFx(inType, frame, fps, theme, inVer));
    return fx;
};

// ==========================================
// LAYER 2: FOOTAGE DENGAN SUBTLE KEN BURNS & TRANSISI DINAMIS
// ==========================================
// ==========================================
// DYNAMIC KEYWORD PUNCH-IN ZOOM HELPER
// ==========================================
const KEYWORD_PUNCH_REGEX = /(\d+|wajib|parah|diskon|promo|hemat|murah|gratis|ampuh|solusi|nyesel|racun|viral|keranjang|habis|terbukti|langsung|praktis|awet|wangi|bersih|glowing|kuat|bebas|cepat|instan|asli|resmi|bpom)/i;

function computeKeywordPunchScale(
    globalFrame: number,
    fps: number,
    voStartFrame: number,
    captions?: Caption[]
): number {
    if (!captions || captions.length === 0 || globalFrame < voStartFrame) {
        return 1.0;
    }
    const currentMs = ((globalFrame - voStartFrame) / fps) * 1000;

    // Pilih kata kunci pemicu dengan jeda minimal 2400ms agar tidak berkedip terlalu rapat
    let lastTriggerMs = -9999;
    for (const c of captions) {
        const cleanWord = (c.text || '').trim();
        if (!cleanWord) continue;
        if (c.startMs - lastTriggerMs < 2400) continue;

        if (KEYWORD_PUNCH_REGEX.test(cleanWord)) {
            lastTriggerMs = c.startMs;
            const elapsed = currentMs - c.startMs;
            const punchDurationMs = 620;
            if (elapsed >= 0 && elapsed <= punchDurationMs) {
                return interpolate(
                    elapsed,
                    [0, 140, 380, punchDurationMs],
                    [1.0, 1.055, 1.05, 1.0],
                    {
                        extrapolateLeft: 'clamp',
                        extrapolateRight: 'clamp',
                    }
                );
            }
        }
    }
    return 1.0;
}

type BeforeAfterConfig = {
    enabled?: boolean;
    targetClipIndex?: number;
    mode?: 'slider_lr' | 'split_tb';
    beforeSrc?: string;
    beforeStartSec?: number;
    beforeLabel?: string;
    afterLabel?: string;
};

const FootageClip: React.FC<{
    clip: ClipItem;
    durationInFrames: number;
    theme: ThemeDefinition;
    isHookClip?: boolean;
    isFirstProductClip?: boolean;
    // Transisi di awal klip ini (dari klip sebelumnya). undefined = tanpa efek masuk, 'none' = cut standar.
    inType?: TransitionType;
    // Transisi di akhir klip ini (ke klip berikutnya). undefined/'none' = tanpa efek keluar.
    outType?: TransitionType;
    transitionVariant?: VariantVersion;
    inVersion?: VariantVersion;
    outVersion?: VariantVersion;
    clipStartFrame?: number;
    voStartFrame?: number;
    captions?: Caption[];
    beforeAfter?: BeforeAfterConfig;
    fitMode?: 'cover' | 'blur_backdrop';
    isCtaClip?: boolean;
}> = ({
    clip,
    durationInFrames,
    theme,
    isHookClip,
    isFirstProductClip,
    inType,
    outType,
    transitionVariant = 'v1',
    inVersion,
    outVersion,
    clipStartFrame = 0,
    voStartFrame = 0,
    captions,
    beforeAfter,
    fitMode,
    isCtaClip,
}) => {
        const frame = useCurrentFrame();
        const { fps } = useVideoConfig();

        // Continuous Ken Burns: Smooth linear push-in / pull-out across the entire clip duration
        // Alternating motion so footage never feels like a static screenshot
        const kenBurnsScale = isHookClip
            ? interpolate(frame, [0, durationInFrames], [1.00, 1.06], {
                extrapolateLeft: 'clamp',
                extrapolateRight: 'clamp',
            })
            : isFirstProductClip
                ? interpolate(frame, [0, durationInFrames], [1.01, 1.065], {
                    extrapolateLeft: 'clamp',
                    extrapolateRight: 'clamp',
                })
                : interpolate(frame, [0, durationInFrames], [1.055, 1.01], {
                    extrapolateLeft: 'clamp',
                    extrapolateRight: 'clamp',
                });

        // Subtle organic vertical drift so the footage breathes continuously
        const driftY = interpolate(
            frame,
            [0, durationInFrames],
            [0, isFirstProductClip ? -14 : 14],
            {
                extrapolateLeft: 'clamp',
                extrapolateRight: 'clamp',
            }
        );

        const fx = composeFx(
            inType,
            outType,
            frame,
            durationInFrames,
            fps,
            theme,
            inVersion ?? transitionVariant,
            outVersion ?? transitionVariant
        );

        // Dynamic Keyword Punch-In Zoom saat kata kunci penting diucapkan oleh Voice Over
        const keywordPunch = computeKeywordPunchScale(
            clipStartFrame + frame,
            fps,
            voStartFrame,
            captions
        );

        // Default: muted: true jika tidak didefinisikan (agar rekaman b-roll produk hening tanpa noise),
        // atau muted: false jika klip memiliki suara penting (seperti klip podcast/YouTube sebagai hook)
        const isMuted = clip.muted !== false;
        const clipVolume = clip.volume ?? (isMuted ? 0 : 1);
        const objectPosition = clip.objectPosition || 'center';

        // Audio Easing & Fade-out untuk klip bersuara (podcast/YouTube hook):
        // Fade-in di 6 frame pertama dan fade-out di 15 frame terakhir (0.25 detik)
        // agar dialog narasumber tidak terputus secara mendadak/kasar saat transisi ke klip produk
        const safeDur = Math.max(4, durationInFrames);
        const fadeInFrames = Math.max(1, Math.min(Math.round(0.1 * fps), 6, Math.floor(safeDur * 0.25)));
        const fadeOutStart = Math.max(fadeInFrames + 1, safeDur - Math.max(1, Math.min(Math.round(0.25 * fps), Math.floor(safeDur * 0.25))));
        const fadeEnd = Math.max(fadeOutStart + 1, safeDur);

        const audioFade = interpolate(
            frame,
            [0, fadeInFrames, fadeOutStart, fadeEnd],
            [0, 1, 1, 0],
            {
                extrapolateLeft: 'clamp',
                extrapolateRight: 'clamp',
            }
        );

        // Sub-segment unmute window (dalam detik absolut video sumber)
        let subSegmentMultiplier = 1;
        if (!isMuted && (clip.unmuteStartSec !== undefined || clip.unmuteEndSec !== undefined)) {
            const currentSourceSec = clip.startSec + frame / fps;
            const winStart = clip.unmuteStartSec ?? clip.startSec;
            const winEnd = clip.unmuteEndSec ?? clip.endSec;
            const fadeSec = 0.15;
            if (winEnd > winStart) {
                if (currentSourceSec < winStart || currentSourceSec > winEnd) {
                    subSegmentMultiplier = 0;
                } else {
                    const fadeIn = Math.min(1, (currentSourceSec - winStart) / fadeSec);
                    const fadeOut = Math.min(1, (winEnd - currentSourceSec) / fadeSec);
                    subSegmentMultiplier = Math.max(0, Math.min(fadeIn, fadeOut));
                }
            }
        }

        // Auto-ducking cerdas: kecilkan suara video asli (0.45x) saat VoiceOver aktif berbicara
        let duckMultiplier = 1;
        if (!isMuted && clip.autoDucking !== false && captions && captions.length > 0) {
            const globalFrame = clipStartFrame + frame;
            const voTimeMs = ((globalFrame - voStartFrame) / fps) * 1000;
            const isVoSpeaking = captions.some(
                (c) => voTimeMs >= c.startMs - 100 && voTimeMs <= c.endMs + 100
            );
            if (isVoSpeaking) {
                duckMultiplier = 0.45;
            }
        }

        const effectiveVolume = isMuted ? 0 : clipVolume * audioFade * subSegmentMultiplier * duckMultiplier;

        const hasBeforeAfter = Boolean(
            beforeAfter?.enabled &&
            !clip.isPlaceholder &&
            clip.src &&
            (beforeAfter.beforeSrc || beforeAfter.beforeStartSec !== undefined)
        );
        const beforeSrc = beforeAfter?.beforeSrc || clip.src;
        const beforeStartSec = beforeAfter?.beforeStartSec ?? 0;
        const clipSpanSec = Math.max(0.5, clip.endSec - clip.startSec);
        const beforeEndSec = beforeStartSec + clipSpanSec;
        const baMode = beforeAfter?.mode || 'slider_lr';
        const beforeLabel = (beforeAfter?.beforeLabel || 'BEFORE').trim();
        const afterLabel = (beforeAfter?.afterLabel || 'AFTER').trim();
        const sliderPct = 50 - 28 * Math.cos((frame / Math.max(1, durationInFrames)) * Math.PI * 1.5);
        const activeFitMode = clip.fitMode || fitMode || 'cover';
        const sliderLabelTop = isCtaClip ? 660 : 985;

        const renderMainVideoElement = (styleOverride?: React.CSSProperties) => (
            <OffthreadVideo
                src={staticFile(clip.src)}
                startFrom={Math.round(clip.startSec * fps)}
                endAt={Math.round(clip.endSec * fps)}
                muted={isMuted}
                volume={effectiveVolume}
                style={{
                    width: '100%',
                    height: '100%',
                    objectFit: 'cover',
                    objectPosition,
                    ...styleOverride,
                }}
            />
        );

        const baLabelStyle: React.CSSProperties = {
            position: 'absolute',
            zIndex: 6,
            padding: '7px 16px',
            borderRadius: 6,
            backgroundColor: 'rgba(19, 19, 18, 0.85)',
            border: '1px solid rgba(236, 232, 222, 0.25)',
            color: '#ece8de',
            fontFamily: theme.fonts.display,
            fontSize: 22,
            fontWeight: 800,
            letterSpacing: '0.08em',
            textTransform: 'uppercase',
            boxShadow: '0 4px 16px rgba(0,0,0,0.45)',
        };

        // Kompensasi overscale otomatis agar translasi (x/y), rotasi, dan radius blur tidak pernah mengekspos celah hitam di tepi frame 1080x1920
        const totalTranslateY = driftY + fx.y;
        const rotRad = (Math.abs(fx.rotate) * Math.PI) / 180;
        const rotCoverScale = rotRad > 0.0001 ? Math.cos(rotRad) + Math.sin(rotRad) * (1920 / 1080) : 1;
        const padScaleX = (2 * (Math.abs(fx.x) + fx.blur * 2.2)) / 1080;
        const padScaleY = (2 * (Math.abs(totalTranslateY) + fx.blur * 2.2)) / 1920;
        const minSafeCoverScale = rotCoverScale + Math.max(padScaleX, padScaleY);
        const finalClipScale = Math.max(minSafeCoverScale, kenBurnsScale * fx.scale * keywordPunch);

        return (
            <AbsoluteFill
                style={{
                    transform: `translate3d(${fx.x}px, ${totalTranslateY}px, 0) rotate(${fx.rotate}deg) scale(${finalClipScale})`,
                    filter: [
                        `brightness(${fx.brightness})`,
                        fx.blur > 0 ? `blur(${fx.blur}px)` : '',
                        fx.hue !== 0 ? `hue-rotate(${fx.hue}deg)` : '',
                        fx.contrast !== 1 ? `contrast(${fx.contrast})` : '',
                        fx.saturate !== 1 ? `saturate(${fx.saturate})` : '',
                    ]
                        .filter(Boolean)
                        .join(' '),
                }}
            >
                {clip.isPlaceholder || !clip.src ? (
                    <div
                        style={{
                            width: '100%',
                            height: '100%',
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            justifyContent: 'center',
                            background: `radial-gradient(circle at 50% 40%, rgba(255, 255, 255, 0.08) 0%, rgba(0, 0, 0, 0.6) 100%), ${theme.colors.bg}`,
                            color: theme.colors.textPrimary,
                            fontFamily: theme.fonts.display,
                            padding: 40,
                            textAlign: 'center',
                        }}
                    >
                        <div style={{ fontSize: 64, marginBottom: 16 }}>🎬</div>
                        <div style={{ fontSize: 24, fontWeight: 700, letterSpacing: '0.05em', textTransform: 'uppercase' }}>
                            Pratinjau Footage Video
                        </div>
                        <div style={{ fontSize: 16, marginTop: 8, opacity: 0.65, fontFamily: theme.fonts.display }}>
                            {clip.src ? `File '${clip.src}' belum diunggah` : 'Placeholder Klip'}
                        </div>
                    </div>
                ) : hasBeforeAfter && baMode === 'split_tb' ? (
                    <AbsoluteFill>
                        <div style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '50%', overflow: 'hidden' }}>
                            <OffthreadVideo
                                src={staticFile(beforeSrc)}
                                startFrom={Math.round(beforeStartSec * fps)}
                                endAt={Math.round(beforeEndSec * fps)}
                                muted
                                volume={0}
                                style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition }}
                            />
                        </div>
                        <div style={{ position: 'absolute', bottom: 0, left: 0, width: '100%', height: '50%', overflow: 'hidden' }}>
                            <OffthreadVideo
                                src={staticFile(clip.src)}
                                startFrom={Math.round(clip.startSec * fps)}
                                endAt={Math.round(clip.endSec * fps)}
                                muted={isMuted}
                                volume={effectiveVolume}
                                style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition }}
                            />
                        </div>
                        <div style={{
                            position: 'absolute', top: '50%', left: 0, width: '100%', height: 4,
                            backgroundColor: '#f2a93b', boxShadow: '0 0 18px rgba(242, 169, 59, 0.8)', zIndex: 5,
                        }} />
                        <div style={{ ...baLabelStyle, top: 130, right: 170 }}>{beforeLabel}</div>
                        <div style={{ ...baLabelStyle, top: 985, right: 170, borderColor: '#f2a93b', color: '#f2a93b' }}>{afterLabel}</div>
                    </AbsoluteFill>
                ) : hasBeforeAfter ? (
                    <AbsoluteFill>
                        <OffthreadVideo
                            src={staticFile(beforeSrc)}
                            startFrom={Math.round(beforeStartSec * fps)}
                            endAt={Math.round(beforeEndSec * fps)}
                            muted
                            volume={0}
                            style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition }}
                        />
                        <AbsoluteFill style={{ clipPath: `inset(0 0 0 ${sliderPct}%)` }}>
                            {renderMainVideoElement()}
                        </AbsoluteFill>
                        <div style={{
                            position: 'absolute', top: 0, bottom: 0, left: `${sliderPct}%`, width: 4,
                            transform: 'translateX(-2px)',
                            backgroundColor: '#f2a93b', boxShadow: '0 0 20px rgba(242, 169, 59, 0.85)', zIndex: 5,
                        }}>
                            <div style={{
                                position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)',
                                width: 38, height: 38, borderRadius: '50%', backgroundColor: '#131312',
                                border: '3px solid #f2a93b', display: 'flex', alignItems: 'center', justifyContent: 'center',
                                color: '#f2a93b', fontSize: 16, fontWeight: 900,
                            }}>
                                ↔
                            </div>
                        </div>
                        <div style={{ ...baLabelStyle, top: sliderLabelTop, left: 48 }}>{beforeLabel}</div>
                        <div style={{ ...baLabelStyle, top: sliderLabelTop, right: 170, borderColor: '#f2a93b', color: '#f2a93b' }}>{afterLabel}</div>
                    </AbsoluteFill>
                ) : activeFitMode === 'blur_backdrop' ? (
                    <AbsoluteFill style={{ backgroundColor: '#0E0E0D' }}>
                        <OffthreadVideo
                            src={staticFile(clip.src)}
                            startFrom={Math.round(clip.startSec * fps)}
                            endAt={Math.round(clip.endSec * fps)}
                            muted
                            volume={0}
                            style={{
                                width: '100%',
                                height: '100%',
                                objectFit: 'cover',
                                objectPosition,
                                filter: 'blur(26px) brightness(0.42)',
                                transform: 'scale(1.12)',
                            }}
                        />
                        <AbsoluteFill
                            style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                padding: '0 24px',
                            }}
                        >
                            {renderMainVideoElement({
                                width: '100%',
                                height: 'auto',
                                maxHeight: '72%',
                                objectFit: 'contain',
                                borderRadius: 20,
                                boxShadow: '0 20px 50px rgba(0, 0, 0, 0.65)',
                            })}
                        </AbsoluteFill>
                    </AbsoluteFill>
                ) : (
                    renderMainVideoElement()
                )}
            </AbsoluteFill>
        );
    };

// ==========================================
// LAYER 2.5: OVERLAY TRANSISI (hook -> produk dan antarklip produk)
// ==========================================
// Durasi overlay dalam detik (0.3s = 18 frame @60fps), puncak tepat di titik cut (0.133s = 8 frame).
const TRANSITION_OVERLAY_SEC = 0.3;
const TRANSITION_PEAK_SEC = 0.1333;
const transitionOverlayFrames = (fps: number) => Math.round(TRANSITION_OVERLAY_SEC * fps);
const transitionPeakFrames = (fps: number) => Math.round(TRANSITION_PEAK_SEC * fps);

const TransitionOverlay: React.FC<{
    theme: ThemeDefinition;
    type: ActiveTransition;
    version?: VariantVersion;
    accentColor?: string;
}> = ({ theme, type, version = 'v1', accentColor }) => {
    const frame = useCurrentFrame();
    const { fps } = useVideoConfig();
    const midPoint = transitionPeakFrames(fps);
    const totalFrames = transitionOverlayFrames(fps);
    const accent = accentColor || theme.colors.accent;
    const indicator = accentColor || theme.colors.indicatorColor;

    // Naik ke puncak di midPoint lalu turun: 0 -> 1 -> 0
    const pulse = interpolate(frame, [0, midPoint, totalFrames], [0, 1, 0], CLAMP);

    if (type === 'split_wipe') {
        const sweep = interpolate(frame, [0, totalFrames], [-12, 112], CLAMP);
        if (version === 'v3') {
            return (
                <AbsoluteFill style={{ pointerEvents: 'none', overflow: 'hidden' }}>
                    <div
                        style={{
                            position: 'absolute',
                            left: 0,
                            right: 0,
                            top: `${sweep}%`,
                            height: 28,
                            marginTop: -14,
                            background: `linear-gradient(180deg, transparent 0%, ${accent} 58%, #FFFFFF 82%, transparent 100%)`,
                            opacity: Math.min(1, pulse * 1.45),
                        }}
                    />
                </AbsoluteFill>
            );
        }
        const angle = version === 'v2' ? -14 : 0;
        return (
            <AbsoluteFill style={{ pointerEvents: 'none', overflow: 'hidden' }}>
                <div
                    style={{
                        position: 'absolute',
                        top: '-22%',
                        bottom: '-22%',
                        left: `${sweep}%`,
                        width: 28,
                        marginLeft: -14,
                        background: `linear-gradient(90deg, transparent 0%, ${accent} 58%, #FFFFFF 82%, transparent 100%)`,
                        transform: `rotate(${angle}deg)`,
                        opacity: Math.min(1, pulse * 1.45),
                    }}
                />
            </AbsoluteFill>
        );
    }

    if (type === 'iris_pop') {
        const radius = interpolate(frame, [0, midPoint, totalFrames], [92, 16, 108], {
            easing: theme.easings.outExpo,
            ...CLAMP,
        });
        const centerY = version === 'v2' ? '38%' : version === 'v3' ? '62%' : '50%';
        return (
            <AbsoluteFill
                style={{
                    pointerEvents: 'none',
                    background: `radial-gradient(circle at 50% ${centerY}, transparent ${radius}%, ${accent} ${radius + 0.9}%, rgba(10, 11, 14, 0.84) ${radius + 6}%)`,
                    opacity: pulse * 0.78,
                }}
            />
        );
    }

    if (type === 'tilt_whip') {
        const dir = version === 'v2' ? -1 : 1;
        const streakX = interpolate(frame, [0, totalFrames], [-115 * dir, 115 * dir], CLAMP);
        const angle = version === 'v3' ? 18 : 12 * dir;
        return (
            <AbsoluteFill style={{ pointerEvents: 'none', overflow: 'hidden' }}>
                <div
                    style={{
                        position: 'absolute',
                        top: '-20%',
                        bottom: '-20%',
                        left: `${streakX}%`,
                        width: '56%',
                        background: `linear-gradient(90deg, transparent 0%, rgba(255, 255, 255, 0.18) 38%, ${accent} 52%, rgba(255, 255, 255, 0.42) 64%, transparent 100%)`,
                        opacity: pulse * 0.56,
                        filter: 'blur(14px)',
                        transform: `rotate(${angle}deg)`,
                    }}
                />
            </AbsoluteFill>
        );
    }

    if (type === 'glitch') {
        const sliceCount = version === 'v2' ? 8 : version === 'v3' ? 4 : 6;
        const bars = Array.from({ length: sliceCount }, (_, i) => {
            const seed = frame * 7 + i * 13;
            return {
                top: frameNoise(seed) * 94,
                height: version === 'v3' ? 4 + frameNoise(seed + 3) * 10 : 1.5 + frameNoise(seed + 3) * 5,
                shift: (frameNoise(seed + 5) - 0.5) * 28,
                visible: frameNoise(seed + 9) > 0.34,
                color: i % 3 === 0 ? accent : i % 3 === 1 ? '#FFFFFF' : 'rgba(239, 68, 68, 0.8)',
            };
        });
        return (
            <AbsoluteFill style={{ pointerEvents: 'none', overflow: 'hidden', mixBlendMode: 'screen' }}>
                {bars.map((b, i) =>
                    b.visible ? (
                        <div
                            key={i}
                            style={{
                                position: 'absolute',
                                left: `${b.shift}%`,
                                width: '100%',
                                top: `${b.top}%`,
                                height: `${b.height}%`,
                                background: b.color,
                                opacity: pulse * 0.32,
                            }}
                        />
                    ) : null
                )}
                <AbsoluteFill style={{ background: '#FFFFFF', opacity: pulse * pulse * 0.08 }} />
            </AbsoluteFill>
        );
    }

    if (type === 'blur_zoom') {
        const vignetteAlpha = version === 'v3' ? 0.34 : 0.46;
        return (
            <AbsoluteFill style={{ pointerEvents: 'none', mixBlendMode: 'screen', overflow: 'hidden' }}>
                <AbsoluteFill
                    style={{
                        background:
                            `radial-gradient(circle at 50% 50%, rgba(255, 253, 248, 0) 38%, rgba(255, 253, 248, 0.34) 82%, ${accent} 135%)`,
                        opacity: pulse * vignetteAlpha,
                    }}
                />
            </AbsoluteFill>
        );
    }

    if (type === 'push_up') {
        const dir = version === 'v2' ? -1 : 1;
        const lineY = interpolate(frame, [0, totalFrames], dir > 0 ? [108, -8] : [-8, 108], CLAMP);
        return (
            <AbsoluteFill style={{ pointerEvents: 'none', overflow: 'hidden' }}>
                <div
                    style={{
                        position: 'absolute',
                        left: 0,
                        right: 0,
                        top: `${lineY}%`,
                        height: 44,
                        marginTop: -22,
                        background: `linear-gradient(180deg, transparent 0%, rgba(255,255,255,0.22) 44%, ${indicator} 50%, rgba(255,255,255,0.22) 56%, transparent 100%)`,
                        opacity: Math.min(1, pulse * 1.35) * 0.58,
                        filter: 'blur(4px)',
                    }}
                />
            </AbsoluteFill>
        );
    }

    if (type === 'flash_cut') {
        const flash =
            version === 'v3'
                ? interpolate(
                    frame,
                    [0, Math.max(1, midPoint - 3), Math.max(2, midPoint - 1), midPoint + 1, midPoint + 4, totalFrames],
                    [0, 0.45, 0.12, 0.58, 0.08, 0],
                    CLAMP
                )
                : interpolate(
                    frame,
                    [0, Math.max(1, midPoint - 2), midPoint, Math.min(totalFrames, midPoint + 3), totalFrames],
                    [0, 0.18, 0.62, 0.14, 0],
                    CLAMP
                );
        const bg =
            version === 'v2'
                ? `radial-gradient(circle at 50% 50%, #FFFDF8 30%, ${accent} 130%)`
                : '#FFFDF8';
        return <AbsoluteFill style={{ pointerEvents: 'none', background: bg, opacity: flash }} />;
    }

    if (type === 'shutter') {
        // Dua bilah rana kamera matte presisi: menutup ke tengah lalu membuka cepat (tanpa neon glow)
        const closing = interpolate(frame, [0, midPoint], [0, 50.5], {
            easing: theme.easings.inCubic,
            ...CLAMP,
        });
        const opening = interpolate(frame, [midPoint, totalFrames], [50.5, 0], {
            easing: theme.easings.outExpo,
            ...CLAMP,
        });
        const h = frame < midPoint ? closing : opening;
        const hairline = h > 1 ? `1.5px solid ${indicator}` : 'none';

        if (version === 'v2') {
            return (
                <AbsoluteFill style={{ pointerEvents: 'none', overflow: 'hidden' }}>
                    <div
                        style={{
                            position: 'absolute',
                            top: 0,
                            bottom: 0,
                            left: 0,
                            width: `${h}%`,
                            background: '#0A0A0C',
                            borderRight: hairline,
                        }}
                    />
                    <div
                        style={{
                            position: 'absolute',
                            top: 0,
                            bottom: 0,
                            right: 0,
                            width: `${h}%`,
                            background: '#0A0A0C',
                            borderLeft: hairline,
                        }}
                    />
                </AbsoluteFill>
            );
        }

        return (
            <AbsoluteFill
                style={{
                    pointerEvents: 'none',
                    overflow: 'hidden',
                    transform: version === 'v3' ? 'rotate(-10deg) scale(1.22)' : undefined,
                }}
            >
                <div
                    style={{
                        position: 'absolute',
                        top: 0,
                        left: 0,
                        right: 0,
                        height: `${h}%`,
                        background: '#0A0A0C',
                        borderBottom: hairline,
                    }}
                />
                <div
                    style={{
                        position: 'absolute',
                        bottom: 0,
                        left: 0,
                        right: 0,
                        height: `${h}%`,
                        background: '#0A0A0C',
                        borderTop: hairline,
                    }}
                />
            </AbsoluteFill>
        );
    }

    if (type === 'whip_pan') {
        const dir = version === 'v2' ? -1 : 1;
        const streakX = interpolate(frame, [0, totalFrames], [-115 * dir, 115 * dir], CLAMP);
        const streakOpacity = interpolate(frame, [0, midPoint, totalFrames], [0, 0.55, 0], CLAMP);
        const tiltDeg = version === 'v3' ? -9 : 0;

        return (
            <AbsoluteFill style={{ pointerEvents: 'none', overflow: 'hidden' }}>
                <div
                    style={{
                        position: 'absolute',
                        top: '-12%',
                        bottom: '-12%',
                        left: `${streakX}%`,
                        width: '55%',
                        background: `linear-gradient(90deg, transparent 0%, rgba(255, 255, 255, 0.16) 34%, ${indicator} 50%, rgba(255, 255, 255, 0.36) 62%, transparent 100%)`,
                        opacity: streakOpacity,
                        filter: 'blur(14px)',
                        transform: `skewX(${-14 * dir}deg) rotate(${tiltDeg}deg)`,
                    }}
                />
            </AbsoluteFill>
        );
    }

    if (type === 'light_leak') {
        const leakOpacity = interpolate(frame, [0, midPoint, totalFrames], [0, 0.52, 0], CLAMP);
        const leakScale = interpolate(frame, [0, totalFrames], [0.86, 1.28], CLAMP);
        const originPos =
            version === 'v2' ? '78% 26%' : version === 'v3' ? '74% 76%' : '24% 28%';

        return (
            <AbsoluteFill style={{ pointerEvents: 'none', mixBlendMode: 'screen' }}>
                <div
                    style={{
                        position: 'absolute',
                        top: '-18%',
                        left: '-18%',
                        width: '136%',
                        height: '136%',
                        background: `radial-gradient(ellipse at ${originPos}, rgba(255, 252, 245, 0.92) 0%, ${accent} 34%, rgba(255, 206, 138, 0.32) 56%, transparent 74%)`,
                        opacity: leakOpacity,
                        transform: `scale(${leakScale})`,
                        filter: 'blur(28px)',
                    }}
                />
            </AbsoluteFill>
        );
    }

    // Default: 'zoom_flash' (Optical Exposure Bloom bersih tanpa garis laser di tengah wajah/produk)
    const flashOpacity = interpolate(
        frame,
        [0, Math.max(1, midPoint - 2), midPoint, Math.min(totalFrames, midPoint + 3), totalFrames],
        [0, 0.22, 0.58, 0.24, 0],
        CLAMP
    );
    const flareScale = interpolate(frame, [0, midPoint, totalFrames], [0.75, 1.12, 1.32], CLAMP);
    const focalPoint =
        version === 'v2' ? '32% 30%' : version === 'v3' ? '50% 68%' : '50% 46%';

    return (
        <AbsoluteFill style={{ pointerEvents: 'none', mixBlendMode: 'screen' }}>
            <div
                style={{
                    position: 'absolute',
                    inset: '-10%',
                    background: `radial-gradient(circle at ${focalPoint}, #FFFDF8 0%, rgba(255, 253, 248, 0.72) 26%, ${accent} 58%, transparent 78%)`,
                    opacity: flashOpacity,
                    transform: `scale(${flareScale})`,
                    filter: 'blur(24px)',
                }}
            />
        </AbsoluteFill>
    );
};

// ==========================================
// ==========================================
// LAYER 3: STAGGERED KINETIC TYPOGRAPHY (Anti AI-Slop / Human Art Direction)
// Mendukung 4 gaya desain elegan & proporsional:
// 1. "unified_glass"    : Apple / visionOS single frosted glass card (terpadu, rapi, mewah)
// 2. "editorial_minimal": Two-tier clean editorial cards (proporsional, harmonis)
// 3. "creator_aesthetic": Authentic vlog subtitle (teks putih bersih, bayangan difusi lembut)
// 4. "clean_capsule"    : Dynamic modern pill capsule (ringkas, modern, menyisakan ruang footage)
// 5. "tiktok_native_ugc": TikTok / CapCut native subtitle (teks putih + highlight kuning stabilo FYP)
// 6. "top_banner_promo" : Promo flash sale banner strip di atas (mengunci FOMO & hemat ruang layar)
// ==========================================
// Outline gelap 8 arah + bayangan lembut untuk teks berwarna aksen (lime, kuning, putih).
// Tanpa ini teks aksen hanya ditopang bayangan dan kontrasnya lemah di footage terang.
const outlineShadow = (px: number, color = 'rgba(0, 0, 0, 0.85)'): string =>
    [
        [-px, 0],
        [px, 0],
        [0, -px],
        [0, px],
        [-px, -px],
        [px, -px],
        [-px, px],
        [px, px],
    ]
        .map(([x, y]) => `${x}px ${y}px 0 ${color}`)
        .join(', ');

const HIGHLIGHT_SHADOW = `${outlineShadow(2.5)}, 0 4px 20px rgba(0, 0, 0, 0.65)`;

// Hierarki teks: baris pertama sengaja lebih kecil agar mata jatuh ke baris sorotan.
const LINE1_SIZE = 40;
const HIGHLIGHT_SIZE_HOOK = 62;
const HIGHLIGHT_SIZE_SOLUTION = 56;

// Caption naik sekian px pada babak CTA agar berada di atas kartu CTA & tombol Keranjang Kuning.
const CAPTION_LIFT_IN_CTA = 280;

type CardStyleMode =
    | 'unified_glass'
    | 'editorial_minimal'
    | 'creator_aesthetic'
    | 'clean_capsule'
    | 'tiktok_native_ugc'
    | 'top_banner_promo';

const resolveStyleMode = (raw?: string): CardStyleMode => {
    const s = (raw || 'unified_glass').toLowerCase().trim();
    if (s === 'tiktok_native_ugc' || s === 'tiktok_ugc' || s === 'capcut' || s === 'ugc_yellow' || s === 'yellow_tag') {
        return 'tiktok_native_ugc';
    }
    if (s === 'top_banner_promo' || s === 'top_banner' || s === 'banner_promo' || s === 'flash_banner' || s === 'promo_strip') {
        return 'top_banner_promo';
    }
    if (s === 'creator_aesthetic' || s === 'ugc_native' || s === 'ugc' || s === 'vlog') {
        return 'creator_aesthetic';
    }
    if (s === 'editorial_minimal' || s === 'editorial' || s === 'classic' || s === 'layout_shift') {
        return 'editorial_minimal';
    }
    if (s === 'clean_capsule' || s === 'capsule' || s === 'marker' || s === 'sticker_tilt' || s === 'center_hook') {
        return 'clean_capsule';
    }
    return 'unified_glass';
};

const EditorialHeadline: React.FC<{
    badge?: string;
    line1: string;
    highlightLine: string;
    durationInFrames: number;
    variant: 'hook' | 'solution';
    theme: ThemeDefinition;
    cardStyle?: string;
    hookVariant?: VariantVersion;
    badgeStyle?: string;
    urgencyTag?: string;
}> = ({
    badge,
    line1,
    highlightLine,
    durationInFrames,
    variant,
    theme,
    cardStyle = 'unified_glass',
    hookVariant,
    badgeStyle,
    urgencyTag,
}) => {
        const frame = useCurrentFrame();
        const { fps } = useVideoConfig();

        // Layout baru ditangani komponen tersendiri (HookLayouts.tsx). Gaya lama jatuh ke bawah.
        const hookSelection = resolveHookSelection(cardStyle);
        if (hookSelection) {
            return (
                <HeadlineLayout
                    layout={hookSelection.layout}
                    hookVariant={resolveVariantVersion(hookVariant || hookSelection.impliedVersion, 'v1')}
                    badge={badge}
                    line1={line1}
                    highlightLine={highlightLine}
                    durationInFrames={durationInFrames}
                    variant={variant}
                    theme={theme}
                    urgencyTag={urgencyTag}
                />
            );
        }

        const mode = resolveStyleMode(cardStyle);
        const badgeVariant = resolveBadgeVariant(
            badgeStyle,
            variant === 'hook' ? 'sticker' : 'glass'
        );

        const staggerStep = Math.round(0.05 * fps);
        const exitStart = durationInFrames - Math.round(0.22 * fps);

        // Fast Exit
        const exitProgress = interpolate(
            frame,
            [exitStart, durationInFrames],
            [0, 1],
            {
                easing: theme.easings.inCubic,
                extrapolateLeft: 'clamp',
                extrapolateRight: 'clamp',
            }
        );

        // Idle breathing halus (2.5px)
        const breatheY = Math.sin(frame / (fps * 0.5)) * 2.5;

        const isHook = variant === 'hook';
        const highlightSize = isHook ? HIGHLIGHT_SIZE_HOOK : HIGHLIGHT_SIZE_SOLUTION;

        // Staggered Entrance: Memberi jeda waktu agar penonton menangkap visual footage terlebih dahulu
        // Di Babak Hook: jeda 4 frame (~0.06s) agar pattern interrupt footage terlihat pertama
        // Di Babak Demo/Spec: jeda 12 frame (~0.20s) agar aksi produk dinikmati sebelum teks muncul
        const cardEntranceDelay = isHook ? Math.round(0.06 * fps) : Math.round(0.18 * fps);

        // Entrance untuk Badge
        const badgeSpring = spring({
            fps,
            frame: frame - cardEntranceDelay,
            config: theme.springs.pill,
        });

        const words = line1.split(' ');

        // Entrance untuk Baris Highlight
        const highlightDelay = cardEntranceDelay + Math.round(0.08 * fps) + words.length * staggerStep;
        const highlightSpring = spring({
            fps,
            frame: frame - highlightDelay,
            config: theme.springs.snappy,
        });

        const highlightY = interpolate(highlightSpring, [0, 1], [24, 0], {
            extrapolateRight: 'clamp',
        });
        const highlightScale = interpolate(highlightSpring, [0, 1], [0.94, 1], {
            extrapolateRight: 'clamp',
        });

        // ==========================================
        // STYLE: TOP BANNER PROMO (Flash Sale Strip + Clean Floating Text)
        // ==========================================
        if (mode === 'top_banner_promo') {
            return (
                <div
                    style={{
                        position: 'absolute',
                        top: 135,
                        left: 48,
                        right: 48,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 16,
                        transform: `translateY(${breatheY - exitProgress * 28}px) scale(${1 - exitProgress * 0.05})`,
                        opacity: 1 - exitProgress,
                    }}
                >
                    {/* Top Strip Banner */}
                    <div
                        style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            background: 'linear-gradient(90deg, #FF0050 0%, #FF2E54 50%, #FF6B00 100%)',
                            borderRadius: 18,
                            padding: '12px 24px',
                            boxShadow: '0 12px 32px rgba(255, 0, 80, 0.38), 0 2px 8px rgba(0, 0, 0, 0.3)',
                            opacity: badgeSpring,
                            transform: `translateY(${(1 - badgeSpring) * 16}px) scale(${0.92 + badgeSpring * 0.08})`,
                        }}
                    >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                            <span style={{ fontSize: 24 }}>⚡</span>
                            <span
                                style={{
                                    fontFamily: theme.fonts.display,
                                    fontSize: 24,
                                    fontWeight: 900,
                                    letterSpacing: 1.2,
                                    color: '#FFFFFF',
                                    textTransform: 'uppercase',
                                }}
                            >
                                {badge || 'CEK KERANJANG KUNING'}
                            </span>
                        </div>
                        {urgencyTag ? (
                            <span
                                style={{
                                    backgroundColor: 'rgba(0, 0, 0, 0.35)',
                                    color: '#FFE600',
                                    fontFamily: theme.fonts.mono,
                                    fontSize: 18,
                                    fontWeight: 800,
                                    padding: '4px 14px',
                                    borderRadius: 999,
                                    letterSpacing: 0.5,
                                    textTransform: 'uppercase',
                                }}
                            >
                                {urgencyTag}
                            </span>
                        ) : null}
                    </div>

                    {/* Floating Text (Tanpa background box yang menutupi video) */}
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px 12px' }}>
                        {words.map((word, i) => {
                            const delay = Math.round(0.04 * fps) + i * staggerStep;
                            const p = spring({
                                fps,
                                frame: frame - delay,
                                config: theme.springs.smooth,
                            });
                            const y = interpolate(p, [0, 1], [18, 0], { extrapolateRight: 'clamp' });

                            return (
                                <span
                                    key={i}
                                    style={{
                                        display: 'inline-block',
                                        fontFamily: theme.fonts.display,
                                        fontSize: LINE1_SIZE,
                                        fontWeight: 800,
                                        letterSpacing: -0.8,
                                        lineHeight: 1.22,
                                        color: '#FFFFFF',
                                        textShadow:
                                            '0 2px 10px rgba(0, 0, 0, 0.95), 0 4px 24px rgba(0, 0, 0, 0.85)',
                                        opacity: p,
                                        transform: `translateY(${y}px)`,
                                    }}
                                >
                                    {word}
                                </span>
                            );
                        })}
                    </div>

                    <div
                        style={{
                            opacity: highlightSpring,
                            transform: `translateY(${highlightY}px) scale(${highlightScale})`,
                            marginTop: 2,
                        }}
                    >
                        <span
                            style={{
                                fontFamily: theme.fonts.display,
                                fontSize: highlightSize,
                                fontWeight: 900,
                                letterSpacing: -1.0,
                                lineHeight: 1.12,
                                display: 'inline-block',
                                color: isHook ? theme.colors.accent : (theme.colors.indicatorColor || theme.colors.accent),
                                textShadow: HIGHLIGHT_SHADOW,
                            }}
                        >
                            {highlightLine}
                        </span>
                    </div>
                </div>
            );
        }

        // ==========================================
        // STYLE: TIKTOK NATIVE UGC (CapCut Style / Highlight Kuning Stabilo)
        // ==========================================
        if (mode === 'tiktok_native_ugc') {
            return (
                <div
                    style={{
                        position: 'absolute',
                        top: 200,
                        left: 56,
                        right: 56,
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'flex-start',
                        gap: 12,
                        transform: `translateY(${breatheY - exitProgress * 28}px) scale(${1 - exitProgress * 0.05})`,
                        opacity: 1 - exitProgress,
                    }}
                >
                    {badge ? (
                        <HookBadge
                            text={badge}
                            variant={badgeVariant}
                            theme={theme}
                            delayFrames={cardEntranceDelay}
                        />
                    ) : null}

                    {/* Floating Text (Tanpa background box yang menutupi video) */}
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px 12px' }}>
                        {words.map((word, i) => {
                            const delay = Math.round(0.04 * fps) + i * staggerStep;
                            const p = spring({
                                fps,
                                frame: frame - delay,
                                config: theme.springs.smooth,
                            });
                            const y = interpolate(p, [0, 1], [18, 0], { extrapolateRight: 'clamp' });

                            return (
                                <span
                                    key={i}
                                    style={{
                                        display: 'inline-block',
                                        fontFamily: theme.fonts.display,
                                        fontSize: LINE1_SIZE,
                                        fontWeight: 800,
                                        letterSpacing: -0.8,
                                        lineHeight: 1.22,
                                        color: '#FFFFFF',
                                        textShadow:
                                            '0 2px 10px rgba(0, 0, 0, 0.95), 0 4px 24px rgba(0, 0, 0, 0.85)',
                                        opacity: p,
                                        transform: `translateY(${y}px)`,
                                    }}
                                >
                                    {word}
                                </span>
                            );
                        })}
                    </div>

                    <div
                        style={{
                            opacity: highlightSpring,
                            transform: `translateY(${highlightY}px) scale(${highlightScale})`,
                            marginTop: 4,
                        }}
                    >
                        <span
                            style={{
                                fontFamily: theme.fonts.display,
                                fontSize: highlightSize,
                                fontWeight: 900,
                                letterSpacing: -0.8,
                                lineHeight: 1.15,
                                display: 'inline-block',
                                backgroundColor: '#FFE600',
                                color: '#000000',
                                padding: '6px 18px',
                                borderRadius: 8,
                                boxShadow: '0 8px 24px rgba(0, 0, 0, 0.45), 0 2px 6px rgba(0, 0, 0, 0.3)',
                            }}
                        >
                            {highlightLine}
                        </span>
                    </div>
                </div>
            );
        }

        // ==========================================
        // ALL OTHER STYLES (Unified, Editorial, Creator, Capsule):
        // FULL FLOATING TYPOGRAPHY: Tanpa background box / border lebar yang menutupi video!
        // Teks putih tajam berbayangan pekat + baris highlight warna aksen berkilau
        // ==========================================
        return (
            <div
                style={{
                    position: 'absolute',
                    top: 200,
                    left: 56,
                    right: 56,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'flex-start',
                    gap: 12,
                    transform: `translateY(${breatheY - exitProgress * 28}px) scale(${1 - exitProgress * 0.05})`,
                    opacity: 1 - exitProgress,
                }}
            >
                {badge ? (
                    <HookBadge
                        text={badge}
                        variant={badgeVariant}
                        theme={theme}
                        delayFrames={cardEntranceDelay}
                    />
                ) : null}

                {/* Staggered Floating Line 1 (Putih bersih dengan bayangan tajam, 100% terbaca di atas video) */}
                <div
                    style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        gap: '6px 12px',
                    }}
                >
                    {words.map((word, i) => {
                        const delay = Math.round(0.04 * fps) + i * staggerStep;
                        const p = spring({
                            fps,
                            frame: frame - delay,
                            config: theme.springs.smooth,
                        });
                        const y = interpolate(p, [0, 1], [20, 0], { extrapolateRight: 'clamp' });

                        return (
                            <span
                                key={i}
                                style={{
                                    display: 'inline-block',
                                    fontFamily: theme.fonts.display,
                                    fontSize: LINE1_SIZE,
                                    fontWeight: 800,
                                    letterSpacing: -0.8,
                                    lineHeight: 1.25,
                                    color: '#FFFFFF',
                                    textShadow:
                                        '0 2px 10px rgba(0, 0, 0, 0.95), 0 4px 24px rgba(0, 0, 0, 0.85)',
                                    opacity: p,
                                    transform: `translateY(${y}px)`,
                                }}
                            >
                                {word}
                            </span>
                        );
                    })}
                </div>

                {/* Floating Highlight Line (Aksen warna tema bersinar, tanpa kotak latar padat yang menutupi video) */}
                <div
                    style={{
                        opacity: highlightSpring,
                        transform: `translateY(${highlightY}px) scale(${highlightScale})`,
                        marginTop: 2,
                    }}
                >
                    <span
                        style={{
                            fontFamily: theme.fonts.display,
                            fontSize: highlightSize,
                            fontWeight: 900,
                            letterSpacing: -1.4,
                            lineHeight: 1.12,
                            display: 'inline-block',
                            color: isHook ? theme.colors.accent : (theme.colors.indicatorColor || theme.colors.accent),
                            textShadow: HIGHLIGHT_SHADOW,
                        }}
                    >
                        {highlightLine}
                    </span>
                </div>
            </div>
        );
    };

// ==========================================
// EDITORIAL LOWER-THIRD CTA (Multi-Platform: TikTok & IG Reels Keranjang Belanja)
// ==========================================
const EditorialCTA: React.FC<{
    text: string;
    label?: string;
    durationInFrames: number;
    theme: ThemeDefinition;
    palette?: Palette;
    cardStyle?: string;
    platform?: 'universal' | 'tiktok' | 'instagram';
}> = ({ text, label, durationInFrames, theme, palette, cardStyle, platform = 'universal' }) => {
    const frame = useCurrentFrame();
    const { fps } = useVideoConfig();

    const enter = spring({
        fps,
        frame,
        config: theme.springs.snappy,
    });

    const exitStart = durationInFrames - Math.round(0.2 * fps);
    const exit = interpolate(frame, [exitStart, durationInFrames], [0, 1], {
        easing: theme.easings.inCubic,
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
    });

    const y = interpolate(enter, [0, 1], [45, 0]);

    const resolvedCard = resolveHookSelection(cardStyle)?.layout ?? cardStyle;

    const defaultSubLabel = 'KLIK IKON DI BAWAH';

    let ctaTitle = text;
    let ctaSub = label || defaultSubLabel;

    if (platform === 'instagram') {
        ctaTitle = ctaTitle.replace(/keranjang\s+kuning/gi, 'Keranjang Belanja');
        ctaSub = ctaSub.replace(/keranjang\s+kuning/gi, 'Keranjang Belanja');
    } else if (platform === 'universal') {
        ctaTitle = ctaTitle.replace(/keranjang\s+kuning/gi, 'Keranjang');
        ctaSub = ctaSub.replace(/keranjang\s+kuning/gi, 'Keranjang');
    }

    const ctaAccent = palette?.accent ?? theme.colors.accent;
    const ctaAccentText = palette?.accentInk ?? theme.colors.accentText;
    const ctaAlert = palette?.alert ?? (platform === 'instagram' ? '#DD2A7B' : '#DC2626');

    let cardContent: React.ReactNode;

    if (resolvedCard === 'sticky_note') {
        // Gaya Catatan Tempel Fisik
        cardContent = (
            <div
                style={{
                    position: 'relative',
                    backgroundColor: '#FEF08A',
                    color: '#18181B',
                    padding: '28px 34px',
                    borderRadius: 6,
                    transform: 'rotate(-1.2deg)',
                    boxShadow: '0 18px 36px rgba(0,0,0,0.42), 0 3px 8px rgba(0,0,0,0.2)',
                    maxWidth: 860,
                }}
            >
                {/* Selotip atas */}
                <div
                    style={{
                        position: 'absolute',
                        top: -15,
                        left: '38%',
                        width: 140,
                        height: 32,
                        backgroundColor: 'rgba(255,255,255,0.58)',
                        transform: 'rotate(1.8deg)',
                        boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
                    }}
                />
                <div
                    style={{
                        fontFamily: FONT.hand,
                        fontSize: 34,
                        fontWeight: 700,
                        color: ctaAlert,
                        marginBottom: 4,
                    }}
                >
                    {ctaSub}
                </div>
                <div
                    style={{
                        fontFamily: FONT.grotesk,
                        fontSize: 44,
                        fontWeight: 800,
                        letterSpacing: -1,
                        lineHeight: 1.12,
                        color: '#111827',
                    }}
                >
                    {ctaTitle}
                </div>
            </div>
        );
    } else if (resolvedCard === 'receipt') {
        // Gaya Struk Thermal Belanja
        cardContent = (
            <div
                style={{
                    backgroundColor: '#FAF8F3',
                    color: '#111111',
                    padding: '22px 28px',
                    borderRadius: 4,
                    borderTop: '4px dashed #111111',
                    borderBottom: '4px dashed #111111',
                    boxShadow: '0 18px 40px rgba(0,0,0,0.48)',
                    maxWidth: 860,
                }}
            >
                <div
                    style={{
                        fontFamily: FONT.mono,
                        fontSize: 20,
                        fontWeight: 500,
                        letterSpacing: 1.5,
                        color: '#52525B',
                        marginBottom: 8,
                        textTransform: 'uppercase',
                    }}
                >
                    *** {ctaSub} ***
                </div>
                <div
                    style={{
                        backgroundColor: '#111111',
                        color: '#FAF8F3',
                        padding: '14px 20px',
                        fontFamily: FONT.grotesk,
                        fontSize: 40,
                        fontWeight: 800,
                        letterSpacing: -0.8,
                        lineHeight: 1.15,
                    }}
                >
                    {ctaTitle}
                </div>
            </div>
        );
    } else if (resolvedCard === 'label_tape') {
        // Gaya Pita Emboss Dymo
        cardContent = (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 8 }}>
                <div
                    style={{
                        backgroundColor: ctaAccent,
                        color: ctaAccentText,
                        padding: '6px 16px',
                        fontFamily: FONT.mono,
                        fontSize: 20,
                        fontWeight: 700,
                        letterSpacing: 2,
                        textTransform: 'uppercase',
                        transform: 'rotate(-0.8deg)',
                        boxShadow: '0 6px 16px rgba(0,0,0,0.35)',
                    }}
                >
                    {ctaSub}
                </div>
                <div
                    style={{
                        backgroundColor: '#111215',
                        color: '#FFFFFF',
                        padding: '18px 28px',
                        border: `1.5px solid ${ctaAccent}`,
                        fontFamily: FONT.grotesk,
                        fontSize: 42,
                        fontWeight: 800,
                        letterSpacing: -0.8,
                        lineHeight: 1.15,
                        boxShadow: '0 14px 32px rgba(0,0,0,0.55)',
                    }}
                >
                    {ctaTitle}
                </div>
            </div>
        );
    } else if (resolvedCard === 'quiet_serif') {
        // Gaya Editorial Luxury Serif
        cardContent = (
            <div
                style={{
                    backgroundColor: 'rgba(12, 12, 16, 0.84)',
                    borderTop: `2.5px solid ${ctaAccent}`,
                    padding: '24px 32px',
                    borderRadius: 12,
                    boxShadow: '0 18px 42px rgba(0,0,0,0.5)',
                    maxWidth: 850,
                }}
            >
                <div
                    style={{
                        fontFamily: FONT.grotesk,
                        fontSize: 19,
                        fontWeight: 600,
                        letterSpacing: 2.5,
                        color: ctaAccent,
                        textTransform: 'uppercase',
                        marginBottom: 6,
                    }}
                >
                    {ctaSub}
                </div>
                <div
                    style={{
                        fontFamily: FONT.serifItalic,
                        fontSize: 52,
                        fontStyle: 'italic',
                        color: '#FFFFFF',
                        lineHeight: 1.08,
                    }}
                >
                    {ctaTitle}
                </div>
            </div>
        );
    } else {
        // Default / Chat Thread / Type Stack / Web-Aligned Flat Card (tanpa panah ganda; satu panah di pointer bawah)
        cardContent = (
            <div
                style={{
                    background: 'rgba(19, 19, 18, 0.92)',
                    border: `1.5px solid ${ctaAccent}`,
                    borderLeft: `6px solid ${ctaAccent}`,
                    borderRadius: 14,
                    padding: '18px 26px',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'flex-start',
                    gap: 8,
                    maxWidth: 850,
                    boxShadow: '0 18px 40px rgba(0, 0, 0, 0.55)',
                }}
            >
                <span
                    style={{
                        fontFamily: FONT.mono,
                        fontSize: 18,
                        fontWeight: 700,
                        letterSpacing: 1.8,
                        color: ctaAccent,
                        textTransform: 'uppercase',
                    }}
                >
                    {ctaSub}
                </span>
                <span
                    style={{
                        fontFamily: FONT.grotesk,
                        fontSize: 40,
                        fontWeight: 800,
                        letterSpacing: -0.8,
                        color: '#FFFFFF',
                        lineHeight: 1.15,
                    }}
                >
                    {ctaTitle}
                </span>
            </div>
        );
    }

    return (
        <div
            style={{
                position: 'absolute',
                bottom: 340,
                left: 56,
                right: 170,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'flex-start',
                opacity: enter * (1 - exit),
                transform: `translateY(${y + exit * 30}px) scale(${0.95 + enter * 0.05})`,
            }}
        >
            {cardContent}
        </div>
    );
};

// ==========================================
// MAIN COMPOSITION (5-LAYER STACK)
// ==========================================
export const AffiliateVideo: React.FC<AffiliateProps> = ({
    preset: presetKey,
    presetVariant,
    themeStyle: themeStyleProp,
    cardStyle: cardStyleProp,
    hookVariant: hookVariantProp,
    captionStyle: captionStyleProp,
    captionVariant: captionVariantProp,
    badgeStyle: badgeStyleProp,
    showProgressBar,
    fitMode,
    productHeadlineMaxSec,
    enableSfx,
    sfxPreset,
    ctaSound,
    cardSfx,
    sfxVolume,
    showSafeZoneGuide,
    watermarkText,
    showWatermark,
    watermarkOpacity,
    palette: paletteProp,
    hookStyle: hookStyleProp,
    subtitleStyle: subtitleStyleProp,
    watermarkPosition,
    bgmTrack,
    bgmVolume,
    unmuteHook,
    hookVolume,
    showHookHeadline,
    karaokeHighlight,
    hookTransition: hookTransitionProp,
    clipTransition: clipTransitionProp,
    transitionVariant: transitionVariantProp,
    hookSubtitle,
    hookSubtitles,
    hookCaptions,
    voiceOver,
    voiceOverVolume,
    voiceOverDelaySec,
    voiceOverCaptions,
    badgeText,
    demoBadge,
    specBadge,
    hookLine1,
    hookHighlight,
    demoLine1,
    demoHighlight,
    specLine1,
    specHighlight,
    ctaText,
    ctaLabel,
    urgencyTag,
    ctaPlatform = 'universal',
    clips,
    beforeAfter,
    socialProofText,
    renderMode,
    coverTemplate,
    coverTitle,
    coverSubtitle,
    coverBadge,
    coverImage,
    coverClipIndex,
    coverFrameSec,
    coverFocus,
    coverEmbed,
    coverEmbedSec,
}) => {
    const { fps } = useVideoConfig();
    // Preset mengisi yang kosong; field eksplisit selalu menang.
    const preset = resolvePreset(presetKey, presetVariant);
    const flatStylePreset = presetKey && presetKey in STYLE_PRESETS ? STYLE_PRESETS[presetKey as keyof typeof STYLE_PRESETS] : null;

    const MULTI_CAPTION_KEYS = [
        'outline_pop', 'marker_sweep', 'reveal', 'plate',
        'pill_sparkle', 'pill_pop', 'bang_pill', 'under_draw', 'underline', 'bang_under',
        'dim_focus', 'dim_to_full', 'blur_in', 'kinetic_reveal',
        'paper_ink', 'light_plate', 'frosted_chip', 'capsule_plate',
        'kinetic_bounce', 'bounce_pop', 'dot_pop',
    ];
    const normCardProp = (cardStyleProp || '').toLowerCase().trim().replace(/[-\s]/g, '_');
    const hasExplicitMultiHook = Boolean(
        normCardProp &&
        resolveHookSelection(normCardProp) !== null &&
        !(normCardProp in HookStyles)
    );
    const useNewHook = Boolean(
        (hookStyleProp && hookStyleProp in HookStyles && !hasExplicitMultiHook) ||
        (cardStyleProp && cardStyleProp in HookStyles) ||
        (preset?.hookStyle && preset.hookStyle in HookStyles && !cardStyleProp) ||
        (flatStylePreset && !cardStyleProp)
    );
    const finalHookStyle: HookStyleName = (
        (hookStyleProp && hookStyleProp in HookStyles ? (hookStyleProp as HookStyleName) : null) ||
        (cardStyleProp && cardStyleProp in HookStyles ? (cardStyleProp as HookStyleName) : null) ||
        (preset?.hookStyle && preset.hookStyle in HookStyles ? (preset.hookStyle as HookStyleName) : null) ||
        flatStylePreset?.hookStyle ||
        DEFAULT_PRESET.hookStyle
    );

    const normCapProp = (captionStyleProp || '').toLowerCase().trim().replace(/[-\s]/g, '_');
    const hasExplicitMultiCaption = Boolean(
        normCapProp &&
        MULTI_CAPTION_KEYS.indexOf(normCapProp) !== -1 &&
        !(normCapProp in SubtitleStyles)
    );
    const useNewSubtitle = Boolean(
        (subtitleStyleProp && subtitleStyleProp in SubtitleStyles && !hasExplicitMultiCaption) ||
        (captionStyleProp && captionStyleProp in SubtitleStyles) ||
        (preset?.subtitleStyle && preset.subtitleStyle in SubtitleStyles && !captionStyleProp) ||
        (flatStylePreset && !captionStyleProp)
    );
    const finalSubtitleStyle: SubtitleStyleName = (
        (subtitleStyleProp && subtitleStyleProp in SubtitleStyles ? (subtitleStyleProp as SubtitleStyleName) : null) ||
        (captionStyleProp && captionStyleProp in SubtitleStyles ? (captionStyleProp as SubtitleStyleName) : null) ||
        (preset?.subtitleStyle && preset.subtitleStyle in SubtitleStyles ? (preset.subtitleStyle as SubtitleStyleName) : null) ||
        flatStylePreset?.subtitleStyle ||
        DEFAULT_PRESET.subtitleStyle
    );

    const finalPaletteName: PaletteName = (
        (paletteProp && paletteProp in PALETTES ? (paletteProp as PaletteName) : null) ||
        (themeStyleProp && themeStyleProp in PALETTES ? (themeStyleProp as PaletteName) : null) ||
        (preset?.palette && preset.palette in PALETTES ? (preset.palette as PaletteName) : null) ||
        flatStylePreset?.palette ||
        DEFAULT_PRESET.palette
    );
    const finalPalette: Palette = PALETTES[finalPaletteName] ?? PALETTES.editorial;
    const themeStyle =
        (paletteProp && paletteProp in THEMES ? paletteProp : undefined) ??
        (themeStyleProp && themeStyleProp in THEMES ? themeStyleProp : undefined) ??
        themeStyleProp ??
        preset?.palette ??
        preset?.themeStyle;
    const sfxThemeBase = themeStyleProp ?? themeStyle;
    const cardStyle = cardStyleProp ?? preset?.cardStyle;
    const hookVariant: VariantVersion = resolveVariantVersion(hookVariantProp ?? preset?.hookVariant);
    const captionStyle = captionStyleProp ?? preset?.captionStyle;
    const captionVariant: VariantVersion = resolveVariantVersion(captionVariantProp ?? preset?.captionVariant);
    const badgeStyle = badgeStyleProp ?? preset?.badgeStyle;
    const transitionVariant: VariantVersion = resolveVariantVersion(transitionVariantProp ?? preset?.transitionVariant);
    const hookTransition = (hookTransitionProp ?? preset?.hookTransition ?? 'zoom_flash') as TransitionType;
    const clipTransition = (clipTransitionProp ?? preset?.clipTransition ?? 'auto') as TransitionType | 'auto';
    const theme = getTheme(themeStyle);
    let accumulatedFrames = 0;

    // Deteksi preset SFX aktif secara otomatis berdasarkan themeStyle jika tidak diset
    const activePreset: SfxPresetId =
        sfxPreset ||
        preset?.sfxPreset ||
        (sfxThemeBase === 'pastel' || sfxThemeBase === 'pastel_rose'
            ? 'beauty'
            : sfxThemeBase === 'minimal' || sfxThemeBase === 'ink_mono'
                ? 'minimal'
                : sfxThemeBase === 'editorial' || sfxThemeBase === 'tech_blue'
                    ? 'tech'
                    : 'viral');

    // Faktor pengali volume SFX (default 1.0)
    const vol = Math.max(0, Math.min(2.0, sfxVolume ?? 1.0));

    // Durasi dinamis per babak otomatis sinkron dengan durasi klip video yang dimasukkan:
    // - Klip 0 = Babak 1 (Hook)      : default 5s (atau 6-8s jika ada video podcast YouTube)
    // - Klip 1 = Babak 2 (Demo)      : default 7s (atau 7-8s)
    // - Klip 2 = Babak 3 (Spec)      : default 7s (atau 7-8s)
    // - Klip 3 = Babak 4 (CTA)       : default 5s (atau 6-7s)
    // Total durasi otomatis menyesuaikan (misal 24 detik untuk video standar, atau 30 detik untuk podcast hook)
    const hookDuration = Math.round(
        (clips[0] ? Math.max(1, clips[0].endSec - clips[0].startSec) : 5) * fps
    );
    const demoDuration = Math.round(
        (clips[1] ? Math.max(1, clips[1].endSec - clips[1].startSec) : 7) * fps
    );
    const specDuration = Math.round(
        (clips[2] ? Math.max(1, clips[2].endSec - clips[2].startSec) : 7) * fps
    );
    const ctaDuration = Math.round(
        (clips[3] ? Math.max(1, clips[3].endSec - clips[3].startSec) : 5) * fps
    );

    // Waktu mulai narasi AI (Voiceover):
    // - Jika ditentukan eksplisit (voiceOverDelaySec), pakai nilai tersebut.
    // - Jika unmuteHook (Mode B: YouTube podcast hook), voiceover mulai setelah hook selesai (hookDuration).
    // - Jika video produk standar (Mode A), voiceover mulai dari detik 0 (0 frame).
    const voStartFrame =
        voiceOverDelaySec !== undefined && voiceOverDelaySec > 0
            ? Math.round(voiceOverDelaySec * fps)
            : unmuteHook
                ? hookDuration
                : 0;

    const ctaStartFrame = hookDuration + demoDuration + specDuration;

    const totalClipsSec = clips.reduce(
        (acc, c) => acc + Math.max(0, c.endSec - c.startSec),
        0
    );
    const durationInSeconds = Math.max(1, totalClipsSec);
    const totalDurationInFrames = Math.round(durationInSeconds * fps);

    // Transisi: boundary i (i >= 1) = titik cut tempat klip ke-i dimulai.
    // Boundary 1 (hook -> produk) memakai hookTransition; sisanya memakai clipTransition.
    const resolvedClipTransition: TransitionType =
        clipTransition === 'auto'
            ? AUTO_CLIP_TRANSITION[activePreset][transitionVariant]
            : clipTransition;
    const boundaryType = (i: number): TransitionType =>
        i === 1 ? hookTransition : resolvedClipTransition;
    const boundaryVersion = (i: number): VariantVersion => {
        if (clipTransition === 'auto' && i >= 3) {
            return transitionVariant === 'v1' ? 'v2' : transitionVariant === 'v2' ? 'v1' : 'v3';
        }
        return transitionVariant;
    };
    const boundaries: { index: number; frame: number; type: TransitionType; version: VariantVersion }[] = [];
    {
        let cursor = 0;
        for (let i = 1; i < clips.length; i++) {
            cursor += Math.max(1, Math.round((clips[i - 1].endSec - clips[i - 1].startSec) * fps));
            boundaries.push({ index: i, frame: cursor, type: boundaryType(i), version: boundaryVersion(i) });
        }
    }

    // ---- ELEMEN COVER / THUMBNAIL (Diselaraskan dengan tema, palet, dan kartu hook video) ----
    const targetClipIdx = Math.max(0, Math.min(clips.length - 1, coverClipIndex ?? 0));
    const targetClip = clips[targetClipIdx] || clips[0];
    const defaultCoverSec = targetClip
        ? targetClip.startSec + Math.min(1.5, Math.max(0, (targetClip.endSec - targetClip.startSec) * 0.35))
        : 0;
    const resolvedTemplate = resolveCoverTemplate(coverTemplate);
    const resolvedCoverBg: CoverBackground =
        coverImage === '__none__'
            ? { kind: 'none' }
            : coverImage
                ? { kind: 'image', src: coverImage }
                : resolvedTemplate === 'studio_poster'
                    ? { kind: 'none' }
                    : targetClip && targetClip.src && !targetClip.isPlaceholder
                        ? {
                            kind: 'video',
                            src: targetClip.src,
                            frameSec: coverFrameSec !== undefined ? coverFrameSec : defaultCoverSec,
                            objectPosition: targetClip.objectPosition,
                        }
                        : { kind: 'none' };

    const coverHookCard = useNewHook ? (
        <AffiliateHook
            variant={finalHookStyle}
            line1={coverSubtitle || hookLine1}
            highlight={coverTitle || hookHighlight}
            badge={coverBadge || badgeText}
            palette={finalPalette}
            durationInFrames={hookDuration}
        />
    ) : (
        <EditorialHeadline
            badge={coverBadge || badgeText}
            line1={coverSubtitle || hookLine1}
            highlightLine={coverTitle || hookHighlight}
            durationInFrames={hookDuration}
            variant="hook"
            theme={theme}
            cardStyle={cardStyle}
            hookVariant={hookVariant}
            badgeStyle={badgeStyle}
            urgencyTag={urgencyTag}
        />
    );

    const coverElement = (
        <VideoCover
            template={resolvedTemplate}
            theme={theme}
            palette={finalPalette}
            title={(coverTitle || hookHighlight || hookLine1 || '').trim()}
            subtitle={(coverSubtitle || hookLine1 || '').trim()}
            badge={(coverBadge || badgeText || '').trim()}
            cta={(ctaText || 'Cek Keranjang Kuning').trim()}
            background={resolvedCoverBg}
            focus={coverFocus}
            hookCard={coverHookCard}
            hookFreezeFrame={Math.min(Math.max(30, Math.round(1.2 * fps)), Math.max(30, hookDuration - 15))}
            watermark={showWatermark !== false ? (watermarkText || '@spillbyna | @inanikmatul01') : undefined}
        />
    );

    if (renderMode === 'cover') {
        return (
            <AbsoluteFill style={{ backgroundColor: theme.colors.bg }}>
                {coverElement}
                {showSafeZoneGuide && <TikTokSafeZone platform={ctaPlatform} />}
            </AbsoluteFill>
        );
    }

    const embedFrames = coverEmbedFrames({ coverEmbed, coverEmbedSec, renderMode }, fps);

    return (
        <AbsoluteFill style={{ backgroundColor: theme.colors.bg }}>
            {/* L1 & L2: FOOTAGE DENGAN KEN BURNS PUSH-IN */}
            {clips.map((clip, idx) => {
                const durationInFrames = Math.max(1, Math.round((clip.endSec - clip.startSec) * fps));
                const fromFrame = accumulatedFrames;
                accumulatedFrames += durationInFrames;

                // Opsi unmuteHook: otomatis un-mute klip 1 (Hook YouTube/Podcast), sementara klip produk tetap hening
                const isClipMuted =
                    idx === 0
                        ? (unmuteHook === true ? false : (clip.muted !== false))
                        : (clip.muted !== false);

                const clipVol =
                    idx === 0 && (unmuteHook || clip.muted === false)
                        ? (hookVolume ?? clip.volume ?? 1.0)
                        : (clip.volume ?? (isClipMuted ? 0 : 1.0));

                const resolvedClip = {
                    ...clip,
                    muted: isClipMuted,
                    volume: clipVol,
                };

                return (
                    <Sequence key={idx} from={fromFrame} durationInFrames={durationInFrames}>
                        <FootageClip
                            clip={resolvedClip}
                            durationInFrames={durationInFrames}
                            theme={theme}
                            isHookClip={idx === 0}
                            isFirstProductClip={idx === 1}
                            inType={
                                idx === 0
                                    ? hookTransition === 'none'
                                        ? 'none'
                                        : undefined
                                    : boundaryType(idx)
                            }
                            outType={idx < clips.length - 1 ? boundaryType(idx + 1) : undefined}
                            transitionVariant={transitionVariant}
                            inVersion={idx > 0 ? boundaryVersion(idx) : transitionVariant}
                            outVersion={idx < clips.length - 1 ? boundaryVersion(idx + 1) : transitionVariant}
                            clipStartFrame={fromFrame}
                            voStartFrame={voStartFrame}
                            captions={voiceOverCaptions as Caption[] | undefined}
                            beforeAfter={
                                beforeAfter?.enabled && idx === (beforeAfter.targetClipIndex ?? 1)
                                    ? beforeAfter
                                    : undefined
                            }
                            fitMode={fitMode}
                            isCtaClip={idx === clips.length - 1}
                        />
                    </Sequence>
                );
            })}

            {/* OVERLAY TRANSISI DI SETIAP TITIK CUT (hook -> produk, demo -> spec, spec -> CTA) */}
            {boundaries.map(
                (b) =>
                    b.type !== 'none' && (
                        <Sequence
                            key={`transition-${b.index}`}
                            from={Math.max(0, b.frame - transitionPeakFrames(fps))}
                            durationInFrames={transitionOverlayFrames(fps)}
                        >
                            <TransitionOverlay
                                theme={theme}
                                type={b.type}
                                version={b.version}
                                accentColor={finalPalette.accent}
                            />
                        </Sequence>
                    )
            )}

            {/* L4 & L5: COLOR GRADE, VIGNETTE */}
            <CinematicOverlays
                theme={theme}
                strongTopScrim={Boolean(
                    ['type_stack', 'kinetic_pill', 'strike_box', 'quiet_serif', 'floating_clean'].indexOf(cardStyle || '') !== -1 ||
                    (!useNewHook && themeStyle === 'minimal')
                )}
            />

            {/* PROGRESS BAR 4 SEGMEN PER BABAK (RETENSI PENONTON TIKTOK) */}
            {showProgressBar !== false && (
                <VideoProgressBar
                    theme={theme}
                    durationInFrames={totalDurationInFrames}
                    segmentDurations={[hookDuration, demoDuration, specDuration, ctaDuration]}
                    accentColor={finalPalette.accent}
                />
            )}

            {/* AUDIO SOUND EFFECTS (MICRO-SFX VIRAL TIKTOK) */}
            {enableSfx !== false && (
                <>
                    {/* Babak 1: Hook (Otomatis ducking jika klip 1 bersuara seperti podcast YouTube) */}
                    {activePreset === 'tech' && (
                        <Sequence durationInFrames={Math.round(0.6 * fps)}>
                            <Audio
                                src={staticFile('sfx/impact-soft.wav')}
                                volume={
                                    0.45 *
                                    vol *
                                    (unmuteHook || clips[0]?.muted === false ? 0.3 : 1.0)
                                }
                            />
                        </Sequence>
                    )}
                    <Sequence durationInFrames={Math.round(0.4 * fps)}>
                        <Audio
                            src={staticFile(
                                activePreset === 'beauty'
                                    ? 'sfx/bubble-pop.wav'
                                    : activePreset === 'tech' || activePreset === 'minimal'
                                        ? 'sfx/click-tactile.wav'
                                        : 'sfx/pop.wav'
                            )}
                            volume={
                                0.65 *
                                vol *
                                (unmuteHook || clips[0]?.muted === false ? 0.35 : 1.0)
                            }
                        />
                    </Sequence>
                    <Sequence from={Math.round(0.12 * fps)} durationInFrames={Math.round(0.55 * fps)}>
                        <Audio
                            src={staticFile(
                                activePreset === 'tech'
                                    ? 'sfx/swoosh-deep.wav'
                                    : 'sfx/whoosh.wav'
                            )}
                            volume={
                                0.50 *
                                vol *
                                (unmuteHook || clips[0]?.muted === false ? 0.3 : 1.0)
                            }
                        />
                    </Sequence>

                    {/* SFX transisi di setiap titik cut: mengikuti jenis transisi, puncak suara dibuat jatuh pas di cut.
                        Boundary terakhir (spec -> CTA) dikecilkan karena berbarengan dengan riser & ka-ching. */}
                    {boundaries.map((b) => (
                        <React.Fragment key={`tsfx-${b.index}`}>
                            {TRANSITION_SFX[b.type].map((cue, ci) => (
                                <Sequence
                                    key={ci}
                                    from={Math.max(0, b.frame + Math.round(cue.at * fps))}
                                    durationInFrames={Math.round(1.0 * fps)}
                                >
                                    <Audio
                                        src={staticFile(`sfx/${cue.file}.wav`)}
                                        volume={cue.vol * vol * (b.index > 1 && b.index === clips.length - 1 ? 0.6 : 1)}
                                    />
                                </Sequence>
                            ))}
                        </React.Fragment>
                    ))}

                    {/* SFX khas layout kartu hook (tick struk, kertas, notifikasi chat) */}
                    {cardSfx !== false &&
                        (CARD_SFX[cardStyle ?? ''] ?? []).map((cue, ci) => (
                            <Sequence
                                key={`csfx-${ci}`}
                                from={Math.round(cue.at * fps)}
                                durationInFrames={Math.round(0.8 * fps)}
                            >
                                <Audio
                                    src={staticFile(`sfx/${cue.file}.wav`)}
                                    volume={
                                        cue.vol *
                                        vol *
                                        (unmuteHook || clips[0]?.muted === false ? 0.35 : 1.0)
                                    }
                                />
                            </Sequence>
                        ))}
                    <Sequence from={hookDuration} durationInFrames={Math.round(0.35 * fps)}>
                        <Audio
                            src={staticFile(
                                activePreset === 'beauty'
                                    ? 'sfx/bubble-pop.wav'
                                    : 'sfx/click-tactile.wav'
                            )}
                            volume={0.65 * vol}
                        />
                    </Sequence>
                    <Sequence from={hookDuration + Math.round(0.15 * fps)} durationInFrames={Math.round(0.6 * fps)}>
                        <Audio
                            src={staticFile(
                                activePreset === 'beauty'
                                    ? 'sfx/sparkle.wav'
                                    : 'sfx/whoosh.wav'
                            )}
                            volume={0.50 * vol}
                        />
                    </Sequence>

                    {/* Babak 3: Spesifikasi & Fitur */}
                    <Sequence from={hookDuration + demoDuration + 4} durationInFrames={Math.round(0.5 * fps)}>
                        <Audio
                            src={staticFile(
                                activePreset === 'beauty'
                                    ? 'sfx/sparkle.wav'
                                    : activePreset === 'minimal'
                                        ? 'sfx/glockenspiel.wav'
                                        : 'sfx/camera-shutter.wav'
                            )}
                            volume={0.65 * vol}
                        />
                    </Sequence>
                    <Sequence from={hookDuration + demoDuration + Math.round(0.15 * fps)} durationInFrames={Math.round(0.5 * fps)}>
                        <Audio src={staticFile('sfx/whoosh.wav')} volume={0.45 * vol} />
                    </Sequence>

                    {/* Pre-CTA Tension Riser (0.8s sebelum kartu Keranjang Kuning muncul) */}
                    {(activePreset === 'viral' || activePreset === 'tech') && (
                        <Sequence
                            from={Math.max(
                                0,
                                hookDuration + demoDuration + specDuration - Math.round(0.8 * fps)
                            )}
                            durationInFrames={Math.round(0.85 * fps)}
                        >
                            <Audio src={staticFile('sfx/riser.wav')} volume={0.35 * vol} />
                        </Sequence>
                    )}

                    {/* Babak 4: CTA Keranjang Kuning (Viral Cash Register Ka-ching / Chime) */}
                    <Sequence from={hookDuration + demoDuration + specDuration} durationInFrames={Math.round(1.2 * fps)}>
                        <Audio
                            src={staticFile(
                                ctaSound === 'notify'
                                    ? 'sfx/notify-ping.wav'
                                    : ctaSound === 'ding'
                                        ? 'sfx/ding.wav'
                                        : ctaSound === 'glockenspiel'
                                            ? 'sfx/glockenspiel.wav'
                                            : ctaSound === 'sparkle'
                                                ? 'sfx/sparkle.wav'
                                                : ctaSound === 'kaching'
                                                    ? 'sfx/kaching.wav'
                                                    : activePreset === 'minimal'
                                                        ? 'sfx/ding.wav'
                                                        : activePreset === 'beauty'
                                                            ? 'sfx/glockenspiel.wav'
                                                            : 'sfx/kaching.wav'
                            )}
                            volume={0.80 * vol}
                        />
                    </Sequence>
                </>
            )}

            {/* L2.4: BACKGROUND MUSIC (BGM DENGAN SMART AUDIO DUCKING) */}
            {bgmTrack && (
                <Sequence durationInFrames={totalDurationInFrames} name="BackgroundMusic">
                    <Audio
                        src={staticFile(bgmTrack)}
                        loop
                        volume={(f) => {
                            const baseVol = bgmVolume ?? 0.12;
                            // Duck volume saat voice over aktif (mulai voStartFrame hingga mendekati akhir)
                            const isVoActive = Boolean(
                                voiceOver &&
                                f >= voStartFrame &&
                                f < totalDurationInFrames - Math.round(0.5 * fps)
                            );
                            return isVoActive ? baseVol * 0.45 : baseVol;
                        }}
                    />
                </Sequence>
            )}

            {/* L2.5: VOICE OVER AUDIO TRACK (Narator AI / Voiceover) */}
            {voiceOver && (
                <Sequence
                    from={voStartFrame}
                    name="VoiceOver"
                >
                    <Audio
                        src={staticFile(voiceOver)}
                        volume={voiceOverVolume ?? 1.0}
                    />
                </Sequence>
            )}

            {/* L3: STAGGERED GRAPHICS & TYPOGRAPHY */}
            {/* 1. Babak 1: Hook (0 - 5 dtk / dinamis) */}
            <Sequence durationInFrames={hookDuration}>
                {/* Sembunyikan headline card jika klip YouTube podcast (unmuteHook: true) agar wajah narasumber tidak terpotong */}
                {(showHookHeadline ?? !unmuteHook) && (
                    useNewHook ? (
                        <AffiliateHook
                            variant={finalHookStyle}
                            line1={hookLine1}
                            highlight={hookHighlight}
                            badge={badgeText}
                            palette={finalPalette}
                            durationInFrames={hookDuration}
                            stage="hook"
                        />
                    ) : (
                        <EditorialHeadline
                            badge={badgeText}
                            line1={hookLine1}
                            highlightLine={hookHighlight}
                            durationInFrames={hookDuration}
                            variant="hook"
                            theme={theme}
                            cardStyle={cardStyle}
                            hookVariant={hookVariant}
                            badgeStyle={badgeStyle}
                            urgencyTag={urgencyTag}
                        />
                    )
                )}
                {(hookCaptions || hookSubtitle || (hookSubtitles && hookSubtitles.length > 0)) && (
                    useNewSubtitle && hookCaptions && hookCaptions.length > 0 ? (
                        <AffiliateSubtitles
                            variant={finalSubtitleStyle}
                            words={toSubWords(hookCaptions)}
                            palette={finalPalette}
                        />
                    ) : (
                        <HookSubtitle
                            text={hookSubtitle}
                            subtitles={hookSubtitles}
                            captions={hookCaptions as Caption[] | undefined}
                            durationInFrames={hookDuration}
                            theme={theme}
                            karaokeHighlight={karaokeHighlight}
                            captionStyle={captionStyle}
                            captionVariant={captionVariant}
                            accentColor={finalPaletteName !== 'minimal' ? finalPalette.accent : undefined}
                            accentTextColor={finalPaletteName !== 'minimal' ? finalPalette.accentInk : '#111111'}
                        />
                    )
                )}
            </Sequence>

            {/* 2. Babak 2: Demo Bukti (5 - 12 dtk) */}
            {(() => {
                const demoHeadlineDur = productHeadlineMaxSec && productHeadlineMaxSec > 0
                    ? Math.max(Math.round(1.5 * fps), Math.min(demoDuration, Math.round(productHeadlineMaxSec * fps)))
                    : demoDuration;
                return (
                    <Sequence from={hookDuration} durationInFrames={demoHeadlineDur}>
                        {useNewHook ? (
                            (demoLine1 || demoHighlight) && (
                                <AffiliateHook
                                    variant={finalHookStyle}
                                    line1={demoLine1}
                                    highlight={demoHighlight}
                                    badge={demoBadge}
                                    palette={finalPalette}
                                    durationInFrames={demoHeadlineDur}
                                    stage="demo"
                                />
                            )
                        ) : (
                            <EditorialHeadline
                                badge={demoBadge}
                                line1={demoLine1}
                                highlightLine={demoHighlight}
                                durationInFrames={demoHeadlineDur}
                                variant="solution"
                                theme={theme}
                                cardStyle={cardStyle}
                                hookVariant={hookVariant}
                                badgeStyle={badgeStyle}
                                urgencyTag={urgencyTag}
                            />
                        )}
                    </Sequence>
                );
            })()}

            {/* 3. Babak 3: Spesifikasi & Fitur (12 - 19 dtk) */}
            {(() => {
                const specHeadlineDur = productHeadlineMaxSec && productHeadlineMaxSec > 0
                    ? Math.max(Math.round(1.5 * fps), Math.min(specDuration, Math.round(productHeadlineMaxSec * fps)))
                    : specDuration;
                return (
                    <Sequence from={hookDuration + demoDuration} durationInFrames={specHeadlineDur}>
                        {useNewHook ? (
                            (specLine1 || specHighlight) && (
                                <AffiliateHook
                                    variant={finalHookStyle}
                                    line1={specLine1}
                                    highlight={specHighlight}
                                    badge={specBadge}
                                    palette={finalPalette}
                                    durationInFrames={specHeadlineDur}
                                    stage="spec"
                                />
                            )
                        ) : (
                            <EditorialHeadline
                                badge={specBadge}
                                line1={specLine1}
                                highlightLine={specHighlight}
                                durationInFrames={specHeadlineDur}
                                variant="solution"
                                theme={theme}
                                cardStyle={cardStyle}
                                hookVariant={hookVariant}
                                badgeStyle={badgeStyle}
                                urgencyTag={urgencyTag}
                            />
                        )}
                    </Sequence>
                );
            })()}

            {/* 4. Babak 4: CTA Keranjang Kuning (19 - 24 dtk) */}
            <Sequence
                from={hookDuration + demoDuration + specDuration}
                durationInFrames={ctaDuration}
            >
                <EditorialCTA
                    text={ctaText}
                    label={ctaLabel}
                    durationInFrames={ctaDuration}
                    theme={theme}
                    palette={finalPalette}
                    cardStyle={cardStyle}
                    platform={ctaPlatform}
                />
            </Sequence>

            {/* L3.2: FLOATING SOCIAL PROOF BADGE (Babak 3 Spec & Babak 4 CTA, bebas tabrakan) */}
            {socialProofText && socialProofText.trim() && (
                <Sequence
                    from={hookDuration + demoDuration}
                    durationInFrames={Math.max(1, specDuration + ctaDuration)}
                >
                    <div
                        style={{
                            position: 'absolute',
                            top: 702,
                            left: 56,
                            maxWidth: 440,
                            zIndex: 35,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 8,
                            padding: '8px 18px',
                            borderRadius: 999,
                            backgroundColor: 'rgba(19, 19, 18, 0.88)',
                            border: '1.5px solid rgba(242, 169, 59, 0.55)',
                            boxShadow: '0 8px 24px rgba(0, 0, 0, 0.4)',
                            color: '#ece8de',
                            fontFamily: theme.fonts.display,
                            fontSize: 22,
                            fontWeight: 700,
                            letterSpacing: '0.01em',
                            backdropFilter: 'blur(8px)',
                        }}
                    >
                        {socialProofText.trim()}
                    </div>
                </Sequence>
            )}

            {/* L3.5: VOICE OVER CAPTIONS (Subtitle Karaoke Sinkron untuk Voice Over Produk) */}
            {voiceOverCaptions && voiceOverCaptions.length > 0 && (
                <Sequence
                    from={voStartFrame}
                    durationInFrames={Math.max(
                        1,
                        totalDurationInFrames - voStartFrame
                    )}
                    name="VoiceOverCaptions"
                >
                    {useNewSubtitle ? (
                        <AffiliateSubtitles
                            variant={finalSubtitleStyle}
                            words={toSubWords(voiceOverCaptions)}
                            palette={finalPalette}
                            liftFromFrame={ctaStartFrame - voStartFrame}
                            liftPx={CAPTION_LIFT_IN_CTA + 20}
                        />
                    ) : (
                        <HookSubtitle
                            captions={voiceOverCaptions as Caption[]}
                            durationInFrames={Math.max(
                                1,
                                totalDurationInFrames - voStartFrame
                            )}
                            theme={theme}
                            karaokeHighlight={karaokeHighlight}
                            captionStyle={captionStyle}
                            captionVariant={captionVariant}
                            accentColor={finalPaletteName !== 'minimal' ? finalPalette.accent : undefined}
                            accentTextColor={finalPaletteName !== 'minimal' ? finalPalette.accentInk : '#111111'}
                            // Naikkan caption saat kartu CTA muncul supaya keduanya tidak bersentuhan.
                            liftFromFrame={ctaStartFrame - voStartFrame}
                            liftPx={CAPTION_LIFT_IN_CTA}
                        />
                    )}
                </Sequence>
            )}

            {/* FLOATING WATERMARK (BERPINDAH-PINDAH & OPACITY HALUS) */}
            {showWatermark !== false && (
                <FloatingWatermark
                    text={watermarkText || '@spillbyna | @inanikmatul01'}
                    opacity={watermarkOpacity ?? 0.70}
                    position={watermarkPosition}
                />
            )}

            {/* FRAME COVER DI AKHIR VIDEO (OPSIONAL, UNTUK COVER PICKER TIKTOK HP) */}
            {embedFrames > 0 && (
                <Sequence from={totalDurationInFrames} durationInFrames={embedFrames} name="EmbeddedCover">
                    {coverElement}
                </Sequence>
            )}

            {/* TIKTOK & REELS UI SAFE ZONE (PANDUAN VISUAL DI STUDIO) */}
            {showSafeZoneGuide && <TikTokSafeZone platform={ctaPlatform} />}
        </AbsoluteFill>
    );
};