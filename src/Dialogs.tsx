import { useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Download, Share2 } from 'lucide-react'
import { S, setFormat, toast, update, useS } from './store'
import { FORMATS, type Project } from './types'
import { renderSlide } from './render'
import { Dialog } from './ui'
import { canVideo, download, emptySlots, projectFile, ready, safe, scrollVideo, slideClip, slideFiles, videoSlides, zipFiles } from './exporter'

export function Preview({ onClose }: { onClose: () => void }) {
  const p = S.p!, [i, setI] = useState(0), [mode, setMode] = useState<'post' | 'profile'>(p.cols ? 'profile' : 'post'), tr = useRef<HTMLDivElement>(null), [imgs, setImgs] = useState<string[]>([])
  useEffect(() => { let on = true; ready(p).then(() => { if (on) setImgs(p.slides.map((_, k) => renderSlide(p, k, 760).toDataURL('image/jpeg', .88))) }); return () => { on = false } }, [])
  const go = (d: number) => tr.current?.scrollBy({ left: d * tr.current.clientWidth, behavior: 'smooth' })
  return <Dialog title="Preview" onClose={onClose}><div className="seg"><button aria-pressed={mode === 'post'} onClick={() => setMode('post')}>As a post</button><button aria-pressed={mode === 'profile'} onClick={() => setMode('profile')}>On a profile</button></div>
    <div className="phone">{mode === 'post' ? <><div className="who"><i />your.name</div><div className="track" ref={tr} tabIndex={0} aria-label="Swipe through slides" style={{ aspectRatio: `1080/${p.H}` }} onScroll={e => setI(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}>{imgs.map((s, k) => <img key={k} src={s} alt={`Slide ${k + 1}`} />)}</div>
      <div className="swipe"><button className="icon" aria-label="Previous slide" disabled={!i} onClick={() => go(-1)}><ChevronLeft /></button><span>{i + 1} of {p.slides.length}</span><button className="icon" aria-label="Next slide" disabled={i >= p.slides.length - 1} onClick={() => go(1)}><ChevronRight /></button></div>{p.caption && <p className="capt">{p.caption}</p>}</>
      : <><div className="who"><i />your.name</div><div className="wall">{(p.cols ? imgs : [imgs[0]]).map((s, k) => s && <img key={k} src={s} alt="" />)}{!p.cols && Array.from({ length: 8 }, (_, k) => <i key={k} />)}</div><p className="hint">Profiles crop each cover to 3:4 from the middle.</p></>}</div></Dialog>
}

export function ExportDialog({ onClose }: { onClose: () => void }) {
  useS(); const p = S.p!, [what, setWhat] = useState<'images' | 'video' | 'project'>('images'), [type, setType] = useState<'png' | 'jpeg'>('jpeg'), [scale, setScale] = useState(1), [hold, setHold] = useState(1.6), [sel, setSel] = useState(() => new Set(p.slides.map((_, i) => i))), [prog, setProg] = useState<{ m: string; k: number } | null>(null), [files, setFiles] = useState<File[]>([]), stop = useRef(false), empty = emptySlots(p), vids = videoSlides(p)
  useEffect(() => () => { stop.current = true }, [])
  const reset = () => setFiles([])
  const make = async () => {
    stop.current = false; setFiles([])
    try {
      if (what === 'project') { setProg({ m: 'Packing your project', k: .5 }); download(await projectFile(p), safe(p.name) + '.carou'); toast('Project file downloaded.') }
      else if (what === 'video') { const f = await scrollVideo(p, hold, k => setProg({ m: 'Making the video', k }), () => stop.current); if (f) setFiles([f]) }
      else {
        const out = await slideFiles(p, { type, scale, only: [...sel].sort((a, b) => a - b) }, (d, n) => setProg({ m: `Slide ${d + 1} of ${n}`, k: d / n }))
        if (canVideo()) for (const i of vids.filter(i => sel.has(i))) { const c = await slideClip(p, i, k => setProg({ m: `Video for slide ${i + 1}`, k }), () => stop.current); if (stop.current) break; if (c) { const at = out.findIndex(f => f.name.includes(`-${String(i + 1).padStart(2, '0')}.`)); out.splice(at < 0 ? out.length : at, at < 0 ? 0 : 1, c) } }
        if (!stop.current) setFiles(out)
      }
    } catch (e: any) { toast(e.message || 'The export didn’t finish. Try again at standard size.') } setProg(null)
  }
  const save = async () => { if (files.length === 1) download(files[0], files[0].name); else download(await zipFiles(files), safe(p.name) + '.zip'); toast(files.length === 1 ? 'Downloaded.' : 'Downloaded as a zip file.') }
  const canShare = files.length > 0 && !!navigator.canShare?.({ files }), share = async () => { try { if (p.caption) await navigator.clipboard?.writeText(p.caption).catch(() => { }); await navigator.share({ files }) } catch (e: any) { if (e.name !== 'AbortError') toast('Sharing didn’t work here. Download the files instead.') } }
  const out = `${Math.round(p.out * scale)} × ${Math.round(p.H * p.out / 1080 * scale)} px`
  return <Dialog title="Export" onClose={onClose} wide><div className="seg"><button aria-pressed={what === 'images'} onClick={() => { setWhat('images'); reset() }}>Slides</button><button aria-pressed={what === 'video'} onClick={() => { setWhat('video'); reset() }}>Scrolling video</button><button aria-pressed={what === 'project'} onClick={() => { setWhat('project'); reset() }}>Project file</button></div>
    {what === 'images' && <><div className="picks">{p.slides.map((s, i) => <label key={s.id} className={sel.has(i) ? 'on' : ''}><input type="checkbox" checked={sel.has(i)} onChange={() => { const n = new Set(sel); n.has(i) ? n.delete(i) : n.add(i); setSel(n); reset() }} /><Mini p={p} i={i} /><span>{i + 1}</span></label>)}</div>
      <div className="row"><div className="seg"><button aria-pressed={type === 'jpeg'} onClick={() => { setType('jpeg'); reset() }}>JPG</button><button aria-pressed={type === 'png'} onClick={() => { setType('png'); reset() }}>PNG</button></div><div className="seg"><button aria-pressed={scale === 1} onClick={() => { setScale(1); reset() }}>Standard</button><button aria-pressed={scale === 2} onClick={() => { setScale(2); reset() }}>Double size</button></div></div><p className="hint">{out}. No watermark.{vids.length ? canVideo() ? ' Slides with video export as silent video clips.' : ' This browser can only export the still frame of video slides.' : ''}{p.cols ? ' Files are numbered in posting order: post 01 first.' : ''}</p></>}
    {what === 'video' && <><p className="hint">One silent MP4 that glides from slide to slide, for Reels, TikTok or Stories.</p><label className="slider"><span>Time on each slide</span><output>{hold} s</output><input type="range" min={.4} max={5} step={.2} value={hold} style={{ ['--f' as any]: `${(hold - .4) / 4.6 * 100}%`, ['--z' as any]: '0%' }} onChange={e => { setHold(+e.target.value); reset() }} /></label></>}
    {what === 'project' && <p className="hint">Saves everything, photos included, in one file. Open it in Carou on another device, or keep it as a backup.</p>}
    {what !== 'project' && empty > 0 && <p className="warn">{empty} {empty === 1 ? 'frame still has' : 'frames still have'} the sample picture. Add your own photos, or delete the frames you don’t need.</p>}
    {what !== 'project' && <label className="field">Caption<textarea rows={3} maxLength={2200} placeholder="Write it here and copy it when you post" value={p.caption} onChange={e => update(q => ({ ...q, caption: e.target.value }), 'cap')} /><small>{p.caption.length} of 2,200 characters{p.caption && <button className="link" onClick={() => navigator.clipboard.writeText(p.caption).then(() => toast('Caption copied.'), () => toast('Copying is blocked in this browser.'))}>Copy caption</button>}</small></label>}
    {prog ? <div className="prog" role="status"><progress value={prog.k} /><span>{prog.m}</span><button onClick={() => { stop.current = true }}>Stop</button></div> : files.length ? <div className="done"><b>{files.length === 1 ? files[0].name : `${files.length} files ready`}</b><div className="row">{canShare && <button className="primary" onClick={share}><Share2 />Share to an app</button>}<button className={canShare ? '' : 'primary'} onClick={save}><Download />Download</button></div>{canShare && <p className="hint">Choose Instagram, TikTok or another app from the list. Your caption is copied, ready to paste.</p>}</div>
      : <button className="primary big" disabled={what === 'images' && !sel.size} onClick={make}>{what === 'images' ? `Make ${sel.size} ${sel.size === 1 ? 'slide' : 'slides'}` : what === 'video' ? 'Make video' : 'Download project file'}</button>}</Dialog>
}
function Mini({ p, i }: { p: Project; i: number }) { const r = useRef<HTMLCanvasElement>(null); useEffect(() => { renderSlide(p, i, 150, r.current!) }, []); return <canvas ref={r} aria-hidden="true" /> }

export function FormatDialog({ onClose }: { onClose: () => void }) {
  const p = S.p!, [w, setW] = useState(p.out), [h, setH] = useState(Math.round(p.H * p.out / 1080)), ok = w >= 200 && h >= 200 && w <= 4000 && h <= 4000 && h / w <= 3 && w / h <= 3
  return <Dialog title="Change size" onClose={onClose}><p className="hint">Your design is refitted to the new shape. Undo brings the old one back.</p><div className="formats">{FORMATS.map(f => <button key={f.id} aria-pressed={p.format === f.id} onClick={() => { setFormat(f.id); onClose() }}><i style={{ aspectRatio: `${f.w}/${f.h}` }} /><b>{f.label}</b><span>{f.use}</span></button>)}</div>
    <h3>Custom size</h3><form className="row" onSubmit={e => { e.preventDefault(); if (ok) { setFormat('custom', w, h); onClose() } }}><label className="field">Width<input type="number" value={w} onChange={e => setW(+e.target.value)} /></label><label className="field">Height<input type="number" value={h} onChange={e => setH(+e.target.value)} /></label><button disabled={!ok}>Use this size</button></form>{!ok && <p className="warn">Use 200 to 4,000 pixels a side, no more than three times longer than wide.</p>}</Dialog>
}
