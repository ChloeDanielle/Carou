import type { Asset, Project } from './types'
import { uid } from './types'
import { customFonts } from './fonts'
let dbp: Promise<IDBDatabase> | undefined
const open = () => dbp ??= new Promise((ok, no) => { const r = indexedDB.open('carou', 1); r.onupgradeneeded = () => { r.result.createObjectStore('projects', { keyPath: 'id' }); r.result.createObjectStore('assets', { keyPath: 'id' }) }; r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error) })
async function tx<T>(store: string, mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> { const d = await open(); return new Promise((ok, no) => { const t = d.transaction(store, mode), r = f(t.objectStore(store)); t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => no(t.error ?? r.error) }) }
export const db = {
  put: (s: 'projects' | 'assets', v: Project | Asset) => tx(s, 'readwrite', o => o.put(v)),
  del: (s: 'projects' | 'assets', id: string) => tx(s, 'readwrite', o => o.delete(id)),
  project: (id: string) => tx<Project | undefined>('projects', 'readonly', o => o.get(id)),
  projects: () => tx<Project[]>('projects', 'readonly', o => o.getAll()),
  asset: (id: string) => tx<Asset | undefined>('assets', 'readonly', o => o.get(id)),
  assetIds: () => tx<IDBValidKey[]>('assets', 'readonly', o => o.getAllKeys()),
}
export type Live = { a: Asset; src: ImageBitmap | HTMLVideoElement | null; url: string }
const live = new Map<string, Live | 'loading' | 'missing'>()
const listeners = new Set<() => void>()
export const onAsset = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f) } }
const ping = () => listeners.forEach(f => f())
export function getLive(id: string): Live | null { const l = live.get(id); if (!l) { loadAsset(id); return null } return typeof l === 'string' ? null : l }
const pending = new Map<string, Promise<void>>()
export function loadAsset(id: string): Promise<void> {
  if (pending.has(id)) return pending.get(id)!
  live.set(id, 'loading')
  const p = (async () => { try { const a = await db.asset(id); if (!a) throw 0; await activate(a) } catch { live.set(id, 'missing') } ping() })()
  pending.set(id, p); return p
}
async function activate(a: Asset) {
  const url = URL.createObjectURL(a.blob)
  let src: Live['src'] = null
  if (a.kind === 'image') src = await createImageBitmap(a.blob)
  if (a.kind === 'video') src = await videoEl(url)
  live.set(a.id, { a, src, url })
  if (!pending.has(a.id)) pending.set(a.id, Promise.resolve())
}
const videoEl = (url: string) => new Promise<HTMLVideoElement>((ok, no) => { const v = document.createElement('video'); v.muted = true; v.loop = true; v.playsInline = true; v.preload = 'auto'; v.src = url; v.onloadeddata = () => ok(v); v.onerror = () => no(new Error('This browser can’t play that video.')) })
const MAX = 4096
export async function importFile(f: Blob & { name?: string }): Promise<Asset> {
  const id = uid() + uid(), name = f.name ?? 'Photo'
  let a: Asset
  if (f.type.startsWith('video/')) { const url = URL.createObjectURL(f), v = await videoEl(url); a = { id, kind: 'video', blob: f, w: v.videoWidth, h: v.videoHeight, dur: v.duration, name }; URL.revokeObjectURL(url) }
  else {
    let b: ImageBitmap; try { b = await createImageBitmap(f) } catch { throw new Error(`${name} isn’t a picture this browser can open. Try a JPG or PNG.`) }
    const k = Math.min(1, MAX / Math.max(b.width, b.height)), w = Math.round(b.width * k), h = Math.round(b.height * k)
    let alpha = false
    if (!/jpe?g/.test(f.type)) { const t = document.createElement('canvas'); t.width = t.height = 48; const c = t.getContext('2d', { willReadFrequently: true })!; c.drawImage(b, 0, 0, 48, 48); const d = c.getImageData(0, 0, 48, 48).data; for (let i = 3; i < d.length; i += 4) if (d[i] < 250) { alpha = true; break } }
    let blob: Blob = f
    if (k < 1 || !/image\/(jpeg|png|webp)/.test(f.type)) { const t = document.createElement('canvas'); t.width = w; t.height = h; const c = t.getContext('2d')!; c.imageSmoothingQuality = 'high'; c.drawImage(b, 0, 0, w, h); blob = await new Promise(r => t.toBlob(x => r(x!), alpha ? 'image/png' : 'image/jpeg', .93)) }
    a = { id, kind: 'image', blob, w, h, alpha, name }
  }
  await saveAsset(a); return a
}
export async function saveAsset(a: Asset) { try { await db.put('assets', a) } catch { throw new Error('This device is out of storage for Carou. Delete an old project, then try again.') } await activate(a); ping() }
export async function addFont(f: File) {
  const id = uid(); const a: Asset = { id, kind: 'font', blob: f, w: 0, h: 0, name: f.name.replace(/\.\w+$/, '') }
  await regFont(a); await db.put('assets', a); return 'cf-' + id
}
export async function regFont(a: Asset) { const fam = 'cf-' + a.id; if (customFonts.has(fam)) return; const face = new FontFace(fam, await a.blob.arrayBuffer()); await face.load(); document.fonts.add(face); customFonts.set(fam, a.name) }
export async function loadCustomFonts() { for (const id of await db.assetIds()) if (String(id).length === 8) { const a = await db.asset(String(id)); if (a?.kind === 'font') await regFont(a).catch(() => { }) } }
export const usedAssets = (p: Project) => new Set([...p.media, ...p.els.flatMap(e => e.type === 'image' && e.assetId ? [e.assetId] : [])])
export async function deleteProject(id: string) {
  await db.del('projects', id)
  const keep = new Set((await db.projects()).flatMap(p => [...usedAssets(p)]))
  for (const k of await db.assetIds()) { const s = String(k); if (s.length !== 8 && !keep.has(s)) await db.del('assets', s) }
}
