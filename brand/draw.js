// What the logo, the icon and the scene share. The first part is the same in every Dog & Duffer game; the game's own pieces are at the end.
const SVG = 'http://www.w3.org/2000/svg'
const FONT = `@font-face { font-family: Fraunces; src: url(../node_modules/@fontsource-variable/fraunces/files/fraunces-latin-soft-normal.woff2); font-weight: 100 900; } body { margin: 0; overflow: hidden; } svg { display: block; } text { font-family: Fraunces; font-weight: 900; font-variation-settings: 'SOFT' 100; }`
document.head.insertAdjacentHTML('beforeend', `<style>${FONT}</style>`)

const DEFS = `
  <radialGradient id="eye" cx="0.4" cy="0.32" r="0.75"><stop offset="0.5" stop-color="#fff"/><stop offset="1" stop-color="#cfd3dc"/></radialGradient>
  <radialGradient id="shine" cx="0.36" cy="0.26" r="0.85"><stop offset="0" stop-color="#fff" stop-opacity="0.75"/><stop offset="0.28" stop-color="#fff" stop-opacity="0.1"/><stop offset="0.6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.45"/></radialGradient>
  <linearGradient id="gold" x1="0" y1="0" x2="0.6" y2="1"><stop offset="0" stop-color="#ffe6a0"/><stop offset="0.45" stop-color="#e0ab3c"/><stop offset="1" stop-color="#a8701c"/></linearGradient>
  <linearGradient id="chrome" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#6d7480"/><stop offset="0.3" stop-color="#f7f9fc"/><stop offset="0.55" stop-color="#b3bac6"/><stop offset="1" stop-color="#4b515d"/></linearGradient>
  <linearGradient id="chromeH" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6d7480"/><stop offset="0.3" stop-color="#f7f9fc"/><stop offset="0.55" stop-color="#b3bac6"/><stop offset="1" stop-color="#4b515d"/></linearGradient>
  <filter id="blur" x="-0.5" y="-0.5" width="2" height="2"><feGaussianBlur stdDeviation="10"/></filter>
  <pattern id="felt" width="512" height="512" patternUnits="userSpaceOnUse"><image href="../public/assets/textures/felt.webp" width="512" height="512"/></pattern>
  <pattern id="wood" width="900" height="512" patternUnits="userSpaceOnUse"><image href="../public/assets/textures/wood.webp" width="900" height="512" preserveAspectRatio="none"/></pattern>
  <pattern id="woodV" width="900" height="512" patternUnits="userSpaceOnUse" patternTransform="rotate(90)"><image href="../public/assets/textures/wood.webp" width="900" height="512" preserveAspectRatio="none"/></pattern>`

/** Two googly eyes, each `r` across the middle. They look towards `look` (-1 to 1 each way), and `lid` shuts them, from 0 to 1. */
const eyes = (x, y, r, { look = [0, 0], lid = 0, skin = '#000', brow = 0, gap = 0.98 } = {}) => [-1, 1].map(side => {
  const cx = x + side * r * gap, px = cx + look[0] * r * 0.42, py = y + look[1] * r * 0.42, h = -r + 2 * r * lid
  return `<circle cx="${cx}" cy="${y + r * 0.1}" r="${r * 1.06}" fill="#000" opacity="0.35"/><circle cx="${cx}" cy="${y}" r="${r}" fill="url(#eye)"/>
    <circle cx="${px}" cy="${py}" r="${r * 0.52}" fill="#101218"/><circle cx="${px - r * 0.17}" cy="${py - r * 0.19}" r="${r * 0.15}" fill="#fff"/>
    ${lid ? `<path d="M${cx - Math.sqrt(r * r - h * h)} ${y + h}A${r} ${r} 0 ${lid > 0.5 ? 1 : 0} 1 ${cx + Math.sqrt(r * r - h * h)} ${y + h}Z" fill="${skin}" stroke="#000" stroke-opacity="0.35" stroke-width="${r * 0.08}"/>` : ''}
    ${brow ? `<path d="M${cx - r * 0.9} ${y - r * (1.05 - side * brow)}L${cx + r * 0.9} ${y - r * (1.05 + side * brow)}" stroke="#17130f" stroke-width="${r * 0.32}" stroke-linecap="round"/>` : ''}`
}).join('')

/** The tagline, painted on a board like the pub's sign: its green, or `paint`, from top to bottom. */
const sign = (text, x, y, width, paint = ['#1d6047', '#0c3527']) => `
  <linearGradient id="paint" x2="0.1" y2="1">${paint.map((color, i) => `<stop offset="${i}" stop-color="${color}"/>`).join('')}</linearGradient>
  <rect x="${x - width / 2 - 7}" y="${y - 7}" width="${width + 14}" height="106" rx="23" fill="#fff3dc"/>
  <rect x="${x - width / 2}" y="${y}" width="${width}" height="92" rx="17" fill="url(#paint)"/>
  <rect x="${x - width / 2 + 9}" y="${y + 9}" width="${width - 18}" height="74" rx="10" fill="none" stroke="url(#gold)" stroke-width="4"/>
  <text x="${x}" y="${y + 63}" text-anchor="middle" font-size="51" fill="#fff3dc">${text}</text>`

/**
 * The logo, 1200 × 720, laid out here because the gaps for the pieces depend on the letters. Each line is letters and pieces: { width, edge, draw },
 * where `edge` is the piece's outline, so that the cream goes round it too, and `draw` is what goes on top. Both are about the middle of the gap, on the line.
 */
async function logo({ lines, fill, stitch, tag, tagWidth, tagY = 590, tagPaint, turn = -4, defs = '', behind = '', front = '' }) {
  await document.fonts.load('900 300px Fraunces', 'Abc'); await document.fonts.ready
  document.body.innerHTML = `<svg viewBox="0 0 1200 720" width="1200" height="720" xmlns="${SVG}"><defs>${DEFS}${defs}<g id="words"></g></defs><g transform="rotate(${turn} 600 330)">${behind}
    <use href="#words" stroke="#fff3dc" stroke-width="58" stroke-linejoin="round" fill="#fff3dc"/><use href="#words" fill="none" stroke="${stitch}" stroke-width="42" stroke-linejoin="round"/>
    <use href="#words" stroke="#fff3dc" stroke-width="35" stroke-linejoin="round" fill="#fff3dc"/><g id="top"></g><g id="pieces"></g>${front}${sign(tag, 610, tagY, tagWidth, tagPaint)}</g></svg>`
  const words = document.getElementById('words'), top = document.getElementById('top'), pieces = document.getElementById('pieces')
  for (const { y, size, parts, x: shift = 0, color = fill } of lines) {
    const spans = parts.map(part => {
      if (typeof part !== 'string') return part
      const t = document.createElementNS(SVG, 'text'); t.textContent = part; t.setAttribute('font-size', size); t.setAttribute('y', y); words.append(t)
      return { t, width: t.getComputedTextLength() }
    })
    let x = 600 + shift - spans.reduce((sum, s) => sum + s.width, 0) / 2
    for (const s of spans) {
      if (s.t) { s.t.setAttribute('x', x); const c = s.t.cloneNode(true); c.setAttribute('fill', color); top.append(c) }
      else { const at = `transform="translate(${x + s.width / 2} ${y})"`; words.insertAdjacentHTML('beforeend', `<g ${at}>${s.edge}</g>`); pieces.insertAdjacentHTML('beforeend', `<g ${at}>${s.draw}</g>`) }
      x += s.width
    }
  }
  document.body.className = 'ready'
}

/** The icon, square and full-bleed: iOS and Android cut their own corners. */
function icon(inside, defs = '') {
  document.body.innerHTML = `<svg viewBox="0 0 512 512" style="width:100vw" xmlns="${SVG}"><defs>${DEFS}${defs}</defs>${inside}</svg>`
  document.body.className = 'ready'
}

/** The scene, 2400 × 1200: scene.html is the artwork, and scene.html?card the social card, with the logo over it at `x`, a share of the width. */
async function scene(inside, { defs = '', x = 0.5, y = 0.51, wide = 610 } = {}) {
  const card = location.search === '?card'
  document.body.innerHTML = `<svg viewBox="0 0 2400 1200" preserveAspectRatio="xMidYMid slice" style="width:100vw;height:100vh" xmlns="${SVG}"><defs>${DEFS}${defs}</defs>${inside}</svg>`
    + (card ? `<img src="../public/assets/ui/logo.webp" style="position:absolute;left:${x * 100}%;top:${y * 100}%;translate:-50% -50%;width:${wide}px;filter:drop-shadow(0 12px 22px rgb(0 0 0 / 0.5))">` : '')
  await document.fonts.ready; await Promise.all([...document.images].map(i => i.decode()))
  document.body.className = 'ready'
}

/** Texture over a colour: the pattern is pale, so multiplying keeps the colour. */
const cover = (shape, color, texture, opacity = 1) => shape.replace('/>', ` fill="${color}"/>`) + shape.replace('/>', ` fill="url(#${texture})" style="mix-blend-mode:multiply" opacity="${opacity}"/>`)

// Board Stupid: the board, whose nose is the bull, and the darts.
const NUMBERS = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5]
const RED = '#c9232d', GREEN = '#1c7a4c', BLACK = '#1d1a1e', CREAM = '#f3dfb4'
/** `r` is to the outside of the number ring, and `eye` is how big the eyes are, as a share of it. */
const dartboard = (x, y, r, { look = [0, 0.6], numbers = true, eye = 0.23, ...options } = {}) => {
  const at = (i, k) => { const a = (i * 18 - 9) * Math.PI / 180; return `${(Math.sin(a) * r * k).toFixed(2)} ${(-Math.cos(a) * r * k).toFixed(2)}` }
  const ring = (inner, outer, even, odd) => NUMBERS.map((_, i) => `<path d="M${at(i, inner)}L${at(i, outer)}A${r * outer} ${r * outer} 0 0 1 ${at(i + 1, outer)}L${at(i + 1, inner)}A${r * inner} ${r * inner} 0 0 0 ${at(i, inner)}Z" fill="${i % 2 ? odd : even}"/>`).join('')
  return `<g transform="translate(${x} ${y})"><circle r="${r}" fill="#121014"/><circle r="${r * 0.985}" fill="none" stroke="#4a4650" stroke-width="${r * 0.012}"/>
    ${ring(0.09, 0.8, BLACK, CREAM)}${ring(0.72, 0.8, RED, GREEN)}${ring(0.42, 0.5, RED, GREEN)}
    <g stroke="#cfd3da" stroke-width="${r * 0.008}" fill="none">${NUMBERS.map((_, i) => `<path d="M${at(i, 0.09)}L${at(i, 0.82)}"/>`).join('')}${[0.8, 0.72, 0.5, 0.42].map(k => `<circle r="${r * k}"/>`).join('')}</g>
    ${numbers ? NUMBERS.map((n, i) => { const a = i * 18 * Math.PI / 180; return `<text x="${Math.sin(a) * r * 0.9}" y="${-Math.cos(a) * r * 0.9 + r * 0.042}" text-anchor="middle" font-size="${r * 0.12}" fill="#f7f2e8">${n}</text>` }).join('') : ''}
    <circle r="${r}" fill="url(#shine)" opacity="0.3"/>${eyes(0, -r * eye * 0.87, r * eye, { look, ...options })}
    <circle r="${r * 0.115}" fill="${GREEN}" stroke="#cfd3da" stroke-width="${r * 0.008}"/><circle r="${r * 0.08}" fill="${RED}"/><circle r="${r * 0.08}" fill="url(#shine)"/></g>`
}
/** Stuck in at (x, y), pointing up and to the left when `turn` is 0. 260 long before `size`. */
const dart = (x, y, turn = 0, size = 1, color = RED) => `<g transform="translate(${x} ${y})"><path d="M0 0L${120 * size} ${190 * size}" stroke="#000" stroke-width="${20 * size}" stroke-linecap="round" opacity="0.4" filter="url(#blur)"/><g transform="rotate(${turn - 45}) scale(${size})">
  <rect x="-2.500" y="0" width="5" height="52" fill="#d9dde4"/><path d="M-8 48Q-10 40-3 38H3Q10 40 8 48L10 128Q0 136-10 128Z" fill="url(#chrome)" stroke="#2b2e37" stroke-width="3"/><path d="M-9 66H9M-9 78H9M-10 90H10M-10 102H10" stroke="#2b2e37" stroke-width="3"/>
  <rect x="-4" y="128" width="8" height="62" fill="#1d1a1e"/><path d="M0 176L-40 204V252L0 238 40 252V204Z" fill="${color}" stroke="#17130f" stroke-width="4" stroke-linejoin="round"/><path d="M0 176L-10 210V250L0 238 10 250V210Z" fill="#fff" opacity="0.35"/></g></g>`
