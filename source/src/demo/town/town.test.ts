import { describe, expect, it } from 'vitest'
import { ANIMALS, HOUSES, PLACES, SIGNS, W, H, walkable, dirtQuarters, isDirt } from './townMap'
import {
  VILLAGERS, dist, findPath, lineOf, petCat, startCat, startVillagers, step, tickCat, tickVillager, tileOf,
} from './townLife'
import { cleanLook, paintFrame, START_LOOK, FRAME, OUTFITS, HAIR_COLOURS } from './figure'

// A fixed random, so a run is the same every time.
function seeded(seed: number) {
  let s = seed
  return () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648 }
}

describe('the town map', () => {
  it('can reach every named spot, sign and door from the start', () => {
    for (const [name, at] of Object.entries(PLACES)) {
      expect(walkable(at.x, at.y), name).toBe(true)
      expect(findPath(PLACES.start, at), name).not.toBeNull()
    }
    for (const s of SIGNS) {
      expect(walkable(s.from.x, s.from.y)).toBe(true)
      expect(dist(s.from, s.at)).toBe(1)
      expect(findPath(PLACES.start, s.from)).not.toBeNull()
    }
    // The doors themselves are part of the house; the spot in front is walkable.
    for (const h of Object.values(HOUSES)) expect(walkable(h.door.x, h.door.y + 1)).toBe(true)
  })

  it('keeps the animals in their pen', () => {
    for (const a of ANIMALS) {
      expect(walkable(a.at.x, a.at.y)).toBe(false)
    }
  })

  it('draws path edges only where a path meets grass', () => {
    // A tile in the middle of the long path across the map: all inner quarters.
    expect(isDirt(5, 6)).toBe(true)
    expect(dirtQuarters(5, 6)[0] % 12).toBe(1)
  })
})

describe('walking', () => {
  it('finds a shortest path that only steps on walkable tiles', () => {
    const path = findPath(PLACES.start, PLACES.bench)!
    expect(path.length).toBe(dist(PLACES.start, PLACES.bench))
    let at = PLACES.start
    for (const p of path) {
      expect(dist(at, p)).toBe(1)
      expect(walkable(p.x, p.y)).toBe(true)
      at = p
    }
  })

  it('ends next to an unwalkable goal', () => {
    const well = SIGNS[2].at
    const path = findPath(PLACES.start, well)!
    expect(dist(path[path.length - 1], well)).toBe(1)
  })

  it('moves a walker along its path', () => {
    const m = { ...PLACES.start, path: findPath(PLACES.start, PLACES.plaza)!, facing: 'down' as const, speed: 3 }
    for (let i = 0; i < 200 && step(m, 0.05); i++) { /* walk */ }
    expect(tileOf(m)).toEqual(PLACES.plaza)
  })
})

describe('the villagers', () => {
  it('go round every stop of their day without getting stuck', () => {
    const vs = startVillagers()
    const seen = vs.map(() => new Set<number>())
    for (let t = 0; t < 600; t += 0.05) {
      for (const [i, v] of vs.entries()) {
        tickVillager(v, 0.05)
        if (v.wait !== Infinity && !v.mover.path.length) seen[i].add(v.stop)
        expect(walkable(Math.round(v.mover.x), Math.round(v.mover.y))).toBe(true)
      }
    }
    vs.forEach((v, i) => expect(seen[i].size, v.who.name).toBe(v.who.stops.length))
  })

  it('stand still while you talk with them', () => {
    const v = startVillagers()[0]
    v.wait = 0
    v.talking = true
    const before = { x: v.mover.x, y: v.mover.y, stop: v.stop }
    for (let i = 0; i < 100; i++) tickVillager(v, 0.1)
    expect({ x: v.mover.x, y: v.mover.y, stop: v.stop }).toEqual(before)
  })

  it('never say the same line twice running', () => {
    for (const v of startVillagers()) {
      let last = ''
      for (let i = 0; i < 12; i++) {
        const line = lineOf(v)
        expect(line).toBeTruthy()
        expect(line).not.toBe(last)
        last = line
      }
    }
  })

  it('are three plain people', () => {
    expect(VILLAGERS.map(v => v.name)).toEqual(['Nell', 'Otto', 'Rosa'])
  })
})

describe('Biscuit', () => {
  it('comes along, wanders and naps, always on walkable ground', () => {
    const random = seeded(7)
    const cat = startCat({ x: PLACES.start.x + 1, y: PLACES.start.y })
    const you = PLACES.plaza
    const modes = new Set<string>()
    let near = 0
    for (let t = 0; t < 600; t += 0.05) {
      tickCat(cat, 0.05, you, random)
      modes.add(cat.mode)
      const here = tileOf(cat.mover)
      expect(walkable(here.x, here.y)).toBe(true)
      if (cat.mode === 'follow' && dist(here, you) <= 2) near++
    }
    expect(modes).toEqual(new Set(['follow', 'roam', 'nap']))
    expect(near).toBeGreaterThan(0)
  })

  it('comes back to you after a pet', () => {
    const random = seeded(3)
    const cat = startCat(PLACES.garden)
    cat.mode = 'nap'
    expect(petCat(cat, random)).toBeTruthy()
    expect(cat.mode).toBe('follow')
    for (let t = 0; t < 20; t += 0.05) tickCat(cat, 0.05, PLACES.stall, random)
    expect(dist(tileOf(cat.mover), PLACES.stall)).toBeLessThanOrEqual(2)
  })
})

describe('looks', () => {
  it('cleans a stored look', () => {
    expect(cleanLook(null)).toEqual(START_LOOK)
    expect(cleanLook({ skin: 99, hair: 2, hairColour: -1, outfit: 1.5 })).toEqual({ ...START_LOOK, hair: 2 })
  })

  it('dresses a plain figure', () => {
    // One frame: a head (light), a body and legs, outlined; like the template's.
    const px = new Uint8ClampedArray(FRAME * FRAME * 4)
    const set = (x: number, y: number, c: number[]) => { const i = (y * FRAME + x) * 4; px.set([...c, 255], i) }
    for (let y = 4; y < 30; y++) {
      set(10, y, [47, 37, 34])
      set(21, y, [47, 37, 34])
      for (let x = 11; x < 21; x++) set(x, y, [250, 243, 232])
    }
    const look = { skin: 0, hair: 2, hairColour: 5, outfit: 3 }
    paintFrame(px, FRAME, 0, 0, 0, look)
    const at = (x: number, y: number) => Array.from(px.slice((y * FRAME + x) * 4, (y * FRAME + x) * 4 + 3))
    const hairColours = [HAIR_COLOURS[5].light, HAIR_COLOURS[5].shade].map(c => [...c])
    expect(hairColours).toContainEqual(at(15, 4))
    expect(at(15, 4 + 14)).toEqual([...OUTFITS[3].top])
    expect(at(15, 4 + 22)).toEqual([...OUTFITS[3].legs])
    expect(at(15, 4 + 25)).toEqual([...OUTFITS[3].feet])
    // The outline stays.
    expect(at(10, 15)).toEqual([47, 37, 34])
    expect(W * H).toBeGreaterThan(0)
  })
})
