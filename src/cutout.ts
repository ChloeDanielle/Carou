import type { Asset } from './types'
import { getLive, importFile } from './db'
// Runs on the person's own device. The library and model (both Apache-2.0) download the first time it is used.
const LIB = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2'
const MODEL = 'Xenova/modnet'
let pipe: any
export async function removeBackground(id: string, on: (m: string) => void): Promise<Asset> {
  const l = getLive(id)!
  try {
    if (!pipe) { on('Downloading the cut-out tool'); const T = await import(/* @vite-ignore */ LIB); pipe = await T.pipeline('background-removal', MODEL, { dtype: 'fp32' }) }
    on('Cutting out the subject'); const r = await pipe(l.url), img = Array.isArray(r) ? r[0] : r, c = img.toCanvas() as HTMLCanvasElement | OffscreenCanvas
    const b: Blob = 'convertToBlob' in c ? await c.convertToBlob({ type: 'image/png' }) : await new Promise(k => (c as HTMLCanvasElement).toBlob(x => k(x!), 'image/png'))
    return await importFile(Object.assign(b, { name: 'Cut-out' }))
  } catch (e) { console.error(e); throw new Error('The cut-out tool couldn’t load. Check your connection, or use “Remove plain backdrop”, which works offline.') }
}
/** Clears a plain backdrop by flooding inwards from the edges. */
export async function removeBackdrop(id: string, tol = 38): Promise<Asset> {
  const l = getLive(id)!, k = Math.min(1, 2000 / Math.max(l.a.w, l.a.h)), w = Math.round(l.a.w * k), h = Math.round(l.a.h * k), cv = document.createElement('canvas'); cv.width = w; cv.height = h
  const c = cv.getContext('2d', { willReadFrequently: true })!; c.drawImage(l.src!, 0, 0, w, h); const im = c.getImageData(0, 0, w, h), d = im.data, seen = new Uint8Array(w * h), st: number[] = []
  let r = 0, g = 0, b = 0, n = 0; const edge = (i: number) => { r += d[i * 4]; g += d[i * 4 + 1]; b += d[i * 4 + 2]; n++; st.push(i) }
  for (let x = 0; x < w; x++) { edge(x); edge((h - 1) * w + x) } for (let y = 0; y < h; y++) { edge(y * w); edge(y * w + w - 1) }
  r /= n; g /= n; b /= n; const dist = (i: number) => Math.hypot(d[i * 4] - r, d[i * 4 + 1] - g, d[i * 4 + 2] - b)
  while (st.length) { const i = st.pop()!; if (seen[i] || dist(i) > tol * 1.5) continue; seen[i] = 1; const x = i % w; if (x) st.push(i - 1); if (x < w - 1) st.push(i + 1); if (i >= w) st.push(i - w); if (i < w * (h - 1)) st.push(i + w) }
  let cut = 0; for (let i = 0; i < seen.length; i++) if (seen[i]) { cut++; d[i * 4 + 3] = Math.round(255 * Math.max(0, Math.min(1, (dist(i) - tol) / (tol * .5)))) }
  if (cut < w * h * .03) throw new Error('No plain backdrop found around the edges of this picture.')
  c.putImageData(im, 0, 0); const blob = await new Promise<Blob>(k2 => cv.toBlob(x => k2(x!), 'image/png')); return importFile(Object.assign(blob, { name: 'Cut-out' }))
}
/** Picks the main colours of a picture. */
export function palette(id: string, n = 6): string[] {
  const l = getLive(id); if (!l?.src) return []; const c = document.createElement('canvas'); c.width = c.height = 40; const q = c.getContext('2d', { willReadFrequently: true })!; q.drawImage(l.src, 0, 0, 40, 40); const d = q.getImageData(0, 0, 40, 40).data
  const b = new Map<number, number[]>(); for (let i = 0; i < d.length; i += 4) { const k = (d[i] >> 5) << 6 | (d[i + 1] >> 5) << 3 | d[i + 2] >> 5, v = b.get(k) ?? [0, 0, 0, 0]; v[0] += d[i]; v[1] += d[i + 1]; v[2] += d[i + 2]; v[3]++; b.set(k, v) }
  const all = [...b.values()].sort((a, z) => z[3] - a[3]).map(v => [v[0] / v[3], v[1] / v[3], v[2] / v[3]]), out: number[][] = []
  for (const v of all) { if (out.every(o => Math.hypot(o[0] - v[0], o[1] - v[1], o[2] - v[2]) > 48)) out.push(v); if (out.length === n) break }
  return out.map(v => '#' + v.map(x => Math.round(x).toString(16).padStart(2, '0')).join(''))
}
