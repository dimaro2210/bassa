/** Shapes for the liquid glass tab bar. All sizes are in px. */

/** Space between the bar and the round button. */
export const GAP = 8
const MIN_NECK = 4.6

function roundBox(x: number, y: number, w: number, h: number, r: number): string {
  const a = `a${r} ${r} 0 0 1 `
  return `M${x + r} ${y}h${w - 2 * r}${a}${r} ${r}v${h - 2 * r}${a}${-r} ${r}h${2 * r - w}${a}${-r} ${-r}v${2 * r - h}${a}${r} ${-r}Z`
}

/**
 * The bar and the round button, joined by a neck like two drops of water.
 * `neck` goes from 0 (thin) to 1 (thick). `dy` moves the whole shape down.
 */
export function joinedShape(width: number, height: number, neck: number, dy: number): string {
  const r = height / 2
  // The neck's curves are circles that touch both round ends. A bigger one makes a thicker neck.
  const f = MIN_NECK + neck * 6
  const half = r + GAP / 2
  const left = width - height - GAP - r
  const right = width - r
  const k = r / (r + f)
  const x1 = left + half * k
  const x2 = right - half * k
  const y = Math.sqrt((r + f) ** 2 - half ** 2) * k
  const mid = dy + r
  const end = `A${r} ${r} 0 0 1 `
  const curve = `A${f} ${f} 0 0 0 `
  return (
    `M${r} ${dy}H${left}${end}${x1} ${mid - y}${curve}${x2} ${mid - y}A${r} ${r} 0 1 1 ${x2} ${mid + y}` +
    `${curve}${x1} ${mid + y}${end}${left} ${dy + height}H${r}${end}${r} ${dy}Z`
  )
}

/** The bar on its way to being the More panel, apart from the round button. Both stand on the same line. */
export function openShape(width: number, height: number, panel: { w: number; h: number }, dy: number): string {
  const barWidth = width - height - GAP
  const r = height / 2
  return roundBox((barWidth - panel.w) / 2, dy + height - panel.h, panel.w, panel.h, r) + roundBox(width - height, dy, height, height, r)
}

/** The panel's size from closed (0) to open (1): the bar squeezes in, then springs up and out. */
export function panelSize(open: number, barWidth: number, barHeight: number, fullHeight: number): { w: number; h: number } {
  const t = Math.max(0, open)
  const over = Math.max(0, t - 1)
  const s = Math.min(1, t)
  const w = s < 0.35 ? 1 - (0.45 * s) / 0.35 : 0.55 + (0.45 * (s - 0.35)) / 0.65
  const h = Math.max(0, (s - 0.15) / 0.85)
  return { w: barWidth * (w + over * 0.3), h: barHeight + (fullHeight - barHeight) * (h + over * 0.5) }
}

/** Everything except a rounded hole, so the plain labels never show through the lens. */
export function holePath(width: number, height: number, cx: number, w: number, h: number): string {
  return `M-20 -20H${width + 20}V${height + 20}H-20Z${roundBox(cx - w / 2, (height - h) / 2, w, h, Math.min(w, h) / 2)}`
}

/** A picture that tells the browser how far to bend each point: nothing in the middle, most at the rim. */
export function bendMap(width: number, height: number): string {
  const rim = 6
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
<defs><linearGradient id="x"><stop stop-color="#f00"/><stop offset="1" stop-color="#000"/></linearGradient>
<linearGradient id="y" x2="0" y2="1"><stop stop-color="#0f0"/><stop offset="1" stop-color="#000"/></linearGradient>
<filter id="b" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="4"/></filter></defs>
<rect width="100%" height="100%"/><rect width="100%" height="100%" fill="url(#x)"/>
<rect width="100%" height="100%" fill="url(#y)" style="mix-blend-mode:screen"/>
<rect x="${rim}" y="${rim}" width="${width - rim * 2}" height="${height - rim * 2}" rx="${height / 2 - rim}" fill="#808000" filter="url(#b)"/></svg>`
  return `data:image/svg+xml,${encodeURIComponent(svg)}`
}

/** Only Chromium browsers (Chrome, Edge, Samsung) draw the bend well. Others keep the plain lens. */
export const canBend = /Chrome\//.test(navigator.userAgent)
