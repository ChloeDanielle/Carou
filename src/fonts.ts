import '@fontsource/familjen-grotesk/latin-400.css'; import '@fontsource/familjen-grotesk/latin-500.css'; import '@fontsource/familjen-grotesk/latin-700.css'
import '@fontsource/anton/latin-400.css'; import '@fontsource/archivo-black/latin-400.css'; import '@fontsource/dm-serif-display/latin-400.css'; import '@fontsource/dm-serif-display/latin-400-italic.css'
import '@fontsource/instrument-serif/latin-400.css'; import '@fontsource/instrument-serif/latin-400-italic.css'
import '@fontsource/playfair-display/latin-400.css'; import '@fontsource/playfair-display/latin-700.css'; import '@fontsource/playfair-display/latin-400-italic.css'
import '@fontsource/caveat/latin-400.css'; import '@fontsource/caveat/latin-700.css'; import '@fontsource/permanent-marker/latin-400.css'
import '@fontsource/space-mono/latin-400.css'; import '@fontsource/space-mono/latin-700.css'; import '@fontsource/syne/latin-400.css'; import '@fontsource/syne/latin-800.css'
import '@fontsource/bebas-neue/latin-400.css'; import '@fontsource/abril-fatface/latin-400.css'; import '@fontsource/pacifico/latin-400.css'; import '@fontsource/shrikhand/latin-400.css'
import '@fontsource/special-elite/latin-400.css'; import '@fontsource/poppins/latin-400.css'; import '@fontsource/poppins/latin-700.css'; import '@fontsource/monoton/latin-400.css'
import '@fontsource/dm-sans/latin-400.css'; import '@fontsource/dm-sans/latin-700.css'; import '@fontsource/dm-sans/latin-400-italic.css'
export const FONTS = ['DM Sans', 'Poppins', 'Familjen Grotesk', 'Syne', 'Archivo Black', 'Anton', 'Bebas Neue', 'Instrument Serif', 'DM Serif Display', 'Playfair Display', 'Abril Fatface', 'Shrikhand', 'Pacifico', 'Caveat', 'Permanent Marker', 'Special Elite', 'Space Mono', 'Monoton']
/** Fonts the person uploaded: css family -> label */
export const customFonts = new Map<string, string>()
export const fontWeight = (font: string, bold: boolean) => bold ? (font === 'Syne' ? 800 : 700) : 400
const done = new Set<string>()
/** Faces used by magazine cut-out letters. */
export const CUT_FONTS = ['Archivo Black', 'Playfair Display', 'Anton', 'Special Elite', 'Abril Fatface', 'DM Sans', 'Shrikhand', 'Bebas Neue']
export async function ensureFonts(els: { type: string; font?: string; bold?: boolean; italic?: boolean; cut?: boolean }[]) {
  const need = new Set<string>()
  for (const e of els) if (e.type === 'text') { const k = `${e.italic ? 'italic ' : ''}${fontWeight(e.font!, !!e.bold)} 40px "${e.font}"`; if (!done.has(k)) need.add(k) }
  if (els.some(e => e.cut)) for (const f of CUT_FONTS) { const k = `400 40px "${f}"`; if (!done.has(k)) need.add(k) }
  if (!need.size) return false
  await Promise.all([...need].map(k => document.fonts.load(k, 'Aa').then(() => done.add(k), () => done.add(k))))
  return true
}
