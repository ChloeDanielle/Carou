import type { El, ImageEl, Project, TextEl, TextureEl, DrawEl } from './types'
import { board, slidePos, W } from './types'
import { shapePath, STICKERS, rnd, type Ctx } from './shapes'
import { scene } from './scenes'
import { applyAdj, adjActive } from './gl'
import { getLive } from './db'
import { CUT_FONTS, fontWeight } from './fonts'

export type Opts = { scale: number; skip?: string | null; editor?: boolean }
const D = Math.PI / 180

/* ---------- text ---------- */
let mc: Ctx
const measureCtx = () => mc ??= document.createElement('canvas').getContext('2d')!
export const fontStr = (e: TextEl) => `${e.italic ? 'italic ' : ''}${fontWeight(e.font, e.bold)} ${e.size}px "${e.font}", "Familjen Grotesk", sans-serif`
const lineW = (c: Ctx, s: string, ls: number) => c.measureText(s).width + ls * Math.max(0, [...s].length - 1)
export function layoutText(e: TextEl) {
  if (e.cut) { const per = Math.max(1, Math.floor(e.w / (e.size * .84))), lines: string[] = []; for (const para of e.text.split('\n')) { let cur = ''; for (const w of para.split(' ')) { const t = cur ? cur + ' ' + w : w; if ([...t].length > per && cur) { lines.push(cur); cur = w } else cur = t; while ([...cur].length > per) { lines.push([...cur].slice(0, per).join('')); cur = [...cur].slice(per).join('') } } lines.push(cur) } const step = e.size * 1.2; return { lines, step, pad: 0, ls: 0, h: lines.length * step } }
  const c = measureCtx(); c.font = fontStr(e)
  const ls = e.ls * e.size / 100, pad = e.bg ? e.size * .3 : 0, max = Math.max(10, e.w - pad * 2)
  const text = e.caps ? e.text.toUpperCase() : e.text, lines: string[] = []
  if (e.curve) lines.push(text.replace(/\n/g, ' '))
  else for (const para of text.split('\n')) {
    let cur = ''
    for (const word of para.split(' ')) {
      let t = cur ? cur + ' ' + word : word
      if (lineW(c, t, ls) > max && cur) { lines.push(cur); t = word }
      while (lineW(c, t, ls) > max + 1 && [...t].length > 1) { const ch = [...t]; let n = ch.length; while (n > 1 && lineW(c, ch.slice(0, n).join(''), ls) > max) n--; lines.push(ch.slice(0, n).join('')); t = ch.slice(n).join('') }
      cur = t
    }
    lines.push(cur)
  }
  const step = e.size * e.lh
  return { lines, step, pad, ls, h: e.curve ? e.size * 1.3 + Math.abs(e.curve) / 100 * e.w * .45 : lines.length * step + pad }
}
/** Re-measures a text box, keeping its top edge where it was. */
export function fitText(e: TextEl): TextEl { const h = layoutText(e).h; if (!e.h) return { ...e, h }; if (Math.abs(h - e.h) < .5) return e; const d = (h - e.h) / 2, a = e.rot * D; return { ...e, h, x: e.x - Math.sin(a) * d, y: e.y + Math.cos(a) * d } }

function drawText(c: Ctx, e: TextEl, o: Opts) {
  const L = layoutText(e); if (!e.h) e = { ...e, h: L.h }; c.font = fontStr(e); c.textBaseline = 'alphabetic'; c.textAlign = 'left'; c.lineJoin = 'round'
  const put = (s: string, x: number, y: number) => {
    const each = (f: (t: string, x: number) => void) => { if (!L.ls) return f(s, x); let p = ''; for (const ch of s) { f(ch, x + c.measureText(p).width + L.ls * [...p].length); p += ch } }
    if (e.strokeW && e.stroke) { c.strokeStyle = e.stroke; c.lineWidth = e.strokeW * e.size / 50; each((t, q) => c.strokeText(t, q, y)) }
    c.fillStyle = e.color; each((t, q) => c.fillText(t, q, y))
  }
  if (e.cut) {
    const cell = e.size * .84, tones: [string, string][] = [['#F4EFE2', '#151515'], ['#151515', '#ffffff'], ['#E8C95A', '#151515'], ['#D8402F', '#ffffff'], ['#ffffff', '#151515'], ['#BFD3E6', '#1D2B6B']]
    let k = 0
    L.lines.forEach((s, i) => { const ch = [...s], w = ch.length * cell, x0 = e.align === 'left' ? -e.w / 2 : e.align === 'right' ? e.w / 2 - w : -w / 2; ch.forEach((g, j) => {
      const r = rnd(g.codePointAt(0)! * 31 + k++ * 7); if (g === ' ') return; const [paper, ink] = tones[Math.floor(r() * tones.length)], font = CUT_FONTS[Math.floor(r() * CUT_FONTS.length)], up = r() > .3
      c.save(); c.translate(x0 + cell * (j + .5), -e.h / 2 + L.step * (i + .5) + (r() - .5) * e.size * .1); c.rotate((r() - .5) * .24); c.save(); shadowOn(c, { ...e, shadow: Math.max(12, e.shadow) }, o); c.fillStyle = paper; shapePath(c, 'torn', cell * (.92 + r() * .14), e.size * (1 + r() * .12)); c.fill(); c.restore()
      c.fillStyle = ink; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `400 ${e.size * .8}px "${font}"`; c.fillText(up ? g.toUpperCase() : g, 0, e.size * .04, cell * .82); c.restore() }) })
    return
  }
  if (e.curve) {
    const s = L.lines[0], tw = lineW(c, s, L.ls), ang = e.curve / 100 * Math.PI * 1.1, R = tw / ang, up = Math.sign(ang)
    if (e.shadow) shadowOn(c, e, o)
    let p = ''; const y0 = -e.h / 2 * up + (up > 0 ? e.size : 0)
    for (const ch of s) { const x = lineW(c, p, L.ls) + c.measureText(ch).width / 2 + (p ? L.ls : 0) - tw / 2, a = x / R; c.save(); c.translate(Math.sin(a) * R, y0 + R - Math.cos(a) * R); c.rotate(a); if (e.strokeW && e.stroke) { c.strokeStyle = e.stroke; c.lineWidth = e.strokeW * e.size / 50; c.strokeText(ch, -c.measureText(ch).width / 2, 0) } c.fillStyle = e.color; c.fillText(ch, -c.measureText(ch).width / 2, 0); c.restore(); p += ch }
    return
  }
  const rows = L.lines.map((s, i) => { const w = lineW(c, s, L.ls), x = e.align === 'left' ? -e.w / 2 + L.pad : e.align === 'right' ? e.w / 2 - L.pad - w : -w / 2; return { s, w, x, y: -e.h / 2 + L.pad / 2 + L.step * i } })
  if (e.bg) { c.save(); if (e.shadow) shadowOn(c, e, o); c.fillStyle = e.bg; c.beginPath(); for (const r of rows) if (r.s.trim()) c.roundRect(r.x - L.pad, r.y - L.pad * .3, r.w + L.pad * 2, L.step + L.pad * .6, e.size * .16); c.fill(); c.restore() } else if (e.shadow) shadowOn(c, e, o)
  for (const r of rows) put(r.s, r.x, r.y + L.step / 2 + e.size * .345)
}

/* ---------- effects ---------- */
function shadowOn(c: Ctx, e: El, o: Opts) { const k = e.shadow / 100; c.shadowColor = `rgba(12,18,48,${.2 + k * .35})`; c.shadowBlur = k * 90 * o.scale; c.shadowOffsetY = k * 34 * o.scale; c.shadowOffsetX = 0 }
const shadowOff = (c: Ctx) => { c.shadowColor = 'transparent'; c.shadowBlur = 0; c.shadowOffsetY = 0 }

type Src = { s: CanvasImageSource; w: number; h: number; alpha?: boolean }
const fx = new Map<string, { key: string; c: HTMLCanvasElement }>()
function resolve(e: ImageEl): Src | null {
  if (!e.assetId) { if (e.ph == null) return null; const s = scene(e.ph); return adjusted(e, { s, w: s.width, h: s.height }, 'ph' + e.ph) }
  const l = getLive(e.assetId); if (!l?.src) return null
  const r: Src = { s: l.src, w: l.a.w, h: l.a.h, alpha: l.a.alpha }
  if (l.a.kind === 'video') { if (!adjActive(e.adj)) return r; const k = Math.min(1, 1080 / Math.max(r.w, r.h)), w = Math.round(r.w * k), h = Math.round(r.h * k); return { s: applyAdj(l.src, w, h, e.adj), w, h } }
  return adjusted(e, r, e.assetId)
}
function adjusted(e: ImageEl, r: Src, id: string): Src {
  const ol = r.alpha && e.outline ? e.outline : 0
  if (!adjActive(e.adj) && !ol) return r
  const key = id + JSON.stringify(e.adj) + ol + e.outlineColor
  let hit = fx.get(e.id)
  if (hit?.key !== key) {
    const c = hit?.c ?? document.createElement('canvas'), out = adjActive(e.adj) ? applyAdj(r.s, r.w, r.h, e.adj) : r.s
    c.width = r.w; c.height = r.h; const q = c.getContext('2d')!
    if (ol) {
      const rad = ol / 100 * Math.min(r.w, r.h) * .09, sw = r.w - rad * 2, sh = r.h - rad * 2
      const t = document.createElement('canvas'); t.width = r.w; t.height = r.h; const z = t.getContext('2d')!; z.drawImage(out, rad, rad, sw, sh); z.globalCompositeOperation = 'source-in'; z.fillStyle = e.outlineColor; z.fillRect(0, 0, r.w, r.h)
      for (const f of [1, .55]) for (let i = 0; i < 36; i++) q.drawImage(t, Math.cos(i * Math.PI / 18) * rad * f, Math.sin(i * Math.PI / 18) * rad * f)
      q.drawImage(out, rad, rad, sw, sh)
    } else q.drawImage(out, 0, 0)
    hit = { key, c }; fx.delete(e.id); fx.set(e.id, hit)
    if (fx.size > 40) fx.delete(fx.keys().next().value!)
  }
  return { s: hit!.c, w: r.w, h: r.h, alpha: r.alpha }
}
export const clearFx = () => fx.clear()

export const FRAMES = ['none', 'border', 'polaroid', 'film', 'tape', 'stamp', 'browser', 'camera', 'phone']
export function frameInner(e: ImageEl) {
  const m = Math.min(e.w, e.h)
  const [l, t, r, b] = e.frame === 'border' || e.frame === 'tape' ? [m * .045, m * .045, m * .045, m * .045] : e.frame === 'polaroid' ? [m * .06, m * .06, m * .06, m * .22] : e.frame === 'film' ? [m * .03, m * .12, m * .03, m * .12] : e.frame === 'stamp' ? [m * .09, m * .09, m * .09, m * .09] : e.frame === 'browser' ? [0, m * .09, 0, 0] : e.frame === 'camera' ? [e.w * .055, e.h * .17, e.w * .27, e.h * .09] : e.frame === 'phone' ? [m * .05, m * .05, m * .05, m * .05] : [0, 0, 0, 0]
  return { x: (l - r) / 2, y: (t - b) / 2, w: e.w - l - r, h: e.h - t - b }
}
export function coverSize(e: ImageEl, sw: number, sh: number) { const f = frameInner(e), k = Math.max(f.w / sw, f.h / sh) * e.zoom; return { dw: sw * k, dh: sh * k, f } }

function drawImageEl(c: Ctx, e: ImageEl, o: Opts) {
  const r = resolve(e), f = frameInner(e), m = Math.min(e.w, e.h)
  const plain = e.mask === 'rect' && !e.radius && e.frame === 'none'
  if (r?.alpha && plain && e.zoom <= 1) { const { dw, dh } = coverSize(e, r.w, r.h); if (e.shadow) shadowOn(c, e, o); if (Math.abs(dw - e.w) < 2 && Math.abs(dh - e.h) < 2) { c.drawImage(r.s, -e.w / 2, -e.h / 2, e.w, e.h); return } shadowOff(c) }
  const outer = () => e.frame === 'none' ? shapePath(c, e.mask, e.w, e.h, e.radius) : e.frame === 'stamp' ? shapePath(c, 'stamp', e.w, e.h) : shapePath(c, 'rect', e.w, e.h, e.frame === 'browser' ? m * .03 : e.frame === 'camera' ? m * .08 : e.frame === 'phone' ? m * .16 : e.frame === 'polaroid' ? m * .008 : 0)
  if (e.frame !== 'none' || (e.shadow && !r?.alpha)) { c.save(); if (e.shadow) shadowOn(c, e, o); c.fillStyle = e.frame === 'none' ? '#8c96b4' : e.frame === 'film' ? '#161616' : e.frameColor; outer(); c.fill(); c.restore() }
  c.save()
  if (e.frame === 'browser') { outer(); c.clip() }
  c.translate(f.x, f.y)
  if (e.frame === 'none' || (e.frame !== 'browser' && e.mask !== 'rect')) shapePath(c, e.mask, f.w, f.h, e.radius); else shapePath(c, 'rect', f.w, f.h, e.frame === 'phone' ? m * .115 : e.frame === 'camera' ? m * .025 : 0)
  c.clip()
  if (r) { const { dw, dh } = coverSize(e, r.w, r.h); c.imageSmoothingQuality = 'high'; c.drawImage(r.s, -dw / 2 + e.ox * (dw - f.w) / 2, -dh / 2 + e.oy * (dh - f.h) / 2, dw, dh) }
  else { c.fillStyle = '#C3CCDF'; c.fillRect(-f.w / 2, -f.h / 2, f.w, f.h) }
  c.restore()
  if (e.frame === 'phone') { c.fillStyle = '#000'; c.beginPath(); c.roundRect(-m * .13, -e.h / 2 + m * .08, m * .26, m * .065, m * .04); c.fill() }
  if (e.frame === 'camera') {
    const x = e.w / 2 - e.w * .135, r = Math.min(e.w * .1, e.h * .17), dark = 'rgba(0,0,0,.72)', ring = (y: number, q: number, fill: string) => { c.beginPath(); c.arc(x, y, q, 0, 7); c.fillStyle = fill; c.fill(); c.strokeStyle = 'rgba(0,0,0,.45)'; c.lineWidth = m * .008; c.stroke() }
    c.strokeStyle = 'rgba(0,0,0,.8)'; c.lineWidth = m * .022; shapePath(c, 'rect', 1, 1); c.beginPath(); c.roundRect(f.x - f.w / 2, f.y - f.h / 2, f.w, f.h, m * .025); c.stroke()
    ring(e.h * .1, r, 'rgba(0,0,0,.1)'); ring(e.h * .1, r * .42, 'rgba(255,255,255,.5)'); ring(-e.h * .2, r * .55, 'rgba(0,0,0,.14)')
    c.fillStyle = dark; for (const [dx, dy] of [[0, -.74], [0, .74], [-.74, 0], [.74, 0]]) { c.beginPath(); c.arc(x + r * dx, e.h * .1 + r * dy, r * .07, 0, 7); c.fill() }
    c.beginPath(); c.roundRect(x - r * .8, e.h * .36, r * .62, r * .28, r * .1); c.roundRect(x + r * .18, e.h * .36, r * .62, r * .28, r * .1); c.fill()
    c.beginPath(); c.roundRect(-e.w / 2 + e.w * .055, -e.h / 2 + e.h * .055, e.w * .12, e.h * .06, m * .012); c.fill(); c.fillStyle = '#E4312B'; c.beginPath(); c.arc(e.w / 2 - e.w * .29, -e.h / 2 + e.h * .085, m * .014, 0, 7); c.fill()
  }
  if (e.frame === 'film') { c.fillStyle = '#EDEBE4'; const hh = m * .055, n = Math.max(3, Math.round(e.w / (m * .1))), s = e.w / n; for (let i = 0; i < n; i++) for (const y of [-e.h / 2 + m * .032, e.h / 2 - m * .032 - hh]) { c.beginPath(); c.roundRect(-e.w / 2 + s * (i + .28), y, s * .44, hh, hh * .22); c.fill() } }
  if (e.frame === 'tape') { c.save(); c.translate(0, -e.h / 2); c.rotate(-.05); const k = m * .0036; c.scale(k, k); STICKERS.tape(c, '#FFE48A', '#fff'); c.restore() }
  if (e.frame === 'browser') ['#FF6B6B', '#FFD84D', '#58C98B'].forEach((q, i) => { c.fillStyle = q; c.beginPath(); c.arc(-e.w / 2 + m * (.05 + i * .045), -e.h / 2 + m * .045, m * .014, 0, 7); c.fill() })
  if (o.editor && !e.assetId) { const s = Math.min(f.w, f.h) * .11, z = Math.max(16 / o.scale, Math.min(s, 34 / o.scale)); c.fillStyle = 'rgba(255,255,255,.94)'; c.beginPath(); c.arc(f.x, f.y, z, 0, 7); c.fill(); c.strokeStyle = '#000000'; c.lineWidth = z * .15; c.lineCap = 'round'; c.beginPath(); c.moveTo(f.x - z * .42, f.y); c.lineTo(f.x + z * .42, f.y); c.moveTo(f.x, f.y - z * .42); c.lineTo(f.x, f.y + z * .42); c.stroke() }
}

/* ---------- textures ---------- */
export const TEXTURES: Record<string, { label: string; blend: GlobalCompositeOperation; op: number }> = {
  grain: { label: 'Film grain', blend: 'overlay', op: .55 }, dust: { label: 'Dust', blend: 'screen', op: .8 }, leak: { label: 'Light leak', blend: 'screen', op: .85 }, flare: { label: 'Sun flare', blend: 'screen', op: .8 },
  crease: { label: 'Paper folds', blend: 'multiply', op: .7 }, halftone: { label: 'Halftone', blend: 'multiply', op: .35 }, scan: { label: 'Scan lines', blend: 'multiply', op: .35 }, grid: { label: 'Graph paper', blend: 'multiply', op: .3 }, confetti: { label: 'Confetti', blend: 'source-over', op: 1 }, shade: { label: 'Dark edges', blend: 'multiply', op: .7 },
}
const tiles: Record<string, HTMLCanvasElement> = {}
function tile(kind: string, color: string) {
  const key = kind + (['halftone', 'grid', 'scan'].includes(kind) ? color : ''); if (tiles[key]) return tiles[key]
  const k = document.createElement('canvas'), n = kind === 'halftone' ? 20 : kind === 'grid' ? 60 : kind === 'scan' ? 8 : kind === 'grain' ? 512 : 1080; k.width = k.height = n
  const c = k.getContext('2d')!, r = rnd(42)
  if (kind === 'grain') { const d = c.createImageData(n, n); for (let i = 0; i < d.data.length; i += 4) { d.data[i] = d.data[i + 1] = d.data[i + 2] = r() * 255; d.data[i + 3] = 255 } c.putImageData(d, 0, 0) }
  if (kind === 'halftone') { c.fillStyle = color; c.beginPath(); c.arc(5, 5, 4.4, 0, 7); c.arc(15, 15, 4.4, 0, 7); c.fill() }
  if (kind === 'grid') { c.strokeStyle = color; c.lineWidth = 2; c.strokeRect(0, 0, n, n) }
  if (kind === 'scan') { c.fillStyle = color; c.fillRect(0, 0, n, 3) }
  if (kind === 'dust') { c.strokeStyle = c.fillStyle = '#fff'; for (let i = 0; i < 170; i++) { c.globalAlpha = .3 + r() * .7; c.beginPath(); c.arc(r() * n, r() * n, r() * 2.6, 0, 7); c.fill() } for (let i = 0; i < 16; i++) { const x = r() * n, y = r() * n; c.globalAlpha = .5; c.lineWidth = 1 + r() * 1.5; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + r() * 60 - 30, y + r() * 60, x + r() * 90 - 45, y + r() * 120 - 30); c.stroke() } }
  if (kind === 'confetti') { const q = ['#FF4F6D', '#FFD84D', '#4C7DF0', '#4FBF8B', '#fff']; for (let i = 0; i < 90; i++) { c.save(); c.translate(20 + r() * (n - 40), 20 + r() * (n - 40)); c.rotate(r() * 6); c.fillStyle = q[i % 5]; i % 3 ? c.fillRect(-10, -5, 20, 10) : (c.beginPath(), c.arc(0, 0, 8, 0, 7), c.fill()); c.restore() } }
  return tiles[key] = k
}
function drawTexture(c: Ctx, e: TextureEl) {
  const { w, h } = e
  c.beginPath(); c.rect(-w / 2, -h / 2, w, h); c.clip(); c.translate(-w / 2, -h / 2)
  if (e.texture === 'leak') for (let x = 0; x < w; x += 1600) for (const [dx, y, r, q] of [[60, .15, .75, '255,110,40'], [1050, .95, .6, '255,60,110'], [560, -.05, .4, '255,200,90']] as [number, number, number, string][]) { const R = r * h, g = c.createRadialGradient(x + dx, y * h, 0, x + dx, y * h, R); g.addColorStop(0, `rgba(${q},.85)`); g.addColorStop(1, `rgba(${q},0)`); c.fillStyle = g; c.fillRect(0, 0, w, h) }
  else if (e.texture === 'flare') { const g = c.createRadialGradient(w * .8, 0, 0, w * .8, 0, Math.max(h, w * .5)); g.addColorStop(0, 'rgba(255,244,205,1)'); g.addColorStop(.3, 'rgba(255,190,100,.5)'); g.addColorStop(1, 'rgba(255,150,80,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h) }
  else if (e.texture === 'shade') { const g = c.createRadialGradient(w / 2, h / 2, Math.min(w, h) * .3, w / 2, h / 2, Math.hypot(w, h) / 2); g.addColorStop(0, 'rgba(10,14,40,0)'); g.addColorStop(1, 'rgba(10,14,40,.9)'); c.fillStyle = g; c.fillRect(0, 0, w, h) }
  else if (e.texture === 'crease') { const fold = (vert: boolean, p: number) => { for (const [d, a, b] of [[-46, 0, .3], [0, .1, 0]] as number[][]) { const g = vert ? c.createLinearGradient(p + d, 0, p + d + 46, 0) : c.createLinearGradient(0, p + d, 0, p + d + 46); g.addColorStop(0, `rgba(40,50,90,${a})`); g.addColorStop(1, `rgba(40,50,90,${b})`); c.fillStyle = g; vert ? c.fillRect(p + d, 0, 46, h) : c.fillRect(0, p + d, w, 46) } }; for (let x = 540; x < w; x += 540) fold(true, x); for (const y of [h / 3, h * 2 / 3]) fold(false, y) }
  else { c.fillStyle = c.createPattern(tile(e.texture, e.color), 'repeat')!; c.fillRect(0, 0, w, h) }
}
function drawStroke(c: Ctx, e: DrawEl) {
  const p = e.pts, X = (i: number) => (p[i] - .5) * e.w, Y = (i: number) => (p[i + 1] - .5) * e.h
  c.strokeStyle = e.color; c.lineWidth = e.strokeW; c.lineCap = e.brush === 'marker' ? 'square' : 'round'; c.lineJoin = 'round'
  if (e.brush === 'marker') c.globalAlpha *= .55
  if (e.brush === 'dash') c.setLineDash([e.strokeW * .1, e.strokeW * 2])
  c.beginPath(); c.moveTo(X(0), Y(0)); if (p.length < 4) c.lineTo(X(0) + .1, Y(0))
  for (let i = 2; i < p.length - 2; i += 2) c.quadraticCurveTo(X(i), Y(i), (X(i) + X(i + 2)) / 2, (Y(i) + Y(i + 2)) / 2)
  if (p.length >= 4) c.lineTo(X(p.length - 2), Y(p.length - 2)); c.stroke()
}
export function drawEl(c: Ctx, e: El, o: Opts) {
  if (e.hidden || o.skip === e.id) return
  c.save(); c.translate(e.x, e.y); c.rotate(e.rot * D); c.scale(e.flipX ? -1 : 1, e.flipY ? -1 : 1); c.globalAlpha = e.opacity; c.globalCompositeOperation = e.blend
  if (e.type === 'image') drawImageEl(c, e, o)
  else if (e.type === 'text') drawText(c, e, o)
  else if (e.type === 'texture') drawTexture(c, e)
  else {
    if (e.shadow) shadowOn(c, e, o)
    if (e.type === 'shape') { shapePath(c, e.shape, e.w, e.h, e.radius); if (e.fill) { c.fillStyle = e.fill; c.fill() } if (e.strokeW && e.stroke) { if (e.fill) shadowOff(c); c.strokeStyle = e.stroke; c.lineWidth = e.strokeW; c.lineJoin = 'round'; c.stroke() } }
    else if (e.type === 'draw') drawStroke(c, e)
    else if (e.sticker.startsWith('emoji:')) { c.scale(e.w / 100, e.h / 100); c.font = '80px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(e.sticker.slice(6), 0, 6) }
    else { c.scale(e.w / 100, e.h / 100); STICKERS[e.sticker]?.(c, e.color, e.color2) }
  }
  c.restore()
}
export const PATTERNS = ['none', 'dots', 'grid', 'lines', 'checks']
export function drawBg(c: Ctx, p: Project) {
  const b = board(p), g = p.bg
  if (g.kind === 'gradient') { const a = g.angle * D, r = (Math.abs(Math.cos(a)) * b.w + Math.abs(Math.sin(a)) * b.h) / 2, q = c.createLinearGradient(b.w / 2 - Math.cos(a) * r, b.h / 2 - Math.sin(a) * r, b.w / 2 + Math.cos(a) * r, b.h / 2 + Math.sin(a) * r); q.addColorStop(0, g.a); q.addColorStop(1, g.b); c.fillStyle = q } else c.fillStyle = g.a
  p.slides.forEach((s, i) => { const q = slidePos(p, i); if (s.bg) { const f = c.fillStyle; c.fillStyle = s.bg; c.fillRect(q.x, q.y, W, p.H); c.fillStyle = f } else c.fillRect(q.x, q.y, W, p.H) })
  if (g.pattern !== 'none') { c.save(); c.globalAlpha = .28; c.fillStyle = c.strokeStyle = g.ink; c.lineWidth = 2; c.beginPath(); const s = 60
    if (g.pattern === 'dots') for (let x = s / 2; x < b.w; x += s) for (let y = s / 2; y < b.h; y += s) { c.moveTo(x + 4, y); c.arc(x, y, 4, 0, 7) }
    if (g.pattern === 'grid') for (let x = s; x < b.w; x += s) { c.moveTo(x, 0); c.lineTo(x, b.h) }
    if (g.pattern === 'grid' || g.pattern === 'lines') for (let y = s; y < b.h; y += s) { c.moveTo(0, y); c.lineTo(b.w, y) }
    if (g.pattern === 'checks') for (let i = 0; i * 90 < b.w; i++) for (let j = i % 2; j * 90 < b.h; j += 2) c.rect(i * 90, j * 90, 90, 90)
    g.pattern === 'dots' || g.pattern === 'checks' ? c.fill() : c.stroke(); c.restore() }
}
/** Draws the board. The context must already map board units to pixels; `view` limits work to a region. */
export function drawBoard(c: Ctx, p: Project, o: Opts, view?: { x: number; y: number; w: number; h: number }) {
  c.save(); c.beginPath(); p.slides.forEach((_, i) => { const q = slidePos(p, i); c.rect(q.x, q.y, W, p.H) }); c.clip()
  drawBg(c, p)
  for (const e of p.els) { if (view) { const r = Math.hypot(e.w, e.h) / 2 + 80; if (e.x + r < view.x || e.x - r > view.x + view.w || e.y + r < view.y || e.y - r > view.y + view.h) continue } drawEl(c, e, o) }
  c.restore()
}
export function renderSlide(p: Project, i: number, px: number, into?: HTMLCanvasElement) {
  const k = px / W, q = slidePos(p, i), cv = into ?? document.createElement('canvas'); cv.width = Math.round(px); cv.height = Math.round(p.H * k)
  const c = cv.getContext('2d')!; c.setTransform(cv.width / W, 0, 0, cv.height / p.H, -q.x * k, -q.y * k); drawBoard(c, p, { scale: k }, { ...q, w: W, h: p.H }); return cv
}
export function renderStrip(p: Project, height: number, into?: HTMLCanvasElement, maxSlides = 20) {
  const b = board(p), w = Math.min(b.w, maxSlides * W), k = height / b.h, cv = into ?? document.createElement('canvas'); cv.width = Math.round(w * k); cv.height = Math.round(height)
  const c = cv.getContext('2d')!; c.scale(k, k); drawBoard(c, p, { scale: k }); return cv
}
