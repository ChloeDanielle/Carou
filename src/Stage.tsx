import { useEffect, useRef } from 'react'
import { ArrowLeft, ArrowRight, Copy, CopyPlus, Crop, Image as Pic, Layers2, Lock, Maximize, Pencil, Plus, SlidersHorizontal, Trash2, Type } from 'lucide-react'
import type { El, ImageEl } from './types'
import { board, slidePos, uid, W } from './types'
import { coverSize, drawBoard, fontStr, layoutText } from './render'
import { S, add, addFiles, addSlide, clampView, duplicate, duplicateSlide, endGesture, fillSlide, fit, hit, invalidate, isImage, isText, moveSlide, onDraw, patch, placeAssets, remove, removeSlide, replaceAsset, restack, selected, ui, useS, zoomBy, toast } from './store'
import { getLive, importFile } from './db'
import { pickFiles } from './ui'

const D = Math.PI / 180, INK = '#ffffff', RED = '#FF4F6D'
type G = { kind: 'move' | 'size' | 'rot' | 'pan' | 'box' | 'draw' | 'crop'; key: string; sx: number; sy: number; els: El[]; hx: number; hy: number; moved: boolean; view: { x: number; y: number }; pts?: number[]; tapSel?: string }
const guides: { x?: number; y?: number }[] = []
let box: { x: number; y: number; w: number; h: number } | null = null, live: number[] | null = null
const toWorld = (sx: number, sy: number) => ({ x: (sx - S.size.w / 2) / S.view.z + S.view.x, y: (sy - S.size.h / 2) / S.view.z + S.view.y })
const toScreen = (x: number, y: number) => ({ x: (x - S.view.x) * S.view.z + S.size.w / 2, y: (y - S.view.y) * S.view.z + S.size.h / 2 })
const local = (e: El, lx: number, ly: number) => { const a = e.rot * D; return { x: e.x + lx * Math.cos(a) - ly * Math.sin(a), y: e.y + lx * Math.sin(a) + ly * Math.cos(a) } }
const HANDLES = [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, -1], [1, 0], [0, 1], [-1, 0]]
const handlesFor = (e: El) => { const s = S.view.z; return HANDLES.filter(([x, y]) => e.type === 'text' ? (x && y) || (x && !y && e.w * s > 40) : (x && y) || ((e.type === 'image' || e.type === 'shape' || e.type === 'texture' || e.type === 'sticker') && (x ? e.h : e.w) * s > 60)) }
const aabb = (e: El) => { const a = e.rot * D, w = Math.abs(Math.cos(a)) * e.w + Math.abs(Math.sin(a)) * e.h, h = Math.abs(Math.sin(a)) * e.w + Math.abs(Math.cos(a)) * e.h; return { l: e.x - w / 2, r: e.x + w / 2, t: e.y - h / 2, b: e.y + h / 2 } }
const union = (els: El[]) => els.map(aabb).reduce((a, b) => ({ l: Math.min(a.l, b.l), r: Math.max(a.r, b.r), t: Math.min(a.t, b.t), b: Math.max(a.b, b.b) }))

function paint(cv: HTMLCanvasElement) {
  const p = S.p; if (!p) return; const c = cv.getContext('2d')!, dpr = Math.min(2, devicePixelRatio || 1), { w, h } = S.size, { x, y, z } = S.view
  if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr) }
  c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height)
  const k = z * dpr; c.setTransform(k, 0, 0, k, cv.width / 2 - x * k, cv.height / 2 - y * k)
  const v = { x: x - w / 2 / z, y: y - h / 2 / z, w: w / z, h: h / z }
  drawBoard(c, p, { scale: k, skip: S.editing, editor: true }, v)
  const crop = S.crop && p.els.find(e => e.id === S.crop)
  if (crop && isImage(crop)) { const l = crop.assetId ? getLive(crop.assetId) : null; if (l?.src) { const { dw, dh, f } = coverSize(crop, l.a.w, l.a.h); c.save(); c.translate(crop.x, crop.y); c.rotate(crop.rot * D); c.scale(crop.flipX ? -1 : 1, crop.flipY ? -1 : 1); c.translate(f.x + crop.ox * (dw - f.w) / 2, f.y + crop.oy * (dh - f.h) / 2); c.globalAlpha = .25; c.drawImage(l.src, -dw / 2, -dh / 2, dw, dh); c.globalAlpha = 1; c.strokeStyle = INK; c.setLineDash([8 / z, 6 / z]); c.lineWidth = 1.5 / z; c.strokeRect(-dw / 2, -dh / 2, dw, dh); c.restore() } }
  if (live && S.brush) { c.strokeStyle = S.brush.color; c.lineWidth = S.brush.w; c.lineCap = c.lineJoin = 'round'; if (S.brush.kind === 'marker') c.globalAlpha = .55; if (S.brush.kind === 'dash') c.setLineDash([S.brush.w * .1, S.brush.w * 2]); c.beginPath(); for (let i = 0; i < live.length; i += 2) c.lineTo(live[i], live[i + 1]); c.stroke(); c.globalAlpha = 1; c.setLineDash([]) }
  { const b = board(p); c.strokeStyle = '#3a3a3a'; c.lineWidth = 1 / z; c.strokeRect(-.5 / z, -.5 / z, b.w + 1 / z, b.h + 1 / z) }
  // fold lines
  c.lineWidth = 1 / z
  p.slides.forEach((_, i) => { const q = slidePos(p, i), b = board(p); if (q.x + W < b.w - 1) { for (const [col, off] of [['rgba(255,255,255,.75)', 0], ['rgba(0,0,0,.75)', 5]] as const) { c.strokeStyle = col; c.setLineDash([5 / z, 5 / z]); c.lineDashOffset = off / z; c.beginPath(); c.moveTo(q.x + W, q.y); c.lineTo(q.x + W, q.y + p.H); c.stroke() } } if (p.cols && q.y + p.H < b.h - 1) { c.strokeStyle = 'rgba(0,0,0,.6)'; c.beginPath(); c.moveTo(q.x, q.y + p.H); c.lineTo(q.x + W, q.y + p.H); c.stroke() } })
  c.setLineDash([]); c.setTransform(dpr, 0, 0, dpr, 0, 0)
  c.strokeStyle = RED; c.lineWidth = 1.5
  for (const g of guides) { c.beginPath(); if (g.x != null) { const X = toScreen(g.x, 0).x; c.moveTo(X, 0); c.lineTo(X, h) } if (g.y != null) { const Y = toScreen(0, g.y).y; c.moveTo(0, Y); c.lineTo(w, Y) } c.stroke() }
  const sel = selected()
  for (const e of sel) {
    if (S.editing === e.id) continue; const s = toScreen(e.x, e.y); c.save(); c.translate(s.x, s.y); c.rotate(e.rot * D); const hw = e.w * z / 2, hh = e.h * z / 2
    c.strokeStyle = '#000'; c.lineWidth = 4; c.strokeRect(-hw, -hh, hw * 2, hh * 2); c.strokeStyle = INK; c.lineWidth = 2; if (e.locked) c.setLineDash([5, 4]); c.strokeRect(-hw, -hh, hw * 2, hh * 2); c.setLineDash([])
    if (sel.length === 1 && !e.locked) { const side = (X: number, Y: number, r: number) => { c.beginPath(); c.arc(X, Y, r, 0, 7); c.fillStyle = '#fff'; c.fill(); c.strokeStyle = '#000'; c.lineWidth = 1.5; c.stroke() }; for (const [a, b] of handlesFor(e)) side(a * hw, b * hh, a && b ? 6 : 4.5); if (!S.crop) { c.beginPath(); c.moveTo(0, hh); c.lineTo(0, hh + 24); c.strokeStyle = '#fff'; c.stroke(); side(0, hh + 26, 7) } }
    c.restore()
  }
  if (box) { const a = toScreen(box.x, box.y); c.fillStyle = 'rgba(255,255,255,.14)'; c.strokeStyle = INK; c.lineWidth = 1; c.fillRect(a.x, a.y, box.w * z, box.h * z); c.strokeRect(a.x, a.y, box.w * z, box.h * z) }
}

function snap(els: El[], dx: number, dy: number, off: boolean) {
  guides.length = 0; if (off) return { dx, dy }; const p = S.p!, u = union(els), ids = new Set(els.map(e => e.id)), th = 7 / S.view.z, xs: number[] = [], ys: number[] = []
  p.slides.forEach((_, i) => { const q = slidePos(p, i); xs.push(q.x, q.x + W / 2, q.x + W); ys.push(q.y, q.y + p.H / 2, q.y + p.H) })
  for (const e of p.els) { if (ids.has(e.id) || e.hidden || e.type === 'texture') continue; const b = aabb(e); if (Math.abs(e.x - els[0].x - dx) > W * 1.5) continue; xs.push(b.l, e.x, b.r); ys.push(b.t, e.y, b.b) }
  const best = (vals: number[], pts: number[]) => { let d = th, at: number | undefined; for (const v of vals) for (const q of pts) if (Math.abs(v - q) < Math.abs(d)) { d = v - q; at = v } return at === undefined ? null : { d, at } }
  const bx = best(xs, [u.l + dx, (u.l + u.r) / 2 + dx, u.r + dx]), by = best(ys, [u.t + dy, (u.t + u.b) / 2 + dy, u.b + dy])
  if (bx) { dx += bx.d; guides.push({ x: bx.at }) } if (by) { dy += by.d; guides.push({ y: by.at }) } return { dx, dy }
}
function resize(e0: El, hx: number, hy: number, px: number, py: number, free: boolean): Partial<El> {
  const a = e0.rot * D, an = local(e0, -hx * e0.w / 2, -hy * e0.h / 2), dx = px - an.x, dy = py - an.y, lx = dx * Math.cos(a) + dy * Math.sin(a), ly = -dx * Math.sin(a) + dy * Math.cos(a), min = 24
  let w = hx ? Math.max(min, lx * hx) : e0.w, h = hy ? Math.max(min, ly * hy) : e0.h
  const done = (w: number, h: number) => { const lx = hx * w / 2, ly = hy * h / 2; return { x: an.x + lx * Math.cos(a) - ly * Math.sin(a), y: an.y + lx * Math.sin(a) + ly * Math.cos(a), w, h } }
  if (e0.type === 'text') { if (hx && hy) { const k = Math.max(8 / e0.size, (lx * hx * e0.w + ly * hy * e0.h) / (e0.w ** 2 + e0.h ** 2)); return { ...done(e0.w * k, e0.h * k), size: e0.size * k } as Partial<El> } const r = done(Math.max(w, e0.size * .6), e0.h); return r }
  if (hx && hy && !free) { const k = Math.max(min / Math.max(e0.w, e0.h), (lx * hx * e0.w + ly * hy * e0.h) / (e0.w ** 2 + e0.h ** 2)); w = e0.w * k; h = e0.h * k }
  const r: any = done(w, h); if (e0.type === 'draw') r.strokeW = e0.strokeW * w / e0.w; return r
}

export function Stage() {
  const s = useS(), p = s.p!, cv = useRef<HTMLCanvasElement>(null), wrap = useRef<HTMLDivElement>(null), g = useRef<G | null>(null), ptrs = useRef(new Map<number, { x: number; y: number }>()), space = useRef(false)
  useEffect(() => {
    let raf = 0; const draw = () => { raf ||= requestAnimationFrame(() => { raf = 0; paint(cv.current!); const vids = playing(); if (vids) draw() }) }
    const playing = () => { let on = false; for (const e of S.p?.els ?? []) if (e.type === 'image' && e.assetId) { const l = getLive(e.assetId); if (l?.a.kind === 'video') { const v = l.src as HTMLVideoElement; if (S.playing && !document.hidden) { on = true; if (v.paused) v.play().catch(() => { }) } else v.pause() } } return on }
    const off = onDraw(draw); draw()
    const ro = new ResizeObserver(([r]) => { const first = S.size.w === 800 && S.size.h === 600, old = S.size.w; S.size = { w: r.contentRect.width, h: r.contentRect.height }; if (first) fit(); else { S.view.x += (S.size.w - old) / 2 / S.view.z; ui({}) } }); ro.observe(wrap.current!)
    const wheel = (e: WheelEvent) => { e.preventDefault(); const r = cv.current!.getBoundingClientRect(); if (e.ctrlKey || e.metaKey) zoomBy(Math.exp(-e.deltaY * (e.deltaMode ? .05 : .008)), e.clientX - r.left, e.clientY - r.top); else { const m = e.deltaMode ? 30 : 1, side = !e.deltaX && !S.p?.cols; S.view.x += (side ? e.deltaY : e.deltaX) * m / S.view.z; if (!side) S.view.y += e.deltaY * m / S.view.z; clampView(); ui({}) } }
    const el = wrap.current!; el.addEventListener('wheel', wheel, { passive: false })
    const kd = (e: KeyboardEvent) => { if (e.code === 'Space' && !/INPUT|TEXTAREA|SELECT|BUTTON/.test((e.target as HTMLElement).tagName)) { space.current = true; e.preventDefault() } }, ku = (e: KeyboardEvent) => { if (e.code === 'Space') space.current = false }
    addEventListener('keydown', kd); addEventListener('keyup', ku)
    return () => { off(); ro.disconnect(); el.removeEventListener('wheel', wheel); removeEventListener('keydown', kd); removeEventListener('keyup', ku); cancelAnimationFrame(raf); for (const e of S.p?.els ?? []) if (e.type === 'image' && e.assetId) (getLive(e.assetId)?.src as any)?.pause?.() }
  }, [])
  const pos = (e: { clientX: number; clientY: number }) => { const r = cv.current!.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top } }
  const pinch = useRef<{ d: number; x: number; y: number } | null>(null)
  const down = (e: React.PointerEvent) => {
    (document.activeElement as HTMLElement)?.blur?.(); const q = pos(e), w = toWorld(q.x, q.y); cv.current!.setPointerCapture(e.pointerId); ptrs.current.set(e.pointerId, q)
    if (ptrs.current.size === 2) { const [a, b] = [...ptrs.current.values()]; pinch.current = { d: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; g.current = null; live = null; box = null; return }
    const mk = (kind: G['kind'], o: Partial<G> = {}): void => { g.current = { kind, key: uid(), sx: q.x, sy: q.y, els: [], hx: 0, hy: 0, moved: false, view: { x: S.view.x, y: S.view.y }, ...o } }
    if (e.button === 1 || space.current) return mk('pan')
    if (e.button === 2) return
    if (S.panel === 'draw') { live = [w.x, w.y]; return mk('draw') }
    const one = selected().length === 1 ? selected()[0] : null, far = e.pointerType === 'touch' ? 20 : 11
    if (S.crop) { if (one && hit(w.x, w.y)?.id === one.id) return mk('crop', { els: [one] }); ui({ crop: null }) }
    if (one && !one.locked) {
      const r = local(one, 0, one.h / 2 + 26 / S.view.z), rs = toScreen(r.x, r.y); if (Math.hypot(rs.x - q.x, rs.y - q.y) < far) return mk('rot', { els: [one] })
      for (const [hx, hy] of handlesFor(one)) { const l = local(one, hx * one.w / 2, hy * one.h / 2), t = toScreen(l.x, l.y); if (Math.hypot(t.x - q.x, t.y - q.y) < far) return mk('size', { els: [one], hx, hy }) }
    }
    // Stay on the selected item when it is under the pointer, so covered items can still be dragged.
    const inSel = selected().find(x => !x.locked && (() => { const a = -x.rot * D, dx = w.x - x.x, dy = w.y - x.y; return Math.abs(dx * Math.cos(a) - dy * Math.sin(a)) <= x.w / 2 && Math.abs(dx * Math.sin(a) + dy * Math.cos(a)) <= x.h / 2 })()), top = hit(w.x, w.y)
    if (e.shiftKey && top) { ui({ sel: S.sel.includes(top.id) ? S.sel.filter(i => i !== top.id) : [...S.sel, top.id] }); return }
    if (inSel) return mk('move', { els: selected().filter(x => !x.locked), tapSel: top?.id })
    if (top) { ui({ sel: [top.id], editing: null }); return mk('move', { els: [top] }) }
    if (S.sel.length || S.editing) ui({ sel: [], editing: null, inspect: false }); mk(e.pointerType === 'touch' ? 'pan' : 'box')
  }
  const move = (e: React.PointerEvent) => {
    const q = pos(e); if (!ptrs.current.has(e.pointerId)) { cursor(q); return } ptrs.current.set(e.pointerId, q)
    if (pinch.current && ptrs.current.size >= 2) { const [a, b] = [...ptrs.current.values()], d = Math.hypot(a.x - b.x, a.y - b.y), x = (a.x + b.x) / 2, y = (a.y + b.y) / 2; S.view.x -= (x - pinch.current.x) / S.view.z; S.view.y -= (y - pinch.current.y) / S.view.z; zoomBy(d / pinch.current.d, x, y); pinch.current = { d, x, y }; return }
    const t = g.current; if (!t) return; if (!t.moved && Math.hypot(q.x - t.sx, q.y - t.sy) < (e.pointerType === 'touch' ? 7 : 3)) return; t.moved = true
    const w = toWorld(q.x, q.y); let dx = (q.x - t.sx) / S.view.z, dy = (q.y - t.sy) / S.view.z
    if (t.kind === 'pan') { S.view = { ...S.view, x: t.view.x - dx, y: t.view.y - dy }; clampView(); ui({}) }
    else if (t.kind === 'move') { if (e.shiftKey) Math.abs(dx) > Math.abs(dy) ? dy = 0 : dx = 0; const n = snap(t.els, dx, dy, e.altKey); patch(t.els.map(x => x.id), x => { const o = t.els.find(y => y.id === x.id)!; return { x: o.x + n.dx, y: o.y + n.dy } }, t.key) }
    else if (t.kind === 'size') patch([t.els[0].id], () => resize(t.els[0], t.hx, t.hy, w.x, w.y, e.shiftKey), t.key)
    else if (t.kind === 'rot') { const o = t.els[0]; let r = Math.atan2(w.y - o.y, w.x - o.x) / D - 90; r = ((r + 540) % 360) - 180; for (const k of [-180, -90, 0, 90, 180]) if (Math.abs(r - k) < 3) r = k; if (e.shiftKey) r = Math.round(r / 15) * 15; patch([o.id], { rot: r === -180 ? 180 : r }, t.key) }
    else if (t.kind === 'crop') { const o = t.els[0] as ImageEl, l = o.assetId ? getLive(o.assetId)?.a : { w: 800, h: 1000 }; if (!l) return; const { dw, dh, f } = coverSize(o, l.w, l.h), a = -o.rot * D, lx = (dx * Math.cos(a) - dy * Math.sin(a)) * (o.flipX ? -1 : 1), ly = (dx * Math.sin(a) + dy * Math.cos(a)) * (o.flipY ? -1 : 1), cl = (v: number) => Math.max(-1, Math.min(1, v)); patch([o.id], { ox: dw - f.w > 1 ? cl(o.ox + lx / ((dw - f.w) / 2)) : 0, oy: dh - f.h > 1 ? cl(o.oy + ly / ((dh - f.h) / 2)) : 0 } as Partial<El>, t.key) }
    else if (t.kind === 'draw') { live!.push(w.x, w.y); invalidate() }
    else if (t.kind === 'box') { const a = toWorld(t.sx, t.sy); box = { x: Math.min(a.x, w.x), y: Math.min(a.y, w.y), w: Math.abs(w.x - a.x), h: Math.abs(w.y - a.y) }; ui({ sel: S.p!.els.filter(x => { const b = aabb(x); return !x.locked && !x.hidden && b.l < box!.x + box!.w && b.r > box!.x && b.t < box!.y + box!.h && b.b > box!.y }).map(x => x.id) }) }
  }
  const up = (e: React.PointerEvent) => {
    ptrs.current.delete(e.pointerId); if (pinch.current) { if (ptrs.current.size < 2) pinch.current = null; return }
    const t = g.current; g.current = null; guides.length = 0; box = null
    if (t?.kind === 'draw' && live) { const L = live; live = null; const xs = L.filter((_, i) => !(i % 2)), ys = L.filter((_, i) => i % 2), x0 = Math.min(...xs), x1 = Math.max(...xs, x0 + 1), y0 = Math.min(...ys), y1 = Math.max(...ys, y0 + 1), w = x1 - x0, h = y1 - y0; add([{ id: uid(), type: 'draw', x: x0 + w / 2, y: y0 + h / 2, w, h, rot: 0, opacity: 1, blend: 'source-over', shadow: 0, pts: L.map((v, i) => i % 2 ? (v - y0) / h : (v - x0) / w), color: S.brush.color, strokeW: S.brush.w, brush: S.brush.kind }], { select: false }) }
    if (t?.kind === 'move' && !t.moved) { if (t.tapSel && !S.sel.includes(t.tapSel) || S.sel.length > 1 && t.tapSel) ui({ sel: [t.tapSel] }); const x = selected()[0]; if (isImage(x) && !x.assetId && S.sel.length === 1) pickFiles(f => addFiles(f)) }
    endGesture(); ui({})
  }
  const cursor = (q: { x: number; y: number }) => { const w = toWorld(q.x, q.y); cv.current!.style.cursor = S.panel === 'draw' ? 'crosshair' : space.current ? 'grab' : hit(w.x, w.y) ? 'move' : 'default' }
  const dbl = (e: React.MouseEvent) => { const q = pos(e), w = toWorld(q.x, q.y), t = selected()[0] ?? hit(w.x, w.y); if (!t || S.panel === 'draw') return; if (isText(t)) ui({ sel: [t.id], editing: t.id }); else if (isImage(t) && t.assetId) ui({ sel: [t.id], crop: t.id }) }
  const drop = (e: React.DragEvent) => { e.preventDefault(); const q = pos(e), w = toWorld(q.x, q.y), id = e.dataTransfer.getData('text/asset'); if (id) return placeAssets([id], w); const f = [...e.dataTransfer.files]; if (f.length) addFiles(f, f.length === 1 ? w : undefined) }
  const sel = selected(), one = sel.length === 1 ? sel[0] : null, ed = s.editing ? p.els.find(e => e.id === s.editing) : null
  let menu = null
  if (sel.length && !s.editing && !g.current?.moved) { const u = union(sel), a = toScreen((u.l + u.r) / 2, u.t), b = toScreen(0, u.b).y, above = a.y > 78, half = Math.min(185, s.size.w / 2 - 6); menu = { left: Math.max(half + 6, Math.min(s.size.w - half - 6, a.x)), top: above ? Math.max(14, a.y - 56) : Math.max(12, Math.min(s.size.h - 60, b + 44)) } }
  return <div className="stage" ref={wrap} onDragOver={e => e.preventDefault()} onDrop={drop}>
    <canvas ref={cv} aria-label="Design board" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onDoubleClick={dbl} onContextMenu={e => e.preventDefault()} />
    {p.slides.map((_, i) => { const q = slidePos(p, i), a = toScreen(q.x, q.y + p.H), w = W * s.view.z; if (a.x > s.size.w || a.x + w < 0 || (p.cols && i % 3)) return null
      return <div key={p.slides[i].id} className="slidebar" style={{ left: a.x, top: p.cols ? a.y - p.H * s.view.z / 2 : a.y + 10, width: p.cols ? undefined : w, transform: p.cols ? 'translate(-110%,-50%)' : undefined }}>
        <b>{p.cols ? `Row ${i / 3 + 1}` : i + 1}</b>{!p.cols && w > 175 && <><button aria-label={`Move slide ${i + 1} left`} title="Move left" disabled={!i} onClick={() => moveSlide(i, -1)}><ArrowLeft /></button><button aria-label={`Move slide ${i + 1} right`} title="Move right" disabled={i === p.slides.length - 1} onClick={() => moveSlide(i, 1)}><ArrowRight /></button><button aria-label={`Duplicate slide ${i + 1}`} title="Duplicate slide" onClick={() => duplicateSlide(i)}><CopyPlus /></button><button aria-label={`Add a slide after ${i + 1}`} title="Add slide after" onClick={() => addSlide(i)}><Plus /></button></>}
        {(p.cols || w > 175) && <button aria-label={p.cols ? 'Delete row' : `Delete slide ${i + 1}`} title={p.cols ? 'Delete row' : 'Delete slide'} onClick={() => removeSlide(i)}><Trash2 /></button>}</div> })}
    {(() => { const b = board(p), a = toScreen(p.cols ? b.w / 2 : b.w, p.cols ? b.h : b.h / 2); return a.x < s.size.w + 40 && <button className="addslide" style={p.cols ? { left: a.x, top: a.y + 14, transform: 'translateX(-50%)' } : { left: a.x + 14, top: a.y, transform: 'translateY(-50%)' }} onClick={() => addSlide()}><Plus />{p.cols ? 'Add row' : <span>Add slide</span>}</button> })()}
    {menu && <div className="ctx" style={menu} role="toolbar" aria-label="Selected item">
      {one && isText(one) && <button title="Edit text" aria-label="Edit text" onClick={() => ui({ editing: one.id })}><Type /></button>}
      {one && isImage(one) && <button title="Replace picture" aria-label="Replace picture" onClick={() => pickFiles(async f => { const id = one.id; try { replaceAsset(id, (await importFile(f[0])).id) } catch (e: any) { toast(e.message) } }, false)}><Pic /></button>}
      {one && isImage(one) && one.assetId && <button title="Reposition picture" aria-label="Reposition picture" aria-pressed={s.crop === one.id} onClick={() => ui({ crop: s.crop ? null : one.id })}><Crop /></button>}
      {one && (isImage(one) || one.type === 'shape') && <button title="Fill the slide" aria-label="Fill the slide" onClick={() => fillSlide(one.id)}><Maximize /></button>}
      <button className="only-small" title="Edit" aria-label="Open settings" onClick={() => ui({ inspect: true, panel: null })}><SlidersHorizontal /></button>
      {one && <button title="Bring forward" aria-label="Bring forward" onClick={() => restack(one.id, 'up')}><Layers2 /></button>}
      <button title="Duplicate" aria-label="Duplicate" onClick={() => duplicate()}><Copy /></button>
      <button title={sel.every(e => e.locked) ? 'Unlock' : 'Lock'} aria-label={sel.every(e => e.locked) ? 'Unlock' : 'Lock'} aria-pressed={sel.every(e => e.locked)} onClick={() => { const v = !sel.every(e => e.locked); patch(S.sel, { locked: v }); if (v) toast('Locked. Unlock it from Layers.') }}><Lock /></button>
      <button title="Delete" aria-label="Delete" onClick={() => remove()}><Trash2 /></button></div>}
    {ed && isText(ed) && (() => { const a = toScreen(ed.x, ed.y), L = layoutText(ed), z = s.view.z; return <textarea autoFocus className="inline" aria-label="Text" value={ed.text} onFocus={e => e.target.select()} onChange={e => patch([ed.id], { text: e.target.value }, 'type' + ed.id)} onBlur={() => { endGesture(); if (!ed.text.trim()) remove([ed.id]); else ui({ editing: null }) }} onKeyDown={e => { e.stopPropagation(); if (e.key === 'Escape') (e.target as HTMLElement).blur() }}
      style={{ left: a.x, top: a.y, width: ed.w, height: Math.max(ed.h, L.h), font: fontStr(ed), lineHeight: `${L.step}px`, letterSpacing: L.ls, color: ed.color, textAlign: ed.align, textTransform: ed.caps ? 'uppercase' : 'none', padding: `${L.pad / 2}px ${L.pad}px`, background: ed.bg || undefined, transform: `translate(-50%,-50%) scale(${z}) rotate(${ed.rot}deg)`, outlineWidth: 2 / z }} /> })()}
    <div className="zoom"><button aria-label="Zoom out" onClick={() => zoomBy(1 / 1.25)}>−</button><button onClick={() => fit(true)} title="Fit everything">{Math.round(s.view.z * 100)}%</button><button aria-label="Zoom in" onClick={() => zoomBy(1.25)}>+</button></div>
    {!p.els.length && s.panel !== 'draw' && <div className="empty"><b>Drop photos anywhere on the board</b><span>Place one across a dashed line and it carries on to the next slide.</span><button className="primary" onClick={() => pickFiles(f => addFiles(f))}><Pencil />Add photos</button></div>}
  </div>
}
