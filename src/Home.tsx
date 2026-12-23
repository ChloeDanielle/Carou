import { useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Copy, FolderInput, FolderOpen, Heart, Trash2 } from 'lucide-react'
import { FORMATS, uid, type Project } from './types'
import { db, deleteProject } from './db'
import { ensureFonts } from './fonts'
import { openProject, toast, ui } from './store'
import { blank, fromTemplate, TAGS, TEMPLATES } from './templates'
import { renderSlide, renderStrip } from './render'
import { Dialog, pickFiles } from './ui'
import { readProjectFile } from './exporter'

const HERO = ['shutter', 'diary', 'weekend', 'loud']
function Leaflet() {
  const [n, setN] = useState(0), [flat, setFlat] = useState(false), ref = useRef<HTMLDivElement>(null), t = TEMPLATES.find(x => x.id === HERO[n])!
  useEffect(() => { let on = true; const p = fromTemplate(t.id); ensureFonts(p.els).then(() => { if (on) ref.current?.querySelectorAll('canvas').forEach((c, i) => renderSlide(p, i, 420, c)) }); return () => { on = false } }, [n])
  return <div className="hero-art"><div ref={ref} className={'leaflet' + (flat ? ' flat' : '')} onPointerEnter={e => e.pointerType === 'mouse' && setFlat(true)} onPointerLeave={e => e.pointerType === 'mouse' && setFlat(false)} onClick={() => setFlat(f => !f)}>{Array.from({ length: 4 }, (_, i) => <canvas key={t.id + i} aria-hidden="true" />)}</div>
    <div className="leafpick">{HERO.map((h, i) => <button key={h} aria-pressed={n === i} onClick={() => setN(i)}>{TEMPLATES.find(x => x.id === h)!.name}</button>)}</div></div>
}
const store = (k: string) => { try { return JSON.parse(localStorage.getItem(k) || '[]') as string[] } catch { return [] } }
const photosIn = (id: string) => fromTemplate(id).els.filter(e => e.type === 'image').length
function TemplatePreview({ id, fav, onFav, onClose }: { id: string; fav: boolean; onFav: () => void; onClose: () => void }) {
  const t = TEMPLATES.find(x => x.id === id)!, [imgs, set] = useState<string[]>([]), [i, setI] = useState(0), tr = useRef<HTMLDivElement>(null), p = useRef(fromTemplate(id)).current
  useEffect(() => { let on = true; ensureFonts(p.els).then(() => { if (on) set(t.cols ? [renderStrip(p, 1100).toDataURL('image/jpeg', .88)] : p.slides.map((_, k) => renderSlide(p, k, 720).toDataURL('image/jpeg', .88))) }); return () => { on = false } }, [])
  const go = (d: number) => tr.current?.scrollBy({ left: d * tr.current.clientWidth, behavior: 'smooth' })
  return <Dialog title={t.name} onClose={onClose}><div className="track tp" ref={tr} tabIndex={0} aria-label="Swipe through the template" style={{ aspectRatio: t.cols ? '12/15' : `1080/${p.H}` }} onScroll={e => setI(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}>{imgs.map((s, k) => <img key={k} src={s} alt={`Slide ${k + 1}`} />)}</div>
    {!t.cols && <div className="swipe"><button className="icon" aria-label="Previous slide" disabled={!i} onClick={() => go(-1)}><ChevronLeft /></button><span>{i + 1} of {t.n}</span><button className="icon" aria-label="Next slide" disabled={i >= t.n - 1} onClick={() => go(1)}><ChevronRight /></button></div>}
    <p className="hint">{t.n} {t.cols ? 'posts' : 'slides'}, {photosIn(id)} photos, {t.format}</p><div className="row"><button className="primary stretch" onClick={() => openProject(fromTemplate(id), true)}>Use template</button><button aria-pressed={fav} onClick={onFav}><Heart />{fav ? 'Saved' : 'Save'}</button></div></Dialog>
}
function FolderDialog({ p, folders, onDone }: { p: Project; folders: string[]; onDone: () => void }) {
  const [n, setN] = useState(''), move = async (folder?: string) => { await db.put('projects', { ...p, folder }); onDone() }
  return <Dialog title="Move to folder" onClose={onDone}><div className="seg wrap">{folders.map(f => <button key={f} aria-pressed={p.folder === f} onClick={() => move(f)}>{f}</button>)}{p.folder && <button onClick={() => move(undefined)}>No folder</button>}</div><form className="row" onSubmit={e => { e.preventDefault(); if (n.trim()) move(n.trim()) }}><label className="field stretch">New folder<input value={n} maxLength={40} onChange={e => setN(e.target.value)} /></label><button className="primary" style={{ alignSelf: 'end' }} disabled={!n.trim()}>Create and move</button></form></Dialog>
}
function Card({ id, onOpen }: { id: string; onOpen: () => void }) {
  const t = TEMPLATES.find(x => x.id === id)!, r = useRef<HTMLCanvasElement>(null)
  useEffect(() => { const io = new IntersectionObserver(([e]) => { if (!e.isIntersecting) return; io.disconnect(); const p = fromTemplate(id); ensureFonts(p.els).then(() => { if (r.current) renderStrip(p, t.cols ? 720 : 400, r.current) }) }, { rootMargin: '300px' }); io.observe(r.current!); return () => io.disconnect() }, [])
  const f = FORMATS.find(x => x.id === t.format)!, ar = t.cols ? (3 * f.w) / (Math.ceil(t.n / 3) * f.h) : t.n * f.w / f.h
  return <button className={'tpl' + (t.cols ? ' tall' : '')} onClick={onOpen}><span className="strip"><canvas ref={r} style={{ aspectRatio: String(ar) }} aria-hidden="true" /></span><b>{t.name}</b><span className="meta">{t.cols ? `${t.n} posts` : `${t.n} slides`}, {t.format}</span></button>
}
export function Home() {
  const [mine, setMine] = useState<Project[]>([]), [tag, setTag] = useState('All'), [del, setDel] = useState<Project | null>(null), [mv, setMv] = useState<Project | null>(null), [folder, setFolder] = useState(''), [shape, setShape] = useState(''), [look, setLook] = useState<string | null>(null), [favs, setFavs] = useState(() => store('carou-favourites')), load = () => db.projects().then(p => setMine(p.sort((a, b) => b.updated - a.updated)), () => toast('This browser is blocking storage, so projects won’t be saved. Turn off private browsing to keep them.'))
  useEffect(() => { load() }, [])
  const folders = [...new Set(mine.flatMap(p => p.folder ? [p.folder] : []))].sort(), inFolder = folders.includes(folder) ? mine.filter(p => p.folder === folder) : mine
  const fav = (id: string) => { const n = favs.includes(id) ? favs.filter(x => x !== id) : [...favs, id]; setFavs(n); try { localStorage.setItem('carou-favourites', JSON.stringify(n)) } catch { } }
  const shown = TEMPLATES.filter(t => (tag === 'All' || (tag === 'Saved' ? favs.includes(t.id) : t.tag === tag)) && (!shape || t.format === shape))
  const imp = () => pickFiles(async f => { ui({ busy: 'Opening project' }); try { await openProject(await readProjectFile(f[0]), true) } catch (e: any) { toast(e.message) } ui({ busy: '' }) }, false, '.carou,.foldout,.zip')
  const copy = async (p: Project) => { await db.put('projects', { ...p, id: uid() + uid(), name: p.name + ' copy', updated: Date.now() }); load() }
  return <div className="home"><header className="mast"><span className="logo"><img src="/icon.svg" alt="" width="30" height="30" />Carou</span><button onClick={imp}><FolderOpen />Open project file</button></header>
    <section className="hero"><div><h1>Make one long picture. Post it as slides.</h1><p>Lay photos, words and stickers across the folds. Carou cuts them into a carousel that carries on with every swipe.</p><button className="primary big" onClick={() => openProject(blank(), true)}>Start a carousel</button><p className="hint">Free, no account, no watermark. Your photos stay on your device.</p></div><Leaflet /></section>
    {mine.length > 0 && <section><h2>Your projects</h2>{folders.length > 0 && <div className="tags" role="group" aria-label="Folders"><button aria-pressed={!folders.includes(folder)} onClick={() => setFolder('')}>All</button>{folders.map(f => <button key={f} aria-pressed={folder === f} onClick={() => setFolder(f)}>{f}</button>)}</div>}<div className="mine">{inFolder.map(p => <article key={p.id}><button className="open" onClick={() => openProject(p)}><span className="strip">{p.thumb && <img src={p.thumb} alt="" />}</span><b>{p.name || 'Untitled'}</b><span className="meta">{p.slides.length} {p.cols ? 'posts' : p.slides.length === 1 ? 'slide' : 'slides'}, {new Date(p.updated).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</span></button><div className="acts"><button className="icon" aria-label={`Duplicate ${p.name}`} title="Duplicate" onClick={() => copy(p)}><Copy /></button><button className="icon" aria-label={`Move ${p.name} to a folder`} title="Move to folder" onClick={() => setMv(p)}><FolderInput /></button><button className="icon" aria-label={`Delete ${p.name}`} title="Delete" onClick={() => setDel(p)}><Trash2 /></button></div></article>)}</div></section>}
    <section><h2>Start blank</h2><div className="formats">{FORMATS.map(f => <button key={f.id} onClick={() => openProject(blank(f.id), true)}><i style={{ aspectRatio: `${f.w}/${f.h}` }} /><b>{f.label}</b><span>{f.use}</span></button>)}<button onClick={() => openProject(blank('4:5', 9, undefined, undefined, 3), true)}><i className="nine" /><b>Profile wall</b><span>Nine posts, one picture</span></button></div></section>
    <section><h2>Start from a template</h2><div className="tags" role="group" aria-label="Filter templates">{[...TAGS, ...(favs.length ? ['Saved'] : [])].map(t => <button key={t} aria-pressed={tag === t} onClick={() => setTag(t)}>{t}</button>)}<select aria-label="Shape" value={shape} onChange={e => setShape(e.target.value)}><option value="">Any shape</option>{[...new Set(TEMPLATES.map(t => t.format))].map(f => <option key={f}>{f}</option>)}</select></div>{shown.length ? <div className="tpls">{shown.map(t => <Card key={t.id} id={t.id} onOpen={() => setLook(t.id)} />)}</div> : <p className="hint">No templates match. Choose “Any shape” or another group.</p>}</section>
    {look && <TemplatePreview key={look} id={look} fav={favs.includes(look)} onFav={() => fav(look)} onClose={() => setLook(null)} />}{mv && <FolderDialog p={mv} folders={folders} onDone={() => { setMv(null); load() }} />}
    {del && <Dialog title={`Delete “${del.name}”?`} onClose={() => setDel(null)}><p>This removes the project and its photos from Carou on this device. It can’t be undone.</p><div className="row"><button className="danger" onClick={async () => { await deleteProject(del.id); setDel(null); load() }}>Delete project</button><button onClick={() => setDel(null)}>Keep it</button></div></Dialog>}</div>
}
