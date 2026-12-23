export type Ctx = CanvasRenderingContext2D
export const SHAPES = ['rect', 'pill', 'circle', 'arch', 'triangle', 'diamond', 'hexagon', 'star', 'burst', 'heart', 'flower', 'blob', 'cloud', 'ticket', 'torn', 'bubble', 'line', 'arrow']
/** Tall strips that sit on a fold and hide the join between two photos. */
export const EDGES = ['tornedge', 'notebook', 'perforated']
export const MASKS = ['rect', 'pill', 'circle', 'arch', 'heart', 'star', 'flower', 'blob', 'hexagon', 'diamond', 'burst', 'cloud', 'ticket', 'torn']
export const rnd = (seed: number) => () => { seed |= 0; seed = seed + 0x6d2b79f5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }
/** Adds a closed path centred on 0,0. */
export function shapePath(c: Ctx, name: string, w: number, h: number, radius = 0) {
  const X = w / 2, Y = h / 2, m = Math.min(w, h)
  c.beginPath()
  const poly = (n: number, f: (i: number) => [number, number]) => { for (let i = 0; i < n; i++) { const [a, b] = f(i); i ? c.lineTo(a, b) : c.moveTo(a, b) } c.closePath() }
  switch (name) {
    case 'pill': c.roundRect(-X, -Y, w, h, m / 2); break
    case 'circle': c.ellipse(0, 0, X, Y, 0, 0, 7); break
    case 'arch': { const r = Math.min(X, h); c.moveTo(-X, Y); c.lineTo(-X, -Y + r); c.ellipse(0, -Y + r, X, r, 0, Math.PI, 0); c.lineTo(X, Y); c.closePath(); break }
    case 'triangle': poly(3, i => [[0, -Y], [X, Y], [-X, Y]][i] as [number, number]); break
    case 'diamond': poly(4, i => [[0, -Y], [X, 0], [0, Y], [-X, 0]][i] as [number, number]); break
    case 'hexagon': poly(6, i => [Math.cos(i * Math.PI / 3) * X, Math.sin(i * Math.PI / 3) * Y / .866]); break
    case 'star': poly(10, i => { const r = i % 2 ? .45 : 1, a = i * Math.PI / 5 - Math.PI / 2; return [Math.cos(a) * r * X, Math.sin(a) * r * Y] }); break
    case 'burst': poly(32, i => { const r = i % 2 ? .82 : 1, a = i * Math.PI / 16; return [Math.cos(a) * r * X, Math.sin(a) * r * Y] }); break
    case 'heart': c.moveTo(0, Y); c.bezierCurveTo(-X * 1.6, -Y * .05, -X * .95, -Y * 1.45, 0, -Y * .5); c.bezierCurveTo(X * .95, -Y * 1.45, X * 1.6, -Y * .05, 0, Y); c.closePath(); break
    case 'flower': for (let i = 0; i <= 120; i++) { const a = i / 120 * Math.PI * 2, r = .8 + .2 * Math.cos(a * 8); c.lineTo(Math.cos(a) * r * X, Math.sin(a) * r * Y) } c.closePath(); break
    case 'blob': for (let i = 0; i <= 120; i++) { const a = i / 120 * Math.PI * 2, r = .84 + .1 * Math.sin(a * 3 + 1) + .06 * Math.cos(a * 2); c.lineTo(Math.cos(a) * r * X, Math.sin(a) * r * Y) } c.closePath(); break
    case 'cloud': c.moveTo(-X * .7, Y * .8); c.bezierCurveTo(-X * 1.15, Y * .7, -X * 1.1, -Y * .1, -X * .6, -Y * .1); c.bezierCurveTo(-X * .6, -Y * .95, X * .15, -Y * 1.15, X * .3, -Y * .4); c.bezierCurveTo(X * .75, -Y * .7, X * 1.0, -Y * .1, X * .78, Y * .1); c.bezierCurveTo(X * 1.12, Y * .2, X * 1.05, Y * .8, X * .7, Y * .8); c.closePath(); break
    case 'ticket': { const r = m * .13; c.moveTo(-X, -Y); c.lineTo(X, -Y); c.lineTo(X, -r); c.arc(X, 0, r, -Math.PI / 2, Math.PI / 2, true); c.lineTo(X, Y); c.lineTo(-X, Y); c.lineTo(-X, r); c.arc(-X, 0, r, Math.PI / 2, -Math.PI / 2, true); c.closePath(); break }
    case 'torn': { const r = rnd(7), j = m * .022, n = 34; for (let i = 0; i <= n; i++) c.lineTo(-X + w * i / n, -Y + r() * j); for (let i = 1; i <= n; i++) c.lineTo(X - r() * j, -Y + h * i / n); for (let i = 1; i <= n; i++) c.lineTo(X - w * i / n, Y - r() * j * 2); for (let i = 1; i < n; i++) c.lineTo(-X + r() * j, Y - h * i / n); c.closePath(); break }
    case 'bubble': { const b = Y * .62, r = m * .16; c.moveTo(-X + r, -Y); c.arcTo(X, -Y, X, b, r); c.arcTo(X, b, -X, b, r); c.lineTo(-X * .2, b); c.lineTo(-X * .6, Y); c.lineTo(-X * .55, b); c.arcTo(-X, b, -X, -Y, r); c.arcTo(-X, -Y, X, -Y, r); c.closePath(); break }
    case 'tornedge': { const r = rnd(11), n = Math.max(12, Math.round(h / (w * .14))), j = w * .3; for (let i = 0; i <= n; i++) c.lineTo(X - r() * j, -Y + h * i / n); for (let i = n; i >= 0; i--) c.lineTo(-X + r() * j, -Y + h * i / n); c.closePath(); break }
    case 'notebook': { const n = Math.max(4, Math.round(h / (w * .62))), p = h / n; c.moveTo(-X, -Y); c.lineTo(X, -Y); for (let i = 0; i < n; i++) { const y = -Y + p * i; c.lineTo(X, y + p * .3); c.lineTo(X * .62, y + p * .36); c.lineTo(X * .5, y + p * .22); c.lineTo(X * .05, y + p * .22); c.lineTo(X * .05, y + p * .78); c.lineTo(X * .5, y + p * .78); c.lineTo(X * .62, y + p * .64); c.lineTo(X, y + p * .7) } c.lineTo(X, Y); c.lineTo(-X, Y); c.closePath(); break }
    case 'perforated': { const n = Math.max(6, Math.round(h / (w * .42))), p = h / n, r = p * .3; c.moveTo(-X, -Y); c.lineTo(X, -Y); for (let i = 0; i < n; i++) c.arc(X, -Y + p * (i + .5), r, -Math.PI / 2, Math.PI / 2, true); c.lineTo(X, Y); c.lineTo(-X, Y); for (let i = n - 1; i >= 0; i--) c.arc(-X, -Y + p * (i + .5), r, Math.PI / 2, -Math.PI / 2, true); c.closePath(); break }
    case 'line': c.rect(-X, -Y, w, h); break
    case 'arrow': { const a = Math.min(X, Y * 1.6), t = Y * .36; poly(7, i => [[-X, -t], [X - a, -t], [X - a, -Y], [X, 0], [X - a, Y], [X - a, t], [-X, t]][i] as [number, number]); break }
    case 'stamp': { const nx = Math.max(4, Math.round(w / (m * .1))), ny = Math.max(4, Math.round(h / (m * .1))), sx = w / nx, sy = h / ny; c.moveTo(-X, -Y); for (let i = 0; i < nx; i++) c.arc(-X + sx * (i + .5), -Y, sx * .3, Math.PI, 0, true); c.lineTo(X, -Y); for (let i = 0; i < ny; i++) c.arc(X, -Y + sy * (i + .5), sy * .3, -Math.PI / 2, Math.PI / 2, true); c.lineTo(X, Y); for (let i = 0; i < nx; i++) c.arc(X - sx * (i + .5), Y, sx * .3, 0, Math.PI, true); c.lineTo(-X, Y); for (let i = 0; i < ny; i++) c.arc(-X, Y - sy * (i + .5), sy * .3, Math.PI / 2, -Math.PI / 2, true); c.closePath(); break }
    default: radius ? c.roundRect(-X, -Y, w, h, Math.min(radius, m / 2)) : c.rect(-X, -Y, w, h)
  }
}
/** Stickers are drawn in a 100x100 box centred on 0,0. `a` is the main colour, `b` the second. */
type Draw = (c: Ctx, a: string, b: string) => void
const line = (c: Ctx, col: string, w: number, d: string) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.stroke(new Path2D(d)) }
const fill = (c: Ctx, col: string, d: string) => { c.fillStyle = col; c.fill(new Path2D(d)) }
const badge = (t: string, shape: string): Draw => (c, a, b) => { c.fillStyle = a; shapePath(c, shape, 98, 98); c.fill(); c.fillStyle = b; c.font = '400 30px "Archivo Black"'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.save(); c.rotate(-.18); c.fillText(t, 0, 2, 78); c.restore() }
/** Hand-drawn outline stickers, listed separately in the panel. */
export const SCRIBBLES = ['doodleSun', 'bird', 'palm', 'shell', 'icecream', 'coconut', 'cocktail', 'mountain', 'cloudline', 'star2', 'crown', 'butterfly', 'mug', 'cactus', 'fish', 'rays']
export const STICKERS: Record<string, Draw> = {
  doodleSun: (c, a) => line(c, a, 4, 'M18 2C16 14 4 20-8 15-20 10-22-6-12-15-2-22 16-18 18 2M0-28 2-45M22-20 34-33M29 2 47 4M20 23 32 36M-2 27-4 45M-24 18-37 30M-29-2-46-4M-20-22-30-36'),
  bird: (c, a) => line(c, a, 4.5, 'M-46 4C-34-18-14-16-2 8 8-18 28-24 46-10'),
  palm: (c, a) => line(c, a, 4, 'M-2 46C4 22 4 4-2-14M8 46C12 22 10 2-2-14M-2-14C-14-34-34-32-44-14-30-20-14-20-2-14C-18-12-30 0-30 16-20 2-12-8-2-14C6-34 26-38 42-22 26-24 12-22-2-14C16-14 30-4 34 12 22 0 12-8-2-14'),
  shell: (c, a) => line(c, a, 4, 'M-12 40H12L16 28C40 14 46-10 36-26 24-42-24-42-36-26-46-10-40 14-16 28ZM-6 28C-20 8-24-14-22-34M0 28V-38M6 28C20 8 24-14 22-34'),
  icecream: (c, a) => line(c, a, 4, 'M-20-4 0 46 20-4M-26-4C-36-24-22-44 0-44S36-24 26-4C20 4 14 0 10-4 4 6-4 6-10-4-14 2-22 4-26-4M-13 12 8-2M-6 28 14 10M13 12-6-2'),
  coconut: (c, a) => line(c, a, 4, 'M-32-6C-36 28-16 44 0 44S36 28 32-6C22-16-22-16-32-6 -20 6 20 6 32-6M6-8 18-42 34-46M-14 14V22M2 18V27M16 13V21'),
  cocktail: (c, a) => line(c, a, 4, 'M-34-26H34L0 10ZM0 10V42M-18 43H18M-24-15H24M10-20 28-46M-6-18A6 6 0 1 0-6-6 6 6 0 1 0-6-18'),
  mountain: (c, a) => line(c, a, 4, 'M-47 32-14-28 6 6 18-12 47 32ZM-25-8-16-14-10-6-3-10M24-30A8 8 0 1 1 24-29'),
  cloudline: (c, a) => line(c, a, 4, 'M-30 22C-50 20-46-6-28-4-26-28 6-34 14-12 30-20 42-6 34 4 50 8 46 24 30 22Z'),
  star2: (c, a) => line(c, a, 4, 'M-24 40-2-44 26 38-42-10 44-14-26 42'),
  crown: (c, a) => line(c, a, 4.5, 'M-38 30-44-18-20 4 0-34 20 4 44-20 36 30ZM-36 18H37'),
  butterfly: (c, a) => line(c, a, 4, 'M0-18V26M0-18C-6-30-10-36-18-40M0-18C6-30 10-36 18-40M0-8C-16-38-48-34-44-10-42 6-18 6 0 0-26 6-32 30-20 34-8 36-2 18 0 8M0-8C16-38 48-34 44-10 42 6 18 6 0 0 26 6 32 30 20 34 8 36 2 18 0 8'),
  mug: (c, a) => line(c, a, 4, 'M-32-10H20V24C20 38-32 38-32 24ZM20-2C42-6 42 22 20 18M-18-20C-26-30-10-34-18-44M0-20C-8-30 8-34 0-44'),
  cactus: (c, a) => line(c, a, 4, 'M-12 24V-30C-12-46 12-46 12-30V24M-12 6H-24C-32 6-34 0-34-14-34-22-22-22-22-14V-6H-12M12-2H22V-16C22-24 34-24 34-16-34 34M34-16C34 4 32 10 22 10H12M-24 24H24L18 46H-18Z'.replace('-34 34M34', '4 0M34')),
  fish: (c, a) => line(c, a, 4, 'M-44 0C-24-28 12-26 28 0 12 26-24 28-44 0ZM28 0 46-18V18ZM-26-6V-5M-12-14C-4-6-4 6-12 14'),
  rays: (c, a) => line(c, a, 6, 'M-34 30-46 40M-28 4-46-2M-10-16-18-40M14-18 20-42M32 0 46-10'),
  sparkle: (c, a) => fill(c, a, 'M0-48C5-12 12-5 48 0 12 5 5 12 0 48-5 12-12 5-48 0-12-5-5-12 0-48Z'),
  sparkles: (c, a) => { fill(c, a, 'M-12-38C-8-9-3-4 26 0-3 4-8 9-12 38-16 9-21 4-50 0-21-4-16-9-12-38Z'); fill(c, a, 'M32-46C34-32 36-30 48-28 36-26 34-24 32-10 30-24 28-26 16-28 28-30 30-32 32-46Z'); fill(c, a, 'M34 14C36 28 38 30 50 32 38 34 36 36 34 50 32 36 30 34 18 32 30 30 32 28 34 14Z') },
  smiley: (c, a, b) => { c.fillStyle = a; c.beginPath(); c.arc(0, 0, 47, 0, 7); c.fill(); c.fillStyle = b; c.beginPath(); c.ellipse(-15, -12, 5, 11, 0, 0, 7); c.ellipse(15, -12, 5, 11, 0, 0, 7); c.fill(); line(c, b, 6, 'M-27 12C-16 34 16 34 27 12') },
  daisy: (c, a, b) => { c.fillStyle = a; for (let i = 0; i < 8; i++) { c.save(); c.rotate(i * Math.PI / 4); c.beginPath(); c.ellipse(0, -30, 13, 19, 0, 0, 7); c.fill(); c.restore() } c.fillStyle = b; c.beginPath(); c.arc(0, 0, 15, 0, 7); c.fill() },
  tulip: (c, a, b) => { line(c, b, 6, 'M0 0V48M0 40C-22 38-26 20-28 10M0 40C20 38 24 24 26 14'); fill(c, a, 'M-24-44C-14-40-8-34 0-46 8-34 14-40 24-44 28-10 18 4 0 4-18 4-28-10-24-44Z') },
  heart: (c, a) => { c.fillStyle = a; shapePath(c, 'heart', 90, 84); c.fill() },
  hearts: (c, a) => line(c, a, 7, 'M-8 38C-60 4-44-40-8-16 28-40 44 4-8 38M28-20C6-34 14-52 28-42 42-52 50-34 28-20'),
  bolt: (c, a) => fill(c, a, 'M12-48-30 8H-4L-14 48 30-12H4Z'),
  sun: (c, a) => { c.fillStyle = a; c.beginPath(); c.arc(0, 0, 21, 0, 7); c.fill(); for (let i = 0; i < 12; i++) { c.save(); c.rotate(i * Math.PI / 6); line(c, a, 6, 'M0-31V-45'); c.restore() } },
  moon: (c, a) => fill(c, a, 'M12-46A47 47 0 1 0 44 24 38 38 0 0 1 12-46Z'),
  wave: (c, a) => line(c, a, 9, 'M-46 0C-38-24-30-24-23 0S-8 24 0 0 15-24 23 0 38 24 46 0'),
  squiggle: (c, a) => line(c, a, 7, 'M-46 20C-30-50-10-40-18 6-24 40-2 40 4 0 10-36 30-34 24 4 20 34 38 30 46 10'),
  loop: (c, a) => line(c, a, 6, 'M-46 26C-10 34 26 8 18-18 12-38-14-32-12-8-9 24 28 22 46 4M34-4 46 4 38 18'),
  arrow: (c, a) => line(c, a, 8, 'M-44 18C-20-24 14-28 42 4M44-22 42 4 16 4'),
  swipe: (c, a) => line(c, a, 9, 'M-44 0H40M16-24 42 0 16 24'),
  circled: (c, a) => line(c, a, 5, 'M10-40C-34-46-52-18-44 10-34 44 30 46 44 10 54-22 14-46-22-32'),
  underline: (c, a) => line(c, a, 7, 'M-46-6C-14-14 18-14 46-8-6-6-22 2-30 10-8 4 10 6 24 8'),
  check: (c, a, b) => { c.fillStyle = a; c.beginPath(); c.arc(0, 0, 46, 0, 7); c.fill(); line(c, b, 11, 'M-20 2-5 17 22-15') },
  cross: (c, a) => line(c, a, 13, 'M-34-34C-10-8 10 12 34 34M34-36C10-12-10 10-36 36'),
  tape: (c, a) => { c.globalAlpha *= .82; c.fillStyle = a; c.beginPath(); c.moveTo(-48, -14); c.lineTo(48, -14); for (let i = 0; i <= 6; i++) c.lineTo(i % 2 ? 45 : 48, -14 + i * 28 / 6); c.lineTo(-48, 14); for (let i = 0; i <= 6; i++) c.lineTo(i % 2 ? -45 : -48, 14 - i * 28 / 6); c.fill(); c.globalAlpha *= .25; c.fillStyle = '#fff'; c.fillRect(-46, -9, 92, 5) },
  clip: (c, a) => line(c, a, 5, 'M-12-18V26C-12 48 18 48 18 26V-28C18-48-20-48-20-28V22'),
  pin: (c, a, b) => { line(c, '#7C86A8', 4, 'M4 8 22 46'); c.fillStyle = a; c.beginPath(); c.arc(-6, -14, 25, 0, 7); c.fill(); c.fillStyle = b; c.globalAlpha *= .6; c.beginPath(); c.arc(-14, -23, 7, 0, 7); c.fill() },
  eye: (c, a, b) => { fill(c, b, 'M-46 0C-20-34 20-34 46 0 20 34-20 34-46 0Z'); line(c, a, 6, 'M-46 0C-20-34 20-34 46 0 20 34-20 34-46 0Z'); c.fillStyle = a; c.beginPath(); c.arc(0, 0, 15, 0, 7); c.fill() },
  cherry: (c, a, b) => { line(c, b, 5, 'M-20 14C-16-16 2-34 22-42 20-20 24 0 24 12'); c.fillStyle = a; c.beginPath(); c.arc(-22, 26, 20, 0, 7); c.fill(); c.beginPath(); c.arc(25, 28, 19, 0, 7); c.fill(); fill(c, b, 'M22-42C34-52 48-44 48-32 36-28 26-32 22-42Z') },
  camera: (c, a, b) => { c.fillStyle = a; c.beginPath(); c.roundRect(-46, -24, 92, 60, 10); c.rect(-18, -36, 36, 16); c.fill(); c.fillStyle = b; c.beginPath(); c.arc(0, 6, 21, 0, 7); c.fill(); c.fillStyle = a; c.beginPath(); c.arc(0, 6, 12, 0, 7); c.fill() },
  plane: (c, a) => fill(c, a, 'M-46 6 46-40 18 42 2 16 24-14-10 10Z'),
  new: badge('NEW', 'burst'), sale: badge('SALE', 'burst'), free: badge('FREE', 'flower'), wow: badge('WOW', 'star'),
}
