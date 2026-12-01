import { PLACES, walkable, W, H, type Spot } from './townMap'
import type { Look } from './figure'

// Who lives in the demo's town and what they do all day (DEMO.md, "The town"). Pure: plain
// state that `tick` moves on, so the page only draws it and the tests can run a whole day.

export type Dir = 'down' | 'up' | 'left' | 'right'
export const same = (a: Spot, b: Spot) => a.x === b.x && a.y === b.y
export const dist = (a: Spot, b: Spot) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y)

// The shortest walk from one tile to another, four ways, without the first tile; null if
// there's none. `to` itself may be unwalkable (someone standing at a sign): then the walk
// ends next to it.
export function findPath(from: Spot, to: Spot): Spot[] | null {
  const goal = (s: Spot) => same(s, to) || (!walkable(to.x, to.y) && dist(s, to) === 1)
  if (goal(from)) return []
  const key = (s: Spot) => s.y * W + s.x
  const prev = new Map<number, number>([[key(from), -1]])
  const queue: Spot[] = [from]
  for (let i = 0; i < queue.length; i++) {
    const s = queue[i]
    if (goal(s)) {
      const path: Spot[] = []
      for (let k = key(s); k !== key(from); k = prev.get(k)!) path.unshift({ x: k % W, y: Math.floor(k / W) })
      return path
    }
    for (const [dx, dy] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
      const n = { x: s.x + dx, y: s.y + dy }
      if (n.x < 0 || n.y < 0 || n.x >= W || n.y >= H || !walkable(n.x, n.y) || prev.has(key(n))) continue
      prev.set(key(n), key(s))
      queue.push(n)
    }
  }
  return null
}

// Anything that walks: where it is (in tiles, between two while walking), the tiles still to go.
export interface Mover { x: number; y: number; path: Spot[]; facing: Dir; speed: number }

export const tileOf = (m: Mover): Spot => ({ x: Math.round(m.x), y: Math.round(m.y) })

export function walkTo(m: Mover, to: Spot) {
  // From the tile it's heading for, so a new walk never cuts a corner.
  const from = m.path[0] ?? tileOf(m)
  const rest = findPath(from, to)
  if (rest) m.path = m.path.length ? [m.path[0], ...rest] : rest
}

export function faceTowards(m: Mover, to: Spot) {
  const dx = to.x - m.x, dy = to.y - m.y
  if (dx === 0 && dy === 0) return
  m.facing = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up'
}

// On along its path by `dt` seconds; true while it's walking.
export function step(m: Mover, dt: number): boolean {
  let left = m.speed * dt
  while (left > 0 && m.path.length) {
    const next = m.path[0]
    faceTowards(m, next)
    const dx = next.x - m.x, dy = next.y - m.y
    const d = Math.abs(dx) + Math.abs(dy)
    if (d <= left) { m.x = next.x; m.y = next.y; m.path.shift(); left -= d }
    else { m.x += Math.sign(dx) * left; m.y += Math.sign(dy) * left; left = 0 }
  }
  return m.path.length > 0
}

// --- The villagers ------------------------------------------------------------------------

// A stop in someone's day: where, facing which way, for how long (seconds), whether they're
// indoors meanwhile, and what they say if you come by then.
export interface Stop { at: Spot; face: Dir; stay: number; inside?: boolean; lines: string[] }
export interface Villager { name: string; look: Look; stops: Stop[]; anytime: string[] }

export const VILLAGERS: Villager[] = [
  {
    name: 'Nell',
    look: { skin: 0, hair: 3, hairColour: 4, outfit: 1 },
    stops: [
      { at: PLACES.garden, face: 'up', stay: 16, lines: ['The carrots are taking their time this year. I don\'t mind. Neither do they.', 'Weeding is my kind of thinking. Small bits, one at a time.'] },
      { at: PLACES.well, face: 'right', stay: 6, lines: ['Fresh water. Have you had a glass today? I never remember either. Let\'s both have one.'] },
      { at: PLACES.garden2, face: 'up', stay: 14, lines: ['If I skip a day of watering, the garden doesn\'t hold it against me. Good garden.'] },
      { at: PLACES.nellDoor, face: 'up', stay: 8, inside: true, lines: [] },
    ],
    anytime: ['Biscuit sleeps in my lettuce sometimes. I\'ve stopped arguing.', 'Oh, hello! Mind the tomatoes, they bruise.'],
  },
  {
    name: 'Otto',
    look: { skin: 3, hair: 0, hairColour: 0, outfit: 3 },
    stops: [
      { at: PLACES.stall, face: 'down', stay: 20, lines: ['Fresh today: carrots, cabbage, and one very serious tomato.', 'No rush. Have a look, take your time.'] },
      { at: PLACES.bench, face: 'down', stay: 8, lines: ['Sitting down is part of the job. The most important part, some days.'] },
      { at: PLACES.ottoDoor, face: 'up', stay: 6, inside: true, lines: [] },
      { at: PLACES.stall, face: 'down', stay: 14, lines: ['The sheep tried to buy a cabbage once. No money, though.'] },
    ],
    anytime: ['Closing early today. I like early. Early is nice.', 'You look like someone who\'s doing their best. That\'s plenty.'],
  },
  {
    name: 'Rosa',
    look: { skin: 2, hair: 2, hairColour: 1, outfit: 2 },
    stops: [
      { at: PLACES.yourDoor, face: 'up', stay: 3, lines: ['Nothing in the post for you today. Just a hello. Hello!'] },
      { at: PLACES.nellDoor, face: 'up', stay: 3, lines: ['Seeds for Nell. Again. She says it\'s the last packet. It never is.'] },
      { at: PLACES.pen, face: 'right', stay: 9, lines: ['The sheep is called Dot. Don\'t ask the chicken\'s name, it changes.'] },
      { at: PLACES.ottoDoor, face: 'up', stay: 3, lines: ['A postcard for Otto, from his sister. It\'s a picture of a different sheep.'] },
      { at: PLACES.flowers, face: 'down', stay: 6, lines: ['I took the long way round. The long way has more flowers.'] },
    ],
    anytime: ['A slow walk is still a walk.', 'I\'ve done my round twice today. Well, one and a half.'],
  },
]

export interface VillagerState {
  who: Villager
  mover: Mover
  stop: number
  wait: number
  inside: boolean
  // While you're talking with them they stop and face you.
  talking: boolean
  said: number
}

export function startVillagers(): VillagerState[] {
  return VILLAGERS.map((who, i) => {
    // Everyone starts at a different point of their day, already there.
    const stop = i % who.stops.length
    const at = who.stops[stop].at
    return { who, mover: { ...at, path: [], facing: who.stops[stop].face, speed: 2.4 }, stop, wait: 3 + i * 4, inside: false, talking: false, said: i }
  })
}

export function tickVillager(v: VillagerState, dt: number) {
  if (v.talking) return
  if (step(v.mover, dt)) return
  const here = v.who.stops[v.stop]
  if (same(tileOf(v.mover), here.at) && v.wait === Infinity) {
    // Just arrived.
    v.mover.facing = here.face
    v.inside = !!here.inside
    v.wait = here.stay
    return
  }
  v.wait -= dt
  if (v.wait > 0) return
  v.inside = false
  v.stop = (v.stop + 1) % v.who.stops.length
  v.wait = Infinity
  walkTo(v.mover, v.who.stops[v.stop].at)
}

// What they say when you tap them: about what they're doing, or anything. Never the same
// line twice running.
export function lineOf(v: VillagerState): string {
  const doing = v.who.stops[v.stop]
  const atStop = v.wait !== Infinity ? doing.lines : []
  const lines = [...atStop, ...v.who.anytime]
  v.said = (v.said + 1) % lines.length
  return lines[v.said]
}

// --- Biscuit --------------------------------------------------------------------------------

export type CatPose = 'idle' | 'walk' | 'run' | 'sit' | 'lie' | 'sleep' | 'lick' | 'meow'

// Biscuit follows you about, now and then: sometimes they wander off, sit and wash, or
// curl up for a nap somewhere, and come back after a while.
export interface CatState { mover: Mover; mode: 'follow' | 'roam' | 'nap'; pose: CatPose; poseFor: number; until: number }

const NAP_SPOTS: Spot[] = [{ x: 0, y: 11 }, { x: 6, y: 4 }, { x: 10, y: 10 }, { x: 4, y: 16 }, { x: 0, y: 5 }]
export const CAT_LINES = ['Prrrp.', 'Mrrow?', '*purrs*', 'Mrrp!', '*slow blink*']

export function startCat(at: Spot): CatState {
  return { mover: { ...at, path: [], facing: 'left', speed: 2.6 }, mode: 'follow', pose: 'sit', poseFor: 0, until: 12 }
}

export function tickCat(c: CatState, dt: number, you: Spot, random: () => number = Math.random) {
  c.until -= dt
  c.poseFor += dt
  const here = tileOf(c.mover)
  if (c.mode === 'follow') {
    const far = dist(here, you)
    c.mover.speed = far > 5 ? 5.5 : 2.8
    const end = c.mover.path[c.mover.path.length - 1] ?? here
    if (far > 2 && dist(end, you) > 1) {
      // To a tile next to you, from the tile they're heading for.
      const from = c.mover.path[0] ?? here
      const path = findPath(from, you)
      if (path) c.mover.path = [...(c.mover.path.length ? [from] : []), ...path.slice(0, -1)]
    }
    if (c.until <= 0) {
      if (random() < 0.4) {
        const spot = NAP_SPOTS[Math.floor(random() * NAP_SPOTS.length)]
        c.mode = 'nap'
        c.until = 14 + random() * 10
        c.mover.speed = 2.4
        walkTo(c.mover, spot)
      } else if (random() < 0.5) {
        const spot = { x: Math.floor(random() * W), y: 1 + Math.floor(random() * (H - 2)) }
        if (walkable(spot.x, spot.y)) { c.mode = 'roam'; c.until = 8 + random() * 6; walkTo(c.mover, spot) }
        else c.until = 6
      } else c.until = 8 + random() * 8
    }
  } else if (c.until <= 0 || (c.mode === 'roam' && dist(here, you) > 9)) {
    c.mode = 'follow'
    c.until = 15 + random() * 15
  }

  const walking = step(c.mover, dt)
  const pose: CatPose = walking ? (c.mover.speed > 4 ? 'run' : 'walk')
    : c.mode === 'nap' ? (c.poseFor > 2.2 && c.pose !== 'walk' ? 'sleep' : 'lie')
    : c.pose === 'walk' || c.pose === 'run' ? (random() < 0.5 ? 'sit' : 'idle')
    : c.pose === 'meow' && c.poseFor < 1.2 ? 'meow'
    : c.poseFor > 5 ? (['sit', 'idle', 'lick'] as const)[Math.floor(random() * 3)] : c.pose
  if (pose !== c.pose) { c.pose = pose; c.poseFor = 0 }
  if (c.mode === 'follow' && !walking && dist(here, you) <= 2) faceTowards(c.mover, you)
}

// A tap on Biscuit: a meow, and they come along again.
export function petCat(c: CatState, random: () => number = Math.random): string {
  c.mode = 'follow'
  c.until = 15 + random() * 10
  c.mover.path = []
  c.pose = 'meow'
  c.poseFor = 0
  return CAT_LINES[Math.floor(random() * CAT_LINES.length)]
}
