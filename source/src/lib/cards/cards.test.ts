import { describe, expect, it } from 'vitest'
import { cardLines, clozeParts, faceCount, faceSides, matchNoteCards, parseImport, syncFaces } from './cardText'
import { gradeFace, newFace, previews, waitLabel } from './schedule'
import { buildStack, DEFAULT_CARD_SETTINGS, examNewToday } from './stack'
import type { CardDeck, CardReview, Flashcard } from '../../types'

const NOW = new Date('2026-11-20T12:00:00')
const TODAY = '2026-11-20'

function card(id: number, deck = 0, faces = [newFace(0, NOW)]): Flashcard {
  return { id, deck_id: deck, kind: 'basic', front: `q${id}`, back: `a${id}`, front_image: null, back_image: null, note_id: null, faces, created_at: '', updated_at: '' }
}
// A face in review, due `daysAgo` days ago, last seen `seenAgo` days before now.
function reviewFace(stability: number, seenAgo: number, dueAgo = 0) {
  const day = 86_400_000
  return { ...newFace(0, NOW), state: 2, stability, difficulty: 5, reps: 3, scheduled_days: seenAgo - dueAgo, last_review: new Date(NOW.getTime() - seenAgo * day).toISOString(), due: new Date(NOW.getTime() - dueAgo * day).toISOString() }
}
const review = (deck: number, was: number): CardReview => ({ card_id: 1, deck_id: deck, face: 0, grade: 3, was, day: TODAY, reviewed_at: '' })
const stack = (cards: Flashcard[], o: { decks?: CardDeck[]; reviews?: CardReview[]; extra?: number; settings?: Partial<typeof DEFAULT_CARD_SETTINGS> } = {}) =>
  buildStack({ cards, decks: o.decks ?? [], reviewsToday: o.reviews ?? [], settings: { ...DEFAULT_CARD_SETTINGS, ...o.settings }, now: NOW, today: TODAY, extra: o.extra })

describe('card faces', () => {
  it('basic has one face, reversed two, cloze one per gap', () => {
    expect(faceCount('basic', 'x')).toBe(1)
    expect(faceCount('reversed', 'x')).toBe(2)
    expect(faceCount('cloze', 'The {{sun}} and the {{moon}}')).toBe(2)
  })
  it('editing keeps the memory of faces still there', () => {
    const seen = { ...newFace(0, NOW), reps: 4 }
    const faces = syncFaces('cloze', '{{a}} {{b}} {{c}}', [seen], NOW)
    expect(faces.map(f => f.face)).toEqual([0, 1, 2])
    expect(faces[0].reps).toBe(4)
    expect(syncFaces('basic', 'x', faces, NOW)).toHaveLength(1)
  })
  it('a cloze face hides its gap and shows the others', () => {
    const t = 'The {{sun}} rises in the {{east}}'
    expect(clozeParts(t, 1, false).map(p => p.text).join('')).toBe('The sun rises in the […]')
    expect(clozeParts(t, 1, true).find(p => p.mark === 'answer')?.text).toBe('east')
    expect(faceSides('reversed', 'hola', 'hello', 1)).toEqual({ ask: 'hello', answer: 'hola' })
  })
})

describe('cards from notes', () => {
  it('finds question :: answer lines, not code or std::vector', () => {
    const body = '# Bio\n- Powerhouse? :: mitochondria\n- [ ] Ribosome job :: proteins\nstd::vector is C++\n```\nx :: y\n```\nempty :: \n1. Capital of France :: Paris'
    expect(cardLines(body)).toEqual([
      { front: 'Powerhouse?', back: 'mitochondria' },
      { front: 'Ribosome job', back: 'proteins' },
      { front: 'Capital of France', back: 'Paris' },
    ])
  })
  it('an edited line keeps its card; a deleted line removes it', () => {
    const existing = [{ id: 1, front: 'a', back: '1' }, { id: 2, front: 'b', back: '2' }, { id: 3, front: 'c', back: '3' }]
    const change = matchNoteCards(existing, [{ front: 'a', back: '1' }, { front: 'b', back: 'two' }, { front: 'new', back: '4' }])
    expect(change.update).toEqual([{ id: 2, front: 'b', back: 'two' }, { id: 3, front: 'new', back: '4' }])
    expect(change.add).toEqual([])
    expect(change.remove).toEqual([])
    const fewer = matchNoteCards(existing, [{ front: 'c', back: '3' }])
    expect(fewer.remove.sort()).toEqual([1, 2])
    expect(matchNoteCards([], [{ front: 'x', back: 'y' }]).add).toHaveLength(1)
  })
})

describe('importing', () => {
  it('reads tab-separated lines and skips half ones', () => {
    expect(parseImport('hola\thello\ngato\tcat\njust a front\n\n')).toEqual({ cards: [{ front: 'hola', back: 'hello' }, { front: 'gato', back: 'cat' }], skipped: 1 })
  })
  it("understands Anki's headers, quotes and html", () => {
    const anki = '#separator:tab\n#html:true\n#tags column:3\n"two<br>lines"\tback &amp; more\ttag1\nfront\t"has ""quotes"""'
    expect(parseImport(anki).cards).toEqual([{ front: 'two\nlines', back: 'back & more' }, { front: 'front', back: 'has "quotes"' }])
  })
})

describe('scheduling', () => {
  it('each button brings it back later than the one before', () => {
    const p = previews(newFace(0, NOW), NOW)
    expect(p[1].getTime()).toBeLessThan(p[3].getTime())
    expect(p[3].getTime()).toBeLessThan(p[4].getTime())
    const easy = gradeFace(newFace(0, NOW), 4, NOW)
    expect(easy.state).toBe(2)
    expect(easy.last_review).toBe(NOW.toISOString())
  })
  it('says how long in words', () => {
    const at = (min: number) => new Date(NOW.getTime() + min * 60000)
    expect(waitLabel(NOW, at(1))).toBe('1 min')
    expect(waitLabel(NOW, at(1440))).toBe('1 day')
    expect(waitLabel(NOW, at(1440 * 21))).toBe('3 wk')
  })
})

describe('the daily stack', () => {
  it('caps reviews and new cards, counting what was done today', () => {
    const cards = [...Array.from({ length: 5 }, (_, i) => card(i + 1, 0, [reviewFace(5, 6)])), ...Array.from({ length: 5 }, (_, i) => card(i + 10))]
    const s = stack(cards, { settings: { reviews_per_day: 3, new_per_day: 2 } })
    expect(s.filter(x => x.kind === 'review')).toHaveLength(3)
    expect(s.filter(x => x.kind === 'new')).toHaveLength(2)
    const later = stack(cards, { settings: { reviews_per_day: 3, new_per_day: 2 }, reviews: [review(0, 2), review(0, 2), review(0, 0)] })
    expect(later.filter(x => x.kind === 'review')).toHaveLength(1)
    expect(later.filter(x => x.kind === 'new')).toHaveLength(1)
  })
  it('puts the most forgotten first and "a few more" adds past the cap', () => {
    const cards = [card(1, 0, [reviewFace(30, 3)]), card(2, 0, [reviewFace(2, 10)]), card(3, 0, [reviewFace(10, 10)])]
    expect(stack(cards).map(x => x.card_id)).toEqual([2, 3, 1])
    expect(stack(cards, { settings: { reviews_per_day: 1 } })).toHaveLength(1)
    expect(stack(cards, { settings: { reviews_per_day: 1 }, extra: 10 })).toHaveLength(3)
  })
  it('"a few more" gives that many past the cap, counting the ones done, then stops', () => {
    const cards = Array.from({ length: 30 }, (_, i) => card(i + 1))
    const doneNew = (n: number) => Array.from({ length: n }, () => review(0, 0))
    const fresh = (n: number) => stack(cards, { settings: { new_per_day: 5 }, reviews: doneNew(n), extra: 10 }).filter(x => x.kind === 'new')
    expect(fresh(5)).toHaveLength(10)
    expect(fresh(12)).toHaveLength(3)
    expect(fresh(15)).toHaveLength(0)
  })
  it('leaves out cards due after the game day ends (3 AM)', () => {
    const tomorrow = { ...reviewFace(5, 1), due: '2026-11-21T10:00:00' }
    const tonight = { ...reviewFace(5, 1), due: '2026-11-21T02:00:00' }
    expect(stack([card(1, 0, [tomorrow]), card(2, 0, [tonight])]).map(x => x.card_id)).toEqual([2])
  })
  it('an exam deck has no cap and spreads its new cards', () => {
    const deck: CardDeck = { id: 7, name: 'Bio', exam_on: '2026-11-30', folder_id: 0, labels: [], created_at: '' }
    const cards = [...Array.from({ length: 5 }, (_, i) => card(i + 1, 7, [reviewFace(5, 6)])), ...Array.from({ length: 9 }, (_, i) => card(i + 20, 7))]
    const s = stack(cards, { decks: [deck], settings: { reviews_per_day: 1, new_per_day: 1 } })
    expect(s.filter(x => x.kind === 'review')).toHaveLength(5)
    // 10 days to the exam, seen all 7 days before: today, 21, 22, 23 → 9 over 4 days, 3 today.
    expect(s.filter(x => x.kind === 'new')).toHaveLength(3)
  })
})

describe('priority cards', () => {
  const prio = (c: Flashcard) => ({ ...c, priority: true })
  it('come first, all their new ones past the cap, and leave the others their room', () => {
    const cards = [card(1), card(2), card(3, 0, [reviewFace(2, 10, 1)]), prio(card(4)), prio(card(5)), prio(card(6, 0, [reviewFace(2, 10, 1)])), prio(card(7, 0, [reviewFace(50, 1, -5)]))]
    const ids = stack(cards, { settings: { new_per_day: 1 } }).map(i => i.card_id)
    expect(ids.slice(0, 3)).toEqual([6, 4, 5])
    expect(ids).not.toContain(7)
    expect(ids.slice(3).sort()).toEqual([1, 3])
  })
  it('the later ones are new after the plain ones', () => {
    expect(stack([{ ...prio(card(1)), priority_later: true }, prio(card(2))]).map(i => i.card_id)).toEqual([2, 1])
  })
  it("answered today they don't use up the others' caps", () => {
    const reviews = [{ ...review(0, 0), card_id: 4 }]
    expect(stack([card(1), prio(card(4, 0, [reviewFace(50, 0, -5)]))], { reviews, settings: { new_per_day: 1 } }).map(i => i.card_id)).toEqual([1])
  })
})

describe('exam mode spread', () => {
  const s = DEFAULT_CARD_SETTINGS
  it('aims for a week before the exam', () => {
    expect(examNewToday(40, '2026-12-17', TODAY, s)).toBe(2) // 27 days, 21 to spread over
    expect(examNewToday(40, '2026-11-27', TODAY, s)).toBe(40) // the week-before day is today
  })
  it('three days before when more than 100 are still new, or the week is gone', () => {
    expect(examNewToday(150, '2026-12-17', TODAY, s)).toBe(Math.ceil(150 / 25))
    expect(examNewToday(20, '2026-11-25', TODAY, s)).toBe(7) // 5 days left: aim for 3 before, so today, 21, 22
    expect(examNewToday(20, '2026-11-22', TODAY, s)).toBe(20)
  })
})
