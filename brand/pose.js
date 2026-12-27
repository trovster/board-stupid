// The moment on the social card. scripts/artwork.mjs runs this in the game: two darts in, and one in the wall.
const g = game, wait = ms => new Promise(r => setTimeout(r, ms))
document.querySelectorAll('#hud, #title, .top, #splash, #status').forEach(e => { e.style.display = 'none' })
g.who = 'friend'; g.holes = [[-1.3, 0.7], [1.25, 0.9], [1.45, -0.3], [-1.2, -0.5], [1.15, -0.8], [1.8, 0.1], [1.6, 0.75]].map(([x, y]) => ({ x, y })); g.wall.holes(g.holes); g.begin(); await wait(300); cancelAnimationFrame(g.request)
g.board = g.match.board; g.stage.size()
const { frame } = g.stage; g.stage.frame = () => frame.call(g.stage, { tall: 2.75, across: 0.69, down: 0.5 }, { x: 0, y: 0 }, 0, { x: 0, y: 0 })
const go = t => { for (let i = 0; i < t * 60; i++) g.tick(1 / 60) }
for (const [x, y] of [[-0.23, -0.72], [0.33, -0.55]]) { go(0.5); g.fly({ x, y, out: false }); go(0.9) }
go(0.3); g.fly({ x: 1.12, y: 0.62, out: false }); go(0.42)
g.face.seen = 1; g.face.update(0, 1, { x: 1.2, y: 0.9 }, true, 'wide'); for (const s of g.face.skins) s.opacity = 1; for (let i = 0; i < 30; i++) g.face.update(1 / 60, 1, { x: 1.2, y: 0.9 }, true, 'wide')
g.wall.place(-2.35, 0.95); g.stage.render()
const logo = new Image(); logo.src = 'assets/ui/logo.webp?' + Date.now()
logo.style.cssText = 'position:absolute;left:25%;top:55%;translate:-50% -50%;width:520px;height:auto;filter:drop-shadow(0 12px 22px rgb(0 0 0 / 0.5))'
document.getElementById('app').append(logo); await logo.decode()
