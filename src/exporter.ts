import { zipSync, unzipSync, strToU8, strFromU8 } from 'fflate'
import type { Asset, Project } from './types'
import { slidePos, uid, W } from './types'
import { drawBoard, renderSlide } from './render'
import { db, getLive, loadAsset, saveAsset, usedAssets, regFont } from './db'
import { ensureFonts } from './fonts'

export const safe = (s: string) => s.replace(/[^\p{L}\p{N} _-]/gu, '').trim().replace(/\s+/g, '-') || 'carou'
export function download(b: Blob, name: string) { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000) }
export async function ready(p: Project) { await Promise.all([ensureFonts(p.els), ...[...usedAssets(p)].map(loadAsset)]) }
export const emptySlots = (p: Project) => p.els.filter(e => e.type === 'image' && !e.assetId && !e.hidden).length
export type ImgOpts = { type: 'png' | 'jpeg'; scale: number; only?: number[] }
export async function slideFiles(p: Project, o: ImgOpts, on: (d: number, n: number) => void): Promise<File[]> {
  await ready(p); const list = o.only ?? p.slides.map((_, i) => i), out: File[] = []
  for (const [n, i] of list.entries()) {
    on(n, list.length); await new Promise(r => setTimeout(r))
    const cv = renderSlide(p, i, p.out * o.scale), b = await new Promise<Blob | null>(r => cv.toBlob(r, 'image/' + o.type, .94)); cv.width = 0
    if (!b) throw new Error('This device ran out of memory. Export at standard size instead.')
    // A wall is posted from the bottom-right tile back to the top-left, so number it in posting order.
    const num = p.cols ? p.slides.length - i : i + 1
    out.push(new File([b], `${safe(p.name)}-${String(num).padStart(2, '0')}.${o.type === 'jpeg' ? 'jpg' : 'png'}`, { type: b.type }))
  }
  return out.sort((a, b) => a.name.localeCompare(b.name))
}
export async function zipFiles(files: File[]) { const z: Record<string, Uint8Array> = {}; for (const f of files) z[f.name] = new Uint8Array(await f.arrayBuffer()); return new Blob([zipSync(z, { level: 0 }) as BlobPart], { type: 'application/zip' }) }

/* ---------- video ---------- */
const slideVideos = (p: Project, i?: number) => { const q = i == null ? null : slidePos(p, i); return p.els.flatMap(e => { if (e.type !== 'image' || !e.assetId || e.hidden) return []; const l = getLive(e.assetId); if (l?.a.kind !== 'video') return []; if (q && (e.x + e.w / 2 < q.x || e.x - e.w / 2 > q.x + W || e.y + e.h / 2 < q.y || e.y - e.h / 2 > q.y + p.H)) return []; return [l] }) }
export const videoSlides = (p: Project) => p.slides.map((_, i) => i).filter(i => slideVideos(p, i).length)
export const canVideo = () => 'VideoEncoder' in window
const seek = (v: HTMLVideoElement, t: number) => new Promise<void>(r => { if (Math.abs(v.currentTime - t) < .001 && v.readyState >= 2 && !v.seeking) return r(); const done = () => { v.removeEventListener('seeked', done); clearTimeout(k); r() }, k = setTimeout(done, 1500); v.addEventListener('seeked', done); v.currentTime = t })
async function encode(w: number, h: number, secs: number, draw: (c: CanvasRenderingContext2D, t: number) => Promise<void>, on: (k: number) => void, stop: () => boolean): Promise<File | null> {
  const M = await import('mediabunny'); w = Math.round(w / 2) * 2; h = Math.round(h / 2) * 2
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const c = cv.getContext('2d', { alpha: false })!
  const codec = await M.getFirstEncodableVideoCodec(['avc', 'hevc', 'vp9', 'av1', 'vp8'], { width: w, height: h }); if (!codec) throw new Error('This browser can’t make video files. Try the latest Chrome, Edge or Safari.')
  const mp4 = codec !== 'vp8', target = new M.BufferTarget(), out = new M.Output({ format: mp4 ? new M.Mp4OutputFormat() : new M.WebMOutputFormat(), target }), src = new M.CanvasSource(cv, { codec, bitrate: 12_000_000 })
  out.addVideoTrack(src, { frameRate: 30 }); await out.start(); const n = Math.max(1, Math.round(secs * 30))
  for (let i = 0; i < n; i++) { if (stop()) { await out.cancel(); return null } await draw(c, i / 30); await src.add(i / 30, 1 / 30); if (i % 5 === 0) { on(i / n); await new Promise(r => setTimeout(r)) } }
  await out.finalize(); return new File([target.buffer!], `video.${mp4 ? 'mp4' : 'webm'}`, { type: mp4 ? 'video/mp4' : 'video/webm' })
}
const seekAll = (vs: ReturnType<typeof slideVideos>, t: number) => Promise.all([...new Set(vs)].map(l => seek(l.src as HTMLVideoElement, t % Math.max(.1, (l.a.dur || 1) - .05))))
/** One video that glides along the board, resting on each slide. */
export async function scrollVideo(p: Project, hold: number, on: (k: number) => void, stop: () => boolean) {
  await ready(p); const order = p.slides.map((_, i) => slidePos(p, i)), move = .8, seg = hold + move, secs = order.length * seg - move, vs = slideVideos(p), px = Math.min(1080, p.out), k = px / W
  const f = await encode(px, p.H * k, secs, async (c, t) => { await seekAll(vs, t); const i = Math.min(order.length - 1, Math.floor(t / seg)), u = Math.max(0, (t - i * seg - hold) / move), e = u < .5 ? 4 * u ** 3 : 1 - (-2 * u + 2) ** 3 / 2, a = order[i], b = order[Math.min(i + 1, order.length - 1)], x = a.x + (b.x - a.x) * e, y = a.y + (b.y - a.y) * e; c.setTransform(k, 0, 0, k, -x * k, -y * k); drawBoard(c, p, { scale: k }, { x, y, w: W, h: p.H }) }, on, stop)
  return f && new File([f], `${safe(p.name)}-scroll.${f.name.split('.')[1]}`, { type: f.type })
}
/** One clip for a slide that contains video. */
export async function slideClip(p: Project, i: number, on: (k: number) => void, stop: () => boolean) {
  await ready(p); const vs = slideVideos(p, i), q = slidePos(p, i), px = Math.min(1080, p.out), k = px / W, secs = Math.min(60, Math.max(1, ...vs.map(l => l.a.dur || 1)))
  const f = await encode(px, p.H * k, secs, async (c, t) => { await seekAll(vs, t); c.setTransform(k, 0, 0, k, -q.x * k, -q.y * k); drawBoard(c, p, { scale: k }, { ...q, w: W, h: p.H }) }, on, stop)
  return f && new File([f], `${safe(p.name)}-${String(i + 1).padStart(2, '0')}.${f.name.split('.')[1]}`, { type: f.type })
}

/* ---------- project files ---------- */
const fontIds = (p: Project) => [...new Set(p.els.flatMap(e => e.type === 'text' && e.font.startsWith('cf-') ? [e.font.slice(3)] : []))]
export async function projectFile(p: Project) {
  const z: Record<string, Uint8Array> = {}, meta: any[] = []
  for (const id of [...usedAssets(p), ...fontIds(p)]) { const a = await db.asset(id); if (!a) continue; const { blob, ...m } = a; meta.push({ ...m, mime: blob.type }); z['assets/' + id] = new Uint8Array(await blob.arrayBuffer()) }
  z['project.json'] = strToU8(JSON.stringify({ v: 1, project: { ...p, thumb: undefined }, assets: meta })); return new Blob([zipSync(z, { level: 0 }) as BlobPart], { type: 'application/zip' })
}
export async function readProjectFile(f: Blob): Promise<Project> {
  const bad = new Error('That isn’t a Carou project file. Choose a file ending in .carou.')
  try {
    const z = unzipSync(new Uint8Array(await f.arrayBuffer())), j = JSON.parse(strFromU8(z['project.json'])), p = j.project as Project
    if (!Array.isArray(p?.slides) || !Array.isArray(p.els) || !p.slides.length || p.slides.length > 21 || !(p.H > 0)) throw bad
    for (const m of j.assets) { const { mime, ...a } = m; if (!z['assets/' + a.id]) continue; const full = { ...a, blob: new Blob([z['assets/' + a.id] as BlobPart], { type: mime }) } as Asset; if (full.kind === 'font') { await db.put('assets', full); await regFont(full) } else await saveAsset(full) }
    return { ...p, id: uid() + uid(), updated: Date.now() }
  } catch (e) { throw e instanceof Error && /storage/.test(e.message) ? e : bad }
}
