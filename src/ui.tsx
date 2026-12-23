import { useEffect, useRef, useState, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { endGesture } from './store'
export function pickFiles(on: (f: File[]) => void, multiple = true, accept = 'image/*,video/*') { const i = document.createElement('input'); i.type = 'file'; i.accept = accept; i.multiple = multiple; i.style.display = 'none'; document.body.append(i); i.onchange = () => { if (i.files?.length) on([...i.files]); i.remove() }; i.oncancel = () => i.remove(); i.click() }
export function Slider({ label, value, min, max, step = 1, on, unit = '' }: { label: string; value: number; min: number; max: number; step?: number; on: (v: number) => void; unit?: string }) {
  return <label className="slider"><span>{label}</span><output>{Math.round(value * 100) / 100}{unit}</output><input type="range" min={min} max={max} step={step} value={value} onChange={e => on(+e.target.value)} onPointerUp={endGesture} onKeyUp={endGesture} style={{ ['--f' as any]: `${(value - min) / (max - min) * 100}%`, ['--z' as any]: `${(Math.max(min, Math.min(max, 0)) - min) / (max - min) * 100}%` }} /></label>
}
const BASE = ['#000000', '#ffffff', '#1D2B6B', '#E4482F', '#F27F4B', '#FFD84D', '#4FBF8B', '#4C7DF0', '#8D62D9', '#F4B6D2', '#DDE4D8', '#BFD9EE']
const read = () => { try { return JSON.parse(localStorage.getItem('carou-colours') || '[]') as string[] } catch { return [] } }
let saved = read()
export function Color({ label, value, on, none, extra = [] }: { label: string; value: string; on: (c: string) => void; none?: boolean; extra?: string[] }) {
  const [, re] = useState(0), keep = () => { saved = saved.includes(value) ? saved.filter(c => c !== value) : [value, ...saved].slice(0, 12); try { localStorage.setItem('carou-colours', JSON.stringify(saved)) } catch { } re(n => n + 1) }
  return <fieldset className="color"><legend>{label}</legend><div className="swatches">{none && <button className={'sw none' + (value ? '' : ' on')} aria-label="None" title="None" onClick={() => on('')} />}
    <label className="sw pick" title="Choose any colour" style={{ background: value || '#fff' }}><input type="color" aria-label={label + ': choose any colour'} value={value || '#ffffff'} onChange={e => on(e.target.value)} onBlur={endGesture} /></label>
    {[...new Set([...saved, ...extra, ...BASE])].map(c => <button key={c} className={'sw' + (c.toLowerCase() === value?.toLowerCase() ? ' on' : '')} style={{ background: c }} aria-label={c} title={saved.includes(c) ? c + ' (saved)' : c} onClick={() => { on(c); endGesture() }} />)}</div>
    {value && <button className="link" onClick={keep}>{saved.includes(value) ? 'Remove from my colours' : 'Save to my colours'}</button>}</fieldset>
}
export function Dialog({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const r = useRef<HTMLDialogElement>(null); useEffect(() => { r.current?.showModal(); }, [])
  return <dialog ref={r} className={wide ? 'wide' : ''} aria-label={title} onCancel={e => { e.preventDefault(); onClose() }} onKeyDown={e => e.stopPropagation()} onMouseDown={e => { if (e.target === r.current) onClose() }}><div className="dlg"><header><h2>{title}</h2><button className="icon" aria-label="Close" onClick={onClose}><X /></button></header>{children}</div></dialog>
}
export function Thumb({ draw, deps = [] }: { draw: (c: HTMLCanvasElement) => void; deps?: unknown[] }) { const r = useRef<HTMLCanvasElement>(null); useEffect(() => { if (r.current) draw(r.current) }, deps); return <canvas ref={r} aria-hidden="true" /> }
