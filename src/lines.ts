/** Every remark, by what has just happened. */
export const LINES = {
  first: ['Loser buys the crisps.', 'Stand behind the line. That one.', 'Don’t hit the dog.', 'Mind the wallpaper. It’s the good wallpaper.'],
  wall: ['The board’s the round one.', 'Nice grouping. Wrong wall.', 'That’s load-bearing.', 'He only did that wall in spring.', 'You can stop aiming at it.'],
  floral: ['Straight through a petunia.', 'That was somebody’s nan’s.', 'You’ve pruned that one.'],
  ducks: ['You’ve hit a duck. A paper one.', 'Out of season.', 'It was flying south. It isn’t now.'],
  dog: ['You’ve hit the dog.', 'He sat still for that. For hours.', 'Say sorry to him.'],
  panel: ['That’s the floor’s problem now.', 'It gave up.', 'Pick that up. Slowly.'],
  wire: ['Off the wire. It was going in. Honest.', 'The wire says no.', 'Everybody saw it bounce.'],
  near: ['The numbers aren’t worth anything themselves.', 'So close to the bit that counts.', 'Lovely frame, that.'],
  bull: ['Right on the nose.', 'He felt that.', 'Meant it. Obviously.'],
  treble: ['Look at you.', 'Careful. They’ll put you in the team.', 'Do that again. You can’t.'],
  ton: ['Somebody write that down.', 'The dog looked up.', 'Sit down before you spoil it.'],
  max: ['One hundred and eighty! Everybody out.', 'That’s never happened in here.'],
  low: ['Every little helps.', 'It’s a start. It’s your third start.', 'You’re warming up.'],
  duck: ['Nothing. With three.', 'The landlord’s getting the paste out.', 'All three. Impressive, really.'],
  bust: ['Bust. Put it all back.', 'Too many. For once.', 'You had one sum to do.'],
  theirGood: ['Clap politely.', 'Say “lucky”. Quietly.', 'They’ve done this before.'],
  theirBad: ['Say “unlucky”. Don’t smile.', 'Unlucky. Hah.', 'Not your wallpaper.'],
  theirBust: ['Bust. Look sorry for them.', 'They can’t add up either.'],
  won: ['Do try to be modest.', 'Put that on the slate.', 'Somebody shake your hand.'],
  lost: ['Your flights are bent. Say that.', 'It’s the lighting.', 'You were being polite.'],
  friend: ['Shake hands. Nicely.', 'The other one’s buying.'],
  draw: ['Nobody’s any good.', 'Two halves of the same pint.'],
  best: ['Your best yet. Nobody was watching.', 'A new best. Tell the dog.'],
  alone: ['You’ve done better.', 'The board won’t tell anyone.', 'One more. Just to be sure.'],
  paper: ['Good as new. For now.', 'Nobody will ever know.', 'That’ll last a week.'],
} as const
export type When = keyof typeof LINES

const last = new Map<When, string>()
/** Something to say, and never the same thing twice running. */
export function remark(when: When, random: () => number = Math.random): string {
  const all: readonly string[] = LINES[when], others = all.length > 1 ? all.filter(l => l !== last.get(when)) : all, line = others[Math.floor(random() * others.length)]!
  last.set(when, line)
  return line
}
/** The button that starts another, which has heard it before. */
export const again = (games: number) => games >= 3 ? 'You said that an hour ago.' : 'One more game'

const SMALL = ['Nothing', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'], TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety']
/** A score, in words, up to 199. */
export const words = (n: number): string => n >= 100 ? `One hundred${n > 100 ? ` and ${words(n - 100).toLowerCase()}` : ''}` : n < 20 ? SMALL[n]! : TENS[Math.floor(n / 10)]! + (n % 10 ? `-${SMALL[n % 10]!.toLowerCase()}` : '')
/** The caller. Twenty-six is always a disappointment. */
export const call = (n: number) => `${words(n)}${n === 26 ? '. Again.' : n >= 60 ? '!' : '.'}`
/** What the wallpaper will cost you. */
export const damage = (holes: number) => { const rolls = Math.ceil(holes / 2); return !holes ? 'And not a mark on the wall.' : `Landlord says that’s ${words(rolls).toLowerCase()} roll${rolls > 1 ? 's' : ''} of wallpaper.` }
