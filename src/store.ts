import { useSyncExternalStore } from 'react'
import type { El, ImageEl, Project, TextEl } from './types'
import { board, MAX_SLIDES, mkImage, slideAt, slidePos, uid, W, FORMATS } from './types'
import { fitText, renderStrip } from './render'
import { db, getLive, importFile, onAsset, usedAssets, loadAsset } from './db'
import { ensureFonts } from './fonts'

export type Panel = 'photos' | 'layouts' | 'text' | 'stickers' | 'shapes' | 'textures' | 'draw' | 'background' | 'layers' | null
export const S = {
  p: null as Project | null, sel: [] as string[], panel: 'photos' as Panel, inspect: false, view: { x: 540, y: 675, z: .3 }, size: { w: 800, h: 600 },
  crop: null as string | null, editing: null as string | null, brush: { color: '#000000', w: 14, kind: 'pen' as 'pen' | 'marker' | 'dash' }, past: [] as Project[], future: [] as Project[], toast: '', busy: '', saved: true, playing: true,
}
let v = 0; const subs = new Set<() => void>(), draws = new Set<() => void>()
export const invalidate = () => draws.forEach(f => f())
export const onDraw = (f: () => void) => { draws.add(f); return () => { draws.delete(f) } }
export function emit() { v++; subs.forEach(f => f()); invalidate() }
export const useS = () => { useSyncExternalStore(f => { subs.add(f); return () => { subs.delete(f) } }, () => v); return S }
onAsset(emit)
export const ui = (o: Partial<typeof S>) => { Object.assign(S, o); emit() }
let tt = 0
export const toast = (m: string) => { ui({ toast: m }); clearTimeout(tt); tt = window.setTimeout(() => ui({ toast: '' }), 4200) }

/* ---------- history and saving ---------- */
let lastKey = ''
/** Same `key` in a row folds into one undo step (a drag, a slider). */
export function update(f: (p: Project) => Project, key = '') {
  if (!S.p) return
  const n = f(S.p); if (n === S.p) return
  if (!key || key !== lastKey) { S.past.push(S.p); if (S.past.length > 80) S.past.shift(); S.future = [] }
  lastKey = key; S.p = { ...n, updated: Date.now() }; emit(); save()
}
export const endGesture = () => { lastKey = '' }
const travel = (from: Project[], to: Project[]) => { const p = from.pop(); if (!p || !S.p) return; to.push(S.p); S.p = p; lastKey = ''; S.sel = S.sel.filter(i => p.els.some(e => e.id === i)); S.crop = S.editing = null; emit(); save() }
export const undo = () => travel(S.past, S.future)
export const redo = () => travel(S.future, S.past)
let st = 0
function save() { S.saved = false; clearTimeout(st); st = window.setTimeout(flush, 700) }
export async function flush() {
  clearTimeout(st); const p = S.p; if (!p || S.saved) return
  try { const t = renderStrip(p, 300, undefined, 4).toDataURL('image/jpeg', .8); await db.put('projects', { ...p, thumb: t }); if (S.p === p) { S.saved = true; emit() } } catch { toast('Couldn’t save on this device. Export a project file so you don’t lose your work.') }
}
document.addEventListener('visibilitychange', () => { if (document.hidden) flush() })

/* ---------- open and view ---------- */
export async function openProject(p: Project, fresh = false) {
  S.p = p; S.sel = []; S.past = []; S.future = []; S.crop = S.editing = null; S.saved = !fresh; S.panel = innerWidth < 800 ? null : 'photos'; S.inspect = false; lastKey = ''
  usedAssets(p).forEach(a => loadAsset(a)); fit(); emit(); if (fresh) save()
  refit()
  navigator.storage?.persist?.().catch(() => { })
}
/** Loads any fonts in use, then re-measures text. */
export async function refit() { if (!S.p) return; await ensureFonts(S.p.els); if (!S.p) return; const els = S.p.els.map(e => e.type === 'text' ? fitText(e) : e); if (els.some((e, i) => e !== S.p!.els[i])) S.p = { ...S.p, els }; emit() }
export async function closeProject() { if (S.p) await flush(); S.p = null; emit() }
export function fit(whole = false) {
  const p = S.p; if (!p) return; const b = board(p), all = whole || p.cols, bw = all ? b.w : Math.min(b.w, W * (S.size.w < 700 ? 1.12 : 2.6))
  const z = Math.min((S.size.w - 60) / bw, (S.size.h - 130) / b.h); S.view = { x: all ? b.w / 2 : Math.min(b.w / 2, S.size.w / 2 / z - 30 / z), y: b.h / 2, z }; emit()
}
export function zoomBy(k: number, cx = S.size.w / 2, cy = S.size.h / 2) { const o = S.view, z = Math.min(4, Math.max(.03, o.z * k)); const wx = (cx - S.size.w / 2) / o.z + o.x, wy = (cy - S.size.h / 2) / o.z + o.y; S.view = { z, x: wx - (cx - S.size.w / 2) / z, y: wy - (cy - S.size.h / 2) / z }; clampView(); emit() }
export function clampView() { if (!S.p) return; const b = board(S.p); S.view.x = Math.min(b.w + 200, Math.max(-200, S.view.x)); S.view.y = Math.min(b.h + 200, Math.max(-200, S.view.y)) }
export const activeSlide = () => S.p ? slideAt(S.p, S.view.x, S.view.y) : 0
export function here() { const p = S.p!, i = activeSlide(), q = slidePos(p, i); return { i, x: q.x + W / 2, y: q.y + p.H / 2, left: q.x, top: q.y } }

/* ---------- elements ---------- */
export const selected = () => S.p ? S.p.els.filter(e => S.sel.includes(e.id)) : []
export function patch(ids: string[], f: Partial<El> | ((e: El) => Partial<El>), key = '') {
  update(p => ({ ...p, els: p.els.map(e => { if (!ids.includes(e.id)) return e; const n = { ...e, ...(typeof f === 'function' ? f(e) : f) } as El; return n.type === 'text' ? fitText(n) : n }) }), key)
  if (typeof f === 'object' && ('font' in f || 'bold' in f || 'italic' in f)) refit()
}
export function add(els: El[], o: { select?: boolean; bottom?: boolean } = {}) {
  const n = els.map(e => e.type === 'text' ? fitText(e) : e)
  update(p => ({ ...p, els: o.bottom ? [...n, ...p.els] : [...p.els, ...n] })); if (o.select !== false) S.sel = n.map(e => e.id); emit(); refit()
}
export const remove = (ids = S.sel) => { if (!ids.length) return; update(p => ({ ...p, els: p.els.filter(e => !ids.includes(e.id)) })); ui({ sel: [], crop: null, editing: null, inspect: false }) }
export const duplicate = (ids = S.sel) => { const s = S.p!.els.filter(e => ids.includes(e.id)).map(e => ({ ...e, id: uid(), x: e.x + 40, y: e.y + 40, locked: false })); if (s.length) add(s) }
let clip: El[] = []
export const copy = () => { clip = selected(); return clip.length }
export const paste = () => { if (!clip.length) return false; const h = here(), cx = clip.reduce((a, e) => a + e.x, 0) / clip.length, cy = clip.reduce((a, e) => a + e.y, 0) / clip.length; const far = Math.abs(cx - h.x) > W / 2; add(clip.map(e => ({ ...e, id: uid(), locked: false, x: e.x + (far ? h.x - cx : 40), y: e.y + (far ? h.y - cy : 40) }))); return true }
export function restack(id: string, to: 'up' | 'down' | 'front' | 'back' | number) {
  update(p => { const i = p.els.findIndex(e => e.id === id); if (i < 0) return p; const els = [...p.els], [e] = els.splice(i, 1); const j = to === 'up' ? i + 1 : to === 'down' ? i - 1 : to === 'front' ? els.length : to === 'back' ? 0 : to; els.splice(Math.max(0, Math.min(els.length, j)), 0, e); return { ...p, els } })
}
export function align(how: string) {
  const p = S.p!, s = selected(); if (!s.length) return
  patch(S.sel, e => { const a = e.rot * Math.PI / 180, bw = Math.abs(Math.cos(a)) * e.w + Math.abs(Math.sin(a)) * e.h, bh = Math.abs(Math.sin(a)) * e.w + Math.abs(Math.cos(a)) * e.h, q = slidePos(p, slideAt(p, e.x, e.y)); return how === 'left' ? { x: q.x + bw / 2 } : how === 'right' ? { x: q.x + W - bw / 2 } : how === 'hc' ? { x: q.x + W / 2 } : how === 'top' ? { y: q.y + bh / 2 } : how === 'bottom' ? { y: q.y + p.H - bh / 2 } : { y: q.y + p.H / 2 } })
}

/* ---------- slides ---------- */
/** `order` lists old slide numbers in their new order; null is a new blank slide. */
export function arrangeSlides(order: (number | null)[]) {
  update(p => {
    const slides = order.map(o => o === null ? { id: uid() } : p.slides[o]), np = { ...p, slides }
    const els = p.els.flatMap(e => {
      const wide = e.type === 'texture' ? e.w >= W * .98 : e.w > W * 1.3; if (wide) { if (e.type === 'texture' && Math.abs(e.w - board(p).w) < 4) { const b = board(np); return [{ ...e, w: b.w, x: b.w / 2, h: Math.abs(e.h - board(p).h) < 4 ? b.h : e.h, y: Math.abs(e.h - board(p).h) < 4 ? b.h / 2 : e.y }] } return [e] }
      const o = slideAt(p, e.x, e.y), n = order.indexOf(o); if (n < 0) return []
      const a = slidePos(p, o), b = slidePos(np, n); return [{ ...e, x: e.x + b.x - a.x, y: e.y + b.y - a.y }]
    })
    return { ...np, els }
  })
  S.sel = S.sel.filter(i => S.p!.els.some(e => e.id === i)); emit()
}
const idx = () => S.p!.slides.map((_, i) => i) as (number | null)[]
export function addSlide(after = S.p!.slides.length - 1) {
  const n = S.p!.cols || 1; if (S.p!.slides.length + n > MAX_SLIDES + (S.p!.cols ? 1 : 0)) return toast(`A project holds up to ${MAX_SLIDES} slides.`)
  const o = idx(); o.splice(S.p!.cols ? o.length : after + 1, 0, ...Array(n).fill(null)); arrangeSlides(o)
  const q = slidePos(S.p!, S.p!.cols ? S.p!.slides.length - 1 : after + 1); if (S.p!.cols) fit(); else ui({ view: { ...S.view, x: q.x + W / 2 } })
}
export function removeSlide(i: number) { if (S.p!.cols) { const r = Math.floor(i / 3); if (S.p!.slides.length <= 3) return toast('A wall needs at least one row.'); return arrangeSlides(idx().filter(k => Math.floor(k! / 3) !== r)) } if (S.p!.slides.length < 2) return toast('A project needs at least one slide.'); arrangeSlides(idx().filter(k => k !== i)); clampView(); emit() }
export function moveSlide(i: number, d: number) { const o = idx(), j = i + d; if (j < 0 || j >= o.length) return; [o[i], o[j]] = [o[j], o[i]]; arrangeSlides(o) }
export function duplicateSlide(i: number) {
  const p = S.p!; if (p.slides.length >= MAX_SLIDES) return toast(`A project holds up to ${MAX_SLIDES} slides.`)
  const src = p.els.filter(e => e.w <= W * 1.3 && slideAt(p, e.x, e.y) === i), o = idx(); o.splice(i + 1, 0, null); arrangeSlides(o)
  update(q => ({ ...q, slides: q.slides.map((s, k) => k === i + 1 ? { ...s, bg: q.slides[i].bg } : s), els: [...q.els, ...src.map(e => ({ ...e, id: uid(), x: e.x + W }))] }), 'dup'); endGesture()
}
export function setFormat(id: string, w?: number, h?: number) {
  const f = FORMATS.find(x => x.id === id); w ??= f!.w; h ??= f!.h; const H = Math.round(W * h / w)
  update(p => { const k = H / p.H; return { ...p, format: id, H, out: w!, els: p.els.map(e => { const full = e.type === 'texture' || e.type === 'image' && e.h >= p.H * .97, s = Math.min(1, k); const n = { ...e, y: e.y * k, ...(full ? { h: e.h * k } : { w: e.w * s, h: e.h * s, ...(e.type === 'text' ? { size: e.size * s } : {}) }) } as El; return n.type === 'text' ? fitText(n) : n }) } }); fit()
}

/* ---------- photos ---------- */
export const newestAssets = () => S.p!.media
export async function addFiles(files: Blob[], at?: { x: number; y: number }) {
  const ok = files.filter(f => /^(image|video)\//.test(f.type)); if (!ok.length) return toast('Choose picture or video files.')
  const ids: string[] = []
  for (const [i, f] of ok.entries()) { ui({ busy: `Adding ${i + 1} of ${ok.length}` }); try { ids.push((await importFile(f)).id) } catch (e: any) { toast(e.message) } }
  S.busy = ''; if (ids.length && S.p) placeAssets(ids, at); emit()
}
export function placeAssets(ids: string[], at?: { x: number; y: number }) {
  const p = S.p!, one = S.sel.length === 1 ? p.els.find(e => e.id === S.sel[0]) : undefined
  const target = at ? hit(at.x, at.y, true) : one; const queue = [...ids], fill = new Map<string, string>()
  if (target?.type === 'image' && (!target.assetId || at)) fill.set(target.id, queue.shift()!)
  if (!at) for (const e of p.els.filter((e): e is ImageEl => e.type === 'image' && !e.assetId && !fill.has(e.id)).sort((a, b) => slideAt(p, a.x, a.y) - slideAt(p, b.x, b.y) || a.y - b.y || a.x - b.x)) if (queue.length && (ids.length > 1 || slideAt(p, e.x, e.y) === activeSlide())) fill.set(e.id, queue.shift()!)
  const start = activeSlide(), rest = queue.map((id, n) => {
    const a = getLive(id)!.a, per = queue.length > p.slides.length ? Math.ceil(queue.length / p.slides.length) : 1, s = queue.length === 1 ? start : Math.floor((start + Math.floor(n / per)) % p.slides.length), q = slidePos(p, s)
    const k = Math.min(W * (per > 1 ? .55 : .76) / a.w, p.H * (per > 1 ? .5 : .72) / a.h), j = per > 1 ? n % per : 0
    return mkImage(at?.x ?? q.x + W / 2 + (per > 1 ? ((j % 2) - .5) * W * .4 : 0), at?.y ?? q.y + p.H / 2 + (per > 1 ? (Math.floor(j / 2) + .5 - Math.ceil(per / 2) / 2) * p.H * .42 : 0), a.w * k, a.h * k, { assetId: id })
  })
  update(q => ({ ...q, media: [...new Set([...ids, ...q.media])], els: [...q.els.map(e => fill.has(e.id) ? { ...e, assetId: fill.get(e.id), zoom: 1, ox: 0, oy: 0 } as El : e), ...rest] }))
  ui({ sel: rest.length ? rest.map(e => e.id) : [...fill.keys()].slice(-1) })
}
export const replaceAsset = (el: string, assetId: string) => update(p => ({ ...p, media: [...new Set([assetId, ...p.media])], els: p.els.map(e => e.id === el ? { ...e, assetId, zoom: 1, ox: 0, oy: 0 } as El : e) }))
export function hit(x: number, y: number, imagesOnly = false): El | undefined {
  const els = S.p!.els
  for (let i = els.length - 1; i >= 0; i--) { const e = els[i]; if (e.hidden || e.locked || (imagesOnly && e.type !== 'image')) continue; const a = -e.rot * Math.PI / 180, dx = x - e.x, dy = y - e.y, lx = dx * Math.cos(a) - dy * Math.sin(a), ly = dx * Math.sin(a) + dy * Math.cos(a), pad = Math.min(e.w, e.h) * S.view.z < 24 ? 12 / S.view.z : 0; if (Math.abs(lx) <= e.w / 2 + pad && Math.abs(ly) <= e.h / 2 + pad) return e }
}
/** Stretches a picture over a run of slides so it carries on as people swipe. */
export function span(id: string, n: number) { const p = S.p!; patch([id], e => { const i = Math.min(slideAt(p, e.x - e.w / 2 + 1, e.y), Math.max(0, p.slides.length - n)), q = slidePos(p, i); return p.cols ? { x: board(p).w / 2, y: board(p).h / 2, w: board(p).w, h: board(p).h, rot: 0 } : { x: q.x + n * W / 2, y: p.H / 2, w: n * W, h: p.H, rot: 0 } }) }

export const fillSlide = (id: string) => { const p = S.p!; patch([id], e => { const q = slidePos(p, slideAt(p, e.x, e.y)); return { x: q.x + W / 2, y: q.y + p.H / 2, w: W, h: p.H, rot: 0 } }) }
/** The fold nearest the middle of the screen, or the slide centre when there is only one slide. */
export function nearestFold() { const p = S.p!, n = p.cols ? Math.min(p.cols, p.slides.length) : p.slides.length, h = here(); return n < 2 ? h.x : Math.max(1, Math.min(n - 1, Math.round(S.view.x / W))) * W }

/* ---------- grids ---------- */
type Cell = [number, number, number, number]
export const LAYOUTS: { name: string; cells: Cell[] }[] = [
  { name: 'Full', cells: [[0, 0, 1, 1]] }, { name: 'Two rows', cells: [[0, 0, 1, .5], [0, .5, 1, .5]] }, { name: 'Two columns', cells: [[0, 0, .5, 1], [.5, 0, .5, 1]] },
  { name: 'Three rows', cells: [[0, 0, 1, 1 / 3], [0, 1 / 3, 1, 1 / 3], [0, 2 / 3, 1, 1 / 3]] }, { name: 'Four', cells: [[0, 0, .5, .5], [.5, 0, .5, .5], [0, .5, .5, .5], [.5, .5, .5, .5]] },
  { name: 'Big top', cells: [[0, 0, 1, .62], [0, .62, .5, .38], [.5, .62, .5, .38]] }, { name: 'Big left', cells: [[0, 0, .62, 1], [.62, 0, .38, .5], [.62, .5, .38, .5]] }, { name: 'Steps', cells: [[0, 0, .6, .4], [.6, 0, .4, .4], [0, .4, .4, .6], [.4, .4, .6, .6]] },
  { name: 'Six', cells: [0, 1, 2].flatMap(r => [0, 1].map(c => [c / 2, r / 3, .5, 1 / 3] as Cell)) }, { name: 'Nine', cells: [0, 1, 2].flatMap(r => [0, 1, 2].map(c => [c / 3, r / 3, 1 / 3, 1 / 3] as Cell)) }, { name: 'Centre', cells: [[.14, .16, .72, .68]] }, { name: 'Filmstrip', cells: [[0, 0, 1, .25], [0, .25, 1, .25], [0, .5, 1, .25], [0, .75, 1, .25]] },
]
export function applyLayout(cells: Cell[], gap: number, margin: number, radius: number) {
  const p = S.p!, h = here(), old = p.els.filter((e): e is ImageEl => e.type === 'image' && e.w <= W * 1.3 && slideAt(p, e.x, e.y) === h.i), iw = W - margin * 2, ih = p.H - margin * 2
  const made = cells.map(([x, y, w, k], i) => { const L = x > .001 ? gap / 2 : 0, R = x + w < .999 ? gap / 2 : 0, T = y > .001 ? gap / 2 : 0, B = y + k < .999 ? gap / 2 : 0, cw = w * iw - L - R, ch = k * ih - T - B; return mkImage(h.left + margin + x * iw + L + cw / 2, h.top + margin + y * ih + T + ch / 2, cw, ch, { ph: i + h.i, assetId: old[i]?.assetId, adj: old[i]?.adj ?? {}, radius }) })
  update(q => { const keep = q.els.filter(e => !old.slice(0, cells.length).some(o => o.id === e.id) && !old.some(o => o.id === e.id && !o.assetId)), at = keep.findLastIndex(e => e.type === 'image' && e.w > W * 1.3) + 1; return { ...q, els: [...keep.slice(0, at), ...made, ...keep.slice(at)] } }, 'layout' + h.i); ui({ sel: [] })
}
export const isText = (e?: El): e is TextEl => e?.type === 'text'
export const isImage = (e?: El): e is ImageEl => e?.type === 'image'
