import { useEffect, useState } from 'react'
import { ArrowLeft, Brush, Download, Image, Layers, LayoutGrid, PaintBucket, Pause, Play, Proportions, Redo2, Shapes, Smartphone, Sparkles, Sticker, Type, Undo2, X } from 'lucide-react'
import { S, addFiles, closeProject, copy, duplicate, paste, patch, redo, remove, restack, ui, undo, update, useS, zoomBy, type Panel } from './store'
import { Stage } from './Stage'
import { Inspector, PanelBody } from './Panels'
import { ExportDialog, FormatDialog, Preview } from './Dialogs'
import { getLive } from './db'
const TOOLS: [Exclude<Panel, null>, string, typeof Image][] = [['photos', 'Photos', Image], ['layouts', 'Grids', LayoutGrid], ['text', 'Text', Type], ['stickers', 'Stickers', Sticker], ['shapes', 'Shapes', Shapes], ['textures', 'Textures', Sparkles], ['draw', 'Draw', Brush], ['background', 'Background', PaintBucket], ['layers', 'Layers', Layers]]
export function Editor() {
  const s = useS(), p = s.p!, [dlg, setDlg] = useState<'preview' | 'export' | 'format' | null>(null), small = innerWidth < 800
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (/INPUT|TEXTAREA|SELECT/.test((e.target as HTMLElement).tagName) && (e.target as HTMLInputElement).type !== 'range') return; if (document.querySelector('dialog[open]')) return
      const m = e.metaKey || e.ctrlKey, k = e.key.toLowerCase(), did = () => e.preventDefault()
      if (m && k === 'z') { did(); e.shiftKey ? redo() : undo() } else if (m && k === 'y') { did(); redo() } else if (m && k === 'd') { did(); duplicate() } else if (m && k === 'c') copy(); else if (m && k === 'x') { if (copy()) remove() } else if (m && k === 'a') { did(); ui({ sel: S.p!.els.filter(x => !x.locked && !x.hidden).map(x => x.id) }) } else if (m && (k === '=' || k === '+')) { did(); zoomBy(1.25) } else if (m && k === '-') { did(); zoomBy(.8) }
      else if (k === 'delete' || k === 'backspace') { did(); remove() } else if (k === 'escape') ui({ sel: [], crop: null, editing: null, ...(S.panel === 'draw' ? { panel: 'photos' as Panel } : {}) }); else if (k === ']' && S.sel[0]) restack(S.sel[0], 'up'); else if (k === '[' && S.sel[0]) restack(S.sel[0], 'down')
      else if (k.startsWith('arrow') && S.sel.length && (e.target as HTMLElement).tagName !== 'INPUT') { did(); const d = e.shiftKey ? 20 : 2, dx = k === 'arrowleft' ? -d : k === 'arrowright' ? d : 0, dy = k === 'arrowup' ? -d : k === 'arrowdown' ? d : 0; patch(S.sel, x => x.locked ? {} : { x: x.x + dx, y: x.y + dy }, 'nudge') }
    }
    const pst = (e: ClipboardEvent) => { if (/INPUT|TEXTAREA/.test((e.target as HTMLElement).tagName)) return; const f = [...(e.clipboardData?.files ?? [])]; if (f.length) { e.preventDefault(); addFiles(f) } else if (paste()) e.preventDefault() }
    addEventListener('keydown', key); addEventListener('paste', pst); return () => { removeEventListener('keydown', key); removeEventListener('paste', pst) }
  }, [])
  const hasVid = p.els.some(e => e.type === 'image' && e.assetId && getLive(e.assetId)?.a.kind === 'video'), insp = s.sel.length > 0 && (!small || s.inspect)
  return <div className="editor">
    <header className="top"><button className="icon" aria-label="Back to projects" onClick={closeProject}><ArrowLeft /></button><input className="name" aria-label="Project name" value={p.name} onChange={e => update(q => ({ ...q, name: e.target.value }), 'name')} /><span className="saved" role="status">{s.saved ? 'Saved on this device' : 'Saving'}</span>
      <div className="grow" /><button className="icon" aria-label="Undo" title="Undo" disabled={!s.past.length} onClick={undo}><Undo2 /></button><button className="icon" aria-label="Redo" title="Redo" disabled={!s.future.length} onClick={redo}><Redo2 /></button>{hasVid && <button className="icon" aria-label={s.playing ? 'Pause videos' : 'Play videos'} onClick={() => ui({ playing: !s.playing })}>{s.playing ? <Pause /> : <Play />}</button>}
      <button className="lbl" aria-label="Change size" onClick={() => setDlg('format')}><Proportions /><span>{p.format === 'custom' ? 'Custom' : p.format}</span></button><button className="lbl" aria-label="Preview" onClick={() => setDlg('preview')}><Smartphone /><span>Preview</span></button><button className="primary lbl" aria-label="Export" onClick={() => { ui({ sel: [], editing: null, crop: null }); setDlg('export') }}><Download /><span>Export</span></button></header>
    <nav className="rail" aria-label="Tools">{TOOLS.map(([k, n, I]) => <button key={k} aria-pressed={s.panel === k} onClick={() => ui({ panel: s.panel === k ? null : k, inspect: false, ...(k === 'draw' ? { sel: [], crop: null } : {}) })}><I /><span>{n}</span></button>)}</nav>
    {s.panel && <aside className={'panel' + (s.panel === 'draw' ? ' short' : '')} aria-label={TOOLS.find(t => t[0] === s.panel)![1]}><header><h2>{TOOLS.find(t => t[0] === s.panel)![1]}</h2><button className="icon" aria-label="Close panel" onClick={() => ui({ panel: null })}><X /></button></header><div className="body"><PanelBody /></div></aside>}
    <Stage />
    {insp && <aside className="panel insp" aria-label="Settings for the selected item"><button className="icon shut only-small" aria-label="Close settings" onClick={() => ui({ inspect: false })}><X /></button><div className="body"><Inspector /></div></aside>}
    {dlg === 'preview' && <Preview onClose={() => setDlg(null)} />}{dlg === 'export' && <ExportDialog onClose={() => setDlg(null)} />}{dlg === 'format' && <FormatDialog onClose={() => setDlg(null)} />}
  </div>
}
