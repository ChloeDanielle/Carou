export type Adj = { exposure: number; contrast: number; saturation: number; warmth: number; tint: number; highlights: number; shadows: number; fade: number; vignette: number; grain: number; sharpen: number; blur: number }
export type Base = { id: string; x: number; y: number; w: number; h: number; rot: number; opacity: number; blend: GlobalCompositeOperation; locked?: boolean; hidden?: boolean; flipX?: boolean; flipY?: boolean; shadow: number }
export type ImageEl = Base & { type: 'image'; assetId?: string; ph?: number; zoom: number; ox: number; oy: number; mask: string; radius: number; frame: string; frameColor: string; adj: Partial<Adj>; outline: number; outlineColor: string }
export type TextEl = Base & { type: 'text'; text: string; font: string; size: number; bold: boolean; italic: boolean; caps: boolean; color: string; align: 'left' | 'center' | 'right'; lh: number; ls: number; bg: string; stroke: string; strokeW: number; curve: number; cut?: boolean }
export type ShapeEl = Base & { type: 'shape'; shape: string; fill: string; stroke: string; strokeW: number; radius: number }
export type StickerEl = Base & { type: 'sticker'; sticker: string; color: string; color2: string }
export type DrawEl = Base & { type: 'draw'; pts: number[]; color: string; strokeW: number; brush: 'pen' | 'marker' | 'dash' }
export type TextureEl = Base & { type: 'texture'; texture: string; color: string }
export type El = ImageEl | TextEl | ShapeEl | StickerEl | DrawEl | TextureEl
export type Bg = { kind: 'solid' | 'gradient'; a: string; b: string; angle: number; pattern: string; ink: string }
export type Slide = { id: string; bg?: string }
/** The board is one continuous picture. Slide width is always 1080 units; `out` is the pixel width of an exported slide. cols=0 is a strip, cols=3 a profile wall. */
export type Project = { id: string; name: string; format: string; H: number; out: number; cols: number; slides: Slide[]; bg: Bg; els: El[]; media: string[]; caption: string; folder?: string; updated: number; thumb?: string }
export type Asset = { id: string; kind: 'image' | 'video' | 'font'; blob: Blob; w: number; h: number; alpha?: boolean; name: string; dur?: number }
export const W = 1080
export const MAX_SLIDES = 20
export const uid = () => Math.random().toString(36).slice(2, 10)
export const FORMATS: { id: string; label: string; use: string; w: number; h: number }[] = [
  { id: '4:5', label: 'Portrait 4:5', use: 'Instagram, Facebook', w: 1080, h: 1350 },
  { id: '3:4', label: 'Tall 3:4', use: 'Instagram grid', w: 1080, h: 1440 },
  { id: '1:1', label: 'Square 1:1', use: 'LinkedIn, Threads', w: 1080, h: 1080 },
  { id: '9:16', label: 'Story 9:16', use: 'TikTok, Stories, Reels', w: 1080, h: 1920 },
  { id: '2:3', label: 'Pin 2:3', use: 'Pinterest', w: 1000, h: 1500 },
  { id: '16:9', label: 'Wide 16:9', use: 'X, YouTube', w: 1920, h: 1080 },
]
export const slidePos = (p: { cols: number; H: number }, i: number) => p.cols ? { x: (i % p.cols) * W, y: Math.floor(i / p.cols) * p.H } : { x: i * W, y: 0 }
export const board = (p: Project) => p.cols ? { w: Math.min(p.cols, p.slides.length) * W, h: Math.ceil(p.slides.length / p.cols) * p.H } : { w: p.slides.length * W, h: p.H }
export const slideAt = (p: Project, x: number, y: number) => {
  let best = 0, bd = 1e12
  p.slides.forEach((_, i) => { const s = slidePos(p, i); const d = Math.hypot(Math.max(s.x - x, 0, x - s.x - W), Math.max(s.y - y, 0, y - s.y - p.H)); if (d < bd) { bd = d; best = i } })
  return best
}
const base = (x: number, y: number, w: number, h: number): Base => ({ id: uid(), x, y, w, h, rot: 0, opacity: 1, blend: 'source-over', shadow: 0 })
export const mkImage = (x: number, y: number, w: number, h: number, o: Partial<ImageEl> = {}): ImageEl => ({ ...base(x, y, w, h), type: 'image', zoom: 1, ox: 0, oy: 0, mask: 'rect', radius: 0, frame: 'none', frameColor: '#ffffff', adj: {}, outline: 0, outlineColor: '#ffffff', ...o })
/** Height 0 means not measured yet: the text is centred on y until fitText runs. */
export const mkText = (text: string, x: number, y: number, w: number, size: number, o: Partial<TextEl> = {}): TextEl => ({ ...base(x, y, w, 0), type: 'text', text, font: 'DM Sans', size, bold: false, italic: false, caps: false, color: '#000000', align: 'center', lh: 1.15, ls: 0, bg: '', stroke: '', strokeW: 0, curve: 0, ...o })
export const mkShape = (shape: string, x: number, y: number, w: number, h: number, fill: string, o: Partial<ShapeEl> = {}): ShapeEl => ({ ...base(x, y, w, h), type: 'shape', shape, fill, stroke: '', strokeW: 0, radius: 0, ...o })
export const mkSticker = (sticker: string, x: number, y: number, s: number, color: string, o: Partial<StickerEl> = {}): StickerEl => ({ ...base(x, y, s, s), type: 'sticker', sticker, color, color2: '#ffffff', ...o })
/** Height 0 means not measured yet: the text is centred on y until fitText runs. */
export const mkTexture = (texture: string, x: number, y: number, w: number, h: number, o: Partial<TextureEl> = {}): TextureEl => ({ ...base(x, y, w, h), type: 'texture', texture, color: '#000000', ...o })
