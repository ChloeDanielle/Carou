import type { Adj } from './types'
export const ADJ: { k: keyof Adj; label: string; min: number }[] = [
  { k: 'exposure', label: 'Exposure', min: -100 }, { k: 'contrast', label: 'Contrast', min: -100 }, { k: 'highlights', label: 'Highlights', min: -100 }, { k: 'shadows', label: 'Shadows', min: -100 },
  { k: 'saturation', label: 'Saturation', min: -100 }, { k: 'warmth', label: 'Warmth', min: -100 }, { k: 'tint', label: 'Tint', min: -100 }, { k: 'fade', label: 'Fade', min: 0 },
  { k: 'vignette', label: 'Vignette', min: 0 }, { k: 'grain', label: 'Grain', min: 0 }, { k: 'sharpen', label: 'Sharpen', min: 0 }, { k: 'blur', label: 'Blur', min: 0 }]
export const LOOKS: { name: string; adj: Partial<Adj> }[] = [
  { name: 'Original', adj: {} },
  { name: 'Instant film', adj: { exposure: 10, contrast: -12, saturation: -12, warmth: 18, tint: -10, fade: 34, vignette: 22, grain: 14 } },
  { name: 'Disposable', adj: { exposure: 16, contrast: 30, saturation: 20, warmth: 10, shadows: -14, vignette: 42, grain: 34 } },
  { name: 'Golden hour', adj: { exposure: 8, warmth: 48, saturation: 14, highlights: -16, shadows: 16, fade: 8 } },
  { name: 'Matte', adj: { contrast: -14, saturation: -22, fade: 42, shadows: 14 } },
  { name: 'Mono', adj: { saturation: -100, contrast: 14 } },
  { name: 'Newsprint', adj: { saturation: -100, contrast: 55, grain: 48, vignette: 14 } },
  { name: 'Sea glass', adj: { warmth: -30, tint: -22, saturation: -8, fade: 16, highlights: 10 } },
  { name: 'Rosewater', adj: { tint: 34, warmth: 12, exposure: 8, contrast: -8, fade: 14 } },
  { name: 'Vivid', adj: { saturation: 42, contrast: 18, sharpen: 24 } },
  { name: 'Dusk', adj: { exposure: -16, warmth: -14, tint: 24, contrast: 12, vignette: 30 } },
  { name: 'Dreamy', adj: { blur: 6, exposure: 14, contrast: -14, fade: 20, warmth: 12 } }]
export const adjActive = (a: Partial<Adj>) => Object.values(a).some(v => v)
const FS = `precision highp float;varying vec2 v;uniform sampler2D t;uniform vec2 px;uniform float exposure,contrast,saturation,warmth,tint,highlights,shadows,fade,vignette,grain,sharpen;
float r(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
void main(){vec4 s=texture2D(t,v);vec3 c=s.rgb;
if(sharpen>0.){vec3 n=(texture2D(t,v+vec2(px.x,0.)).rgb+texture2D(t,v-vec2(px.x,0.)).rgb+texture2D(t,v+vec2(0.,px.y)).rgb+texture2D(t,v-vec2(0.,px.y)).rgb)*.25;c+=(c-n)*sharpen*2.5;}
c*=pow(2.,exposure*1.3);c.r*=1.+warmth*.22;c.b*=1.-warmth*.22;c.g*=1.-tint*.16;c.rb*=1.+tint*.06;
float l=dot(c,vec3(.299,.587,.114));c+=shadows*.35*(1.-smoothstep(0.,.55,l))*(.3+l);c+=highlights*.3*smoothstep(.45,1.,l);
c=(c-.5)*(1.+contrast*.85)+.5;l=dot(c,vec3(.299,.587,.114));c=mix(vec3(l),c,1.+saturation);
c=mix(c,c*.72+.17,fade);vec2 d=v-.5;c*=1.-vignette*smoothstep(.12,.62,dot(d,d)*1.5);
if(grain>0.)c+=(r(floor(v/max(px,vec2(1./1400.))))-.5)*grain*.38;
c=clamp(c,0.,1.);gl_FragColor=vec4(c*s.a,s.a);}`
let gl: WebGLRenderingContext | null | undefined, cv: HTMLCanvasElement, U: Record<string, WebGLUniformLocation | null> = {}
function init() {
  cv = document.createElement('canvas'); gl = cv.getContext('webgl', { preserveDrawingBuffer: true, premultipliedAlpha: true })
  if (!gl) return
  cv.addEventListener('webglcontextlost', () => { gl = undefined })
  const p = gl.createProgram()!
  for (const [ty, src] of [[gl.VERTEX_SHADER, 'attribute vec2 p;varying vec2 v;void main(){v=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}'], [gl.FRAGMENT_SHADER, FS]] as const) { const s = gl.createShader(ty)!; gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s) }
  gl.linkProgram(p); gl.useProgram(p)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)
  const loc = gl.getAttribLocation(p, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0)
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
  for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v)
  U = {}; for (const k of ['px', ...ADJ.map(a => a.k)]) U[k] = gl.getUniformLocation(p, k)
}
/** Applies adjustments. The returned canvas is shared: draw it before calling again. */
export function applyAdj(src: CanvasImageSource, w: number, h: number, a: Partial<Adj>): CanvasImageSource {
  if (gl === undefined) init()
  let s: any = src
  if (a.blur) { const k = 1 + a.blur * .35, t = document.createElement('canvas'); t.width = Math.max(4, w / k); t.height = Math.max(4, h / k); const q = t.getContext('2d')!; q.imageSmoothingQuality = 'high'; q.drawImage(src, 0, 0, t.width, t.height); const u = document.createElement('canvas'); u.width = w; u.height = h; const z = u.getContext('2d')!; z.imageSmoothingQuality = 'high'; z.drawImage(t, 0, 0, w, h); s = u }
  if (!gl) return s
  cv.width = w; cv.height = h; gl.viewport(0, 0, w, h)
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, s)
  gl.uniform2f(U.px, 1 / w, 1 / h)
  for (const { k } of ADJ) if (U[k]) gl.uniform1f(U[k], (a[k] ?? 0) / 100)
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
  return cv
}
