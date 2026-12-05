/** Tipe untuk web/hook-templates.js (modul bersama preview web + render Remotion). */
export interface Rgb { r: number; g: number; b: number }
export interface BgSample extends Rgb { std: number }
export interface Zone { x0: number; y0: number; x1: number; y1: number }

export interface HookPalette {
  v: number;
  mode: 'light' | 'dark';
  text: string;
  darkText: string;
  lightText: string;
  ratio: number;
  boost: number;
  busy: number;
  bg: string;
  hue: number;
  ink: string;
  ink2: string;
  fillLight: string;
  fillDeep: string;
  plateLight: string;
  plateDark: string;
  plateLightBorder: string;
  plateDarkBorder: string;
}

export type StyleObject = Record<string, string>;

export interface HookTemplate {
  id: string;
  name: string;
  cat: string;
  hasAccent?: boolean;
  desc: string;
  fm: number;
  lh: number;
  cw: number;
  padX: number;
  padY: number;
}

export interface HookRenderLine {
  style: StyleObject;
  parts: Array<{ text: string; style?: StyleObject }>;
}

export interface HookRenderResult {
  template: HookTemplate;
  color: string;
  box: StyleObject;
  lines: HookRenderLine[];
}

export interface HookRenderOptions {
  lines: string[];
  size: number;
  scale?: number;
  palette?: HookPalette | { samples: BgSample[] } | BgSample | null;
  userColor?: string;
  accentColor?: string;
}

export interface WatermarkFontPreset {
  id: string;
  name: string;
  desc: string;
  fontFamily: string;
  fontWeight: string;
  fontStyle: string;
  letterSpacing: string;
  textTransform: string;
  fontScale: number;
}

export const templates: HookTemplate[];
export const categories: Array<{ id: string; name: string }>;
export const aliases: Record<string, string>;
export const fonts: Record<string, string>;
export const wmFonts: WatermarkFontPreset[];
export function getWmFont(id?: string): WatermarkFontPreset;
export const presetAvg: Record<string, BgSample>;
export function getTemplate(id?: string): HookTemplate;
export function resolveId(id?: string): string;
export function render(id: string | undefined, o: HookRenderOptions): HookRenderResult;
export function buildPalette(analysis?: BgSample | { samples: BgSample[] } | null): HookPalette;
export function describePalette(p: HookPalette | null | undefined): string;
export function presetAnalysis(presetKey?: string, dimOpacity?: number): BgSample;
export function fallbackPalettes(v: Record<string, unknown>): { hook: HookPalette; wm: HookPalette };
export function measureZone(
  data: ArrayLike<number>,
  w: number,
  h: number,
  zone: Zone,
  opt?: { dim?: number; mul?: number; stdMul?: number; designW?: number; designH?: number },
): BgSample;
export function computeZones(
  v: Record<string, unknown>,
  W?: number,
  H?: number,
): { hook: Zone; wm: Zone; hookH: number; boxH: number; top: number };
export function watermarkStyle(
  p: HookPalette | null | undefined,
  userColor?: string,
  scale?: number,
  fontId?: string,
): {
  color: string;
  textShadow: string;
  fontFamily: string;
  fontWeight: string;
  fontStyle: string;
  letterSpacing: string;
  textTransform: string;
  fontScale: number;
};
export function isDarkColor(color: string): boolean;
export function isValidColor(color: string): boolean;
export function contrast(a: Rgb, b: Rgb): number;
export function hexToRgb(hex: string): Rgb | null;
