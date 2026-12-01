// People in the demo's town (DEMO.md, "The town"): Eris Esra's character template
// (src/assets/art/eris-esra, 16x32 version), a bald, plain figure, dressed and given hair
// here by painting over it. Pure: works on RGBA pixels, so it's tested without a browser.
//
// The template's frames are 32 x 32, in rows by facing: 0 front, 1 front-right, 2 right,
// 3 back-right, 4 back (left is right mirrored). Every frame is drawn in the same three
// colours plus a blush, and laid out the same way from the top of the head down, whatever
// the walk's bob: head, neck, body with the arms, legs, feet.

export const FRAME = 32
export type Facing = 0 | 1 | 2 | 3 | 4

type RGB = readonly [number, number, number]

const LINE: RGB = [47, 37, 34]
const LIGHT: RGB = [250, 243, 232]
// (Everything else that isn't outline or blush is the template's shade, 185 179 161.)
const MID: RGB = [231, 213, 198]
const BLUSH: RGB = [209, 157, 167]

// Rows below the top of the head where each part starts (the neck is head colour).
const BODY = 12
const HANDS = 19
const LEGS = 20
const FEET = 24

export interface Skin { light: RGB; shade: RGB }
export interface Outfit { name: string; top: RGB; topShade: RGB; legs: RGB; legsShade: RGB; feet: RGB }
export type HairStyle = 'short' | 'bob' | 'long' | 'bun'
export interface HairColour { name: string; light: RGB; shade: RGB }

export const SKINS: Skin[] = [
  { light: [255, 226, 204], shade: [226, 178, 150] },
  { light: [240, 196, 160], shade: [204, 146, 110] },
  { light: [205, 150, 110], shade: [160, 104, 72] },
  { light: [150, 100, 70], shade: [110, 70, 48] },
  { light: [104, 68, 50], shade: [74, 46, 34] },
]

export const HAIR_STYLES: HairStyle[] = ['short', 'bob', 'long', 'bun']

export const HAIR_COLOURS: HairColour[] = [
  { name: 'Dark', light: [72, 56, 56], shade: [44, 34, 36] },
  { name: 'Brown', light: [134, 84, 52], shade: [96, 58, 38] },
  { name: 'Ginger', light: [214, 118, 62], shade: [170, 80, 44] },
  { name: 'Blond', light: [238, 204, 120], shade: [200, 158, 82] },
  { name: 'Grey', light: [200, 198, 204], shade: [150, 146, 156] },
  { name: 'Pink', light: [238, 140, 176], shade: [196, 98, 136] },
]

export const OUTFITS: Outfit[] = [
  { name: 'Coral', top: [240, 128, 108], topShade: [200, 92, 80], legs: [72, 84, 120], legsShade: [52, 60, 92], feet: [60, 44, 40] },
  { name: 'Sage', top: [150, 190, 130], topShade: [108, 150, 96], legs: [120, 94, 70], legsShade: [92, 70, 52], feet: [60, 44, 40] },
  { name: 'Sky', top: [130, 180, 230], topShade: [92, 138, 196], legs: [232, 222, 200], legsShade: [196, 184, 160], feet: [120, 80, 60] },
  { name: 'Sun', top: [250, 210, 100], topShade: [218, 168, 64], legs: [90, 110, 80], legsShade: [66, 84, 60], feet: [60, 44, 40] },
  { name: 'Plum', top: [160, 110, 180], topShade: [120, 78, 142], legs: [60, 60, 70], legsShade: [40, 40, 50], feet: [30, 26, 30] },
]

export interface Look { skin: number; hair: number; hairColour: number; outfit: number }

export const START_LOOK: Look = { skin: 1, hair: 1, hairColour: 1, outfit: 0 }

// A look with every number inside its list (a stored one may be from an older demo).
export function cleanLook(v: unknown): Look {
  const o = (v && typeof v === 'object' ? v : {}) as Partial<Record<keyof Look, unknown>>
  const pick = (n: unknown, size: number, fallback: number) => (Number.isInteger(n) && (n as number) >= 0 && (n as number) < size ? (n as number) : fallback)
  return {
    skin: pick(o.skin, SKINS.length, START_LOOK.skin),
    hair: pick(o.hair, HAIR_STYLES.length, START_LOOK.hair),
    hairColour: pick(o.hairColour, HAIR_COLOURS.length, START_LOOK.hairColour),
    outfit: pick(o.outfit, OUTFITS.length, START_LOOK.outfit),
  }
}

const same = (p: Uint8ClampedArray, i: number, c: RGB) => p[i] === c[0] && p[i + 1] === c[1] && p[i + 2] === c[2]
const put = (p: Uint8ClampedArray, i: number, c: RGB) => { p[i] = c[0]; p[i + 1] = c[1]; p[i + 2] = c[2]; p[i + 3] = 255 }

// How far hair reaches, in rows below the top of the head: over the forehead, and down the
// sides (front) or the back of the head (side and back views).
const FRINGE: Record<HairStyle, number> = { short: 2, bob: 3, long: 3, bun: 2 }
const SIDES: Record<HairStyle, number> = { short: 5, bob: 9, long: 10, bun: 6 }
// Long hair also falls over the shoulders and down the back, this many rows into the body.
const DOWN: Record<HairStyle, number> = { short: 0, bob: 0, long: 4, bun: 0 }

// Paints one 32 x 32 frame of the template, in place. `pixels` is the whole sheet's RGBA
// data, `width` its width in pixels, (fx, fy) the frame's top-left corner.
export function paintFrame(pixels: Uint8ClampedArray, width: number, fx: number, fy: number, facing: Facing, look: Look) {
  const skin = SKINS[look.skin]
  const outfit = OUTFITS[look.outfit]
  const style = HAIR_STYLES[look.hair]
  const hair = HAIR_COLOURS[look.hairColour]
  const at = (x: number, y: number) => ((fy + y) * width + fx + x) * 4
  const shown = (x: number, y: number) => x >= 0 && y >= 0 && x < FRAME && y < FRAME && pixels[at(x, y) + 3] > 0

  let top = -1
  for (let y = 0; y < FRAME && top < 0; y++) for (let x = 0; x < FRAME; x++) if (shown(x, y)) { top = y; break }
  if (top < 0) return

  // Each row's outline, left and right, for the hands and the hair.
  const edges = (y: number) => {
    let l = -1, r = -1
    for (let x = 0; x < FRAME; x++) if (shown(x, y)) { if (l < 0) l = x; r = x }
    return { l, r }
  }

  // Clothes and skin.
  for (let y = top; y < FRAME; y++) {
    const row = y - top
    const { l, r } = edges(y)
    for (let x = 0; x < FRAME; x++) {
      if (!shown(x, y)) continue
      const i = at(x, y)
      if (same(pixels, i, LINE) || same(pixels, i, BLUSH)) continue
      const light = same(pixels, i, LIGHT) || same(pixels, i, MID)
      if (row < BODY) put(pixels, i, light ? skin.light : skin.shade)
      else if (row < LEGS) {
        const hand = row >= HANDS && (x - l < 3 || r - x < 3)
        put(pixels, i, hand ? skin.light : light ? outfit.top : outfit.topShade)
      } else if (row >= FEET) put(pixels, i, outfit.feet)
      else put(pixels, i, light ? outfit.legs : outfit.legsShade)
    }
  }

  // Hair: inside the head's outline, from the top down.
  const fringe = FRINGE[style]
  const sides = SIDES[style]
  const isHair = (x: number, row: number, l: number, r: number): boolean => {
    if (row <= fringe) return true
    if (facing === 4) return row <= 9
    if (facing === 0) return row <= sides && (x - l <= 2 || r - x <= 2)
    // Turned to the right: the back of the head is on the left.
    const back = facing === 3 ? l + Math.ceil((r - l) * 0.75) : l + Math.floor((r - l) * (facing === 2 ? 0.45 : 0.3))
    return row <= sides && x <= back
  }
  for (let row = 0; row <= 10; row++) {
    const y = top + row
    const { l, r } = edges(y)
    for (let x = l + 1; x < r; x++) {
      const i = at(x, y)
      if (!shown(x, y) || same(pixels, i, LINE) || !isHair(x, row, l, r)) continue
      // The hair's lower edge, and its outer rim, a shade darker.
      const below = !isHair(x, row + 1, l, r) || row === 10
      put(pixels, i, below || x - l <= 1 || r - x <= 1 ? hair.shade : hair.light)
    }
  }

  // Long hair over the shoulders (front) or down the back.
  const down = DOWN[style]
  for (let row = BODY; row < BODY + down; row++) {
    const y = top + row
    const { l, r } = edges(y)
    for (let x = l + 1; x < r; x++) {
      if (!shown(x, y) || same(pixels, at(x, y), LINE)) continue
      const over = facing === 4 ? true : facing === 0 ? x - l <= 2 || r - x <= 2 : facing === 3 ? x <= l + (r - l) * 0.7 : x <= l + 2
      if (over) put(pixels, at(x, y), row === BODY + down - 1 ? hair.shade : hair.light)
    }
  }

  // A bun on top: a small round knot, outlined, just above the head.
  if (style === 'bun') {
    const { l, r } = edges(top)
    const cx = facing === 2 || facing === 1 ? l - 1 : facing === 3 ? l + 1 : Math.round((l + r) / 2)
    const knot = ['.##.', '#ab#', '#bb#']
    for (let ky = 0; ky < knot.length; ky++) {
      for (let kx = 0; kx < 4; kx++) {
        const ch = knot[ky][kx]
        const x = cx - 2 + kx, y = top - 3 + ky
        if (ch === '.' || x < 0 || y < 0 || x >= FRAME) continue
        put(pixels, at(x, y), ch === '#' ? LINE : ch === 'a' ? hair.light : hair.shade)
      }
    }
  }
}

// Paints every frame of a template sheet (columns of frames, one row per facing).
export function paintSheet(pixels: Uint8ClampedArray, width: number, height: number, look: Look) {
  for (let fy = 0; fy + FRAME <= height; fy += FRAME) {
    for (let fx = 0; fx + FRAME <= width; fx += FRAME) paintFrame(pixels, width, fx, fy, Math.min(4, fy / FRAME) as Facing, look)
  }
}
