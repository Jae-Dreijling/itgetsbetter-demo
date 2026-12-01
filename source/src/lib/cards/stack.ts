import { addDays, differenceInCalendarDays, parseISO, setHours, startOfDay } from 'date-fns'
import type { CardDeck, CardReview, CardSettings, DeckFolder, Flashcard } from '../../types'
import { examOf } from './deckFolders'
import { climbPools, pickNew } from './levels'
import { isLearning, isNew, recall } from './schedule'

// The daily stack (PLAN, Flashcards step 2): at most N reviews a day plus a
// few new cards, the ones you're most likely to have forgotten first. Nothing
// here counts what's overdue: what didn't fit today is simply in a later
// stack. A deck in exam mode has no cap on its reviews, and its new cards are
// spread so you've seen every one a week before the exam (three days when
// more than 100 are still new; the user, 2026-11-20). New cards come in the
// deck's own order (easy to hard) and climb its levels (lib/cards/levels).
// Priority cards (the user, 2026-11-25) come before all of that: every one of
// their sides that's due, then every new one in the deck's order, outside the
// caps and the levels (and not counted against the caps), spaced as usual.

export const DEFAULT_CARD_SETTINGS: Omit<CardSettings, 'id'> = {
  reviews_per_day: 100,
  new_per_day: 10,
  exam_days_before: 7,
  exam_days_late: 3,
  exam_late_over: 100,
}

export const A_FEW_MORE = 10

export interface StackItem { card_id: number; face: number; deck_id: number; kind: 'new' | 'learning' | 'review' }

// The game day ends at 3 AM (lib/core/date).
export function endOfDay(today: string): Date {
  return setHours(startOfDay(addDays(parseISO(today), 1)), 3)
}

export const examActive = (deck: Pick<CardDeck, 'exam_on'> | undefined, today: string) => !!deck?.exam_on && deck.exam_on >= today

// New cards to see today in a deck in exam mode, so every one is seen by
// `exam_days_before` days before the exam (`exam_days_late` when more than
// `exam_late_over` are still new, or the earlier day has passed); on or past
// that day, all of them. `unseen` is how many were new at the start of today.
export function examNewToday(unseen: number, examOn: string, today: string, s: Omit<CardSettings, 'id'>): number {
  if (unseen <= 0) return 0
  const until = differenceInCalendarDays(parseISO(examOn), parseISO(today))
  let before = unseen > s.exam_late_over ? s.exam_days_late : s.exam_days_before
  if (until - before < 0) before = Math.min(before, s.exam_days_late)
  const days = until - before + 1
  return days <= 1 ? unseen : Math.ceil(unseen / days)
}

export interface StackInput {
  cards: Flashcard[]
  decks: CardDeck[]
  reviewsToday: CardReview[]
  settings: Omit<CardSettings, 'id'>
  now: Date
  today: string
  extra?: number
  // Folders with an exam date cover the decks inside without one (deckFolders' examOf).
  folders?: DeckFolder[]
  // Only these decks' cards (one deck, or a whole folder): the same caps, counting
  // every answer today, but filled from these decks (Deck folders, 2026-11-21).
  deckId?: number
  deckIds?: number[]
}

export function buildStack({ cards, decks, folders = [], reviewsToday, settings, now, today, extra = 0, deckId, deckIds }: StackInput): StackItem[] {
  const only = deckIds ? new Set(deckIds) : deckId !== undefined ? new Set([deckId]) : null
  const exam = new Map(decks.flatMap(d => { const e = examOf(d, folders, today); return e ? [[d.id!, e.on] as const] : [] }))
  const eod = endOfDay(today).getTime()
  const inExam = (deck: number) => exam.has(deck)
  const prio = new Set(cards.filter(c => c.priority).map(c => c.id!))
  const later = new Set(cards.filter(c => c.priority_later).map(c => c.id!))
  const counted = reviewsToday.filter(r => !inExam(r.deck_id) && !prio.has(r.card_id))
  const doneReviews = counted.filter(r => r.was === 2).length
  const doneNew = counted.filter(r => r.was === 0).length

  type Face = StackItem & { due: number; recall: number; order: number }
  const learning: Face[] = [], reviews: Face[] = [], examReviews: Face[] = [], fresh: Face[] = []
  const prioDue: Face[] = [], prioNew: Face[] = []
  const examFresh = new Map<number, Face[]>()
  for (const c of cards) {
    if (only && !only.has(c.deck_id)) continue
    for (const f of c.faces) {
      const due = Date.parse(f.due)
      const item = { card_id: c.id!, face: f.face, deck_id: c.deck_id, due, recall: 0, order: c.id! * 1000 + f.face }
      if (c.priority) {
        if (isNew(f)) prioNew.push({ ...item, kind: 'new' })
        else if (due < eod) {
          if (isLearning(f)) learning.push({ ...item, kind: 'learning' })
          else prioDue.push({ ...item, kind: 'review', recall: recall(f, now) })
        }
        continue
      }
      if (isNew(f)) {
        const face: Face = { ...item, kind: 'new' }
        if (inExam(c.deck_id)) examFresh.set(c.deck_id, [...(examFresh.get(c.deck_id) ?? []), face])
        else fresh.push(face)
      } else if (due < eod) {
        if (isLearning(f)) learning.push({ ...item, kind: 'learning' })
        else (inExam(c.deck_id) ? examReviews : reviews).push({ ...item, kind: 'review', recall: recall(f, now) })
      }
    }
  }

  const byRecall = (a: Face, b: Face) => a.recall - b.recall || a.order - b.order
  const byOrder = (a: Face, b: Face) => a.order - b.order
  reviews.sort(byRecall)
  fresh.sort(byOrder)

  const reviewRoom = Math.max(0, settings.reviews_per_day - doneReviews)
  const newRoom = Math.max(0, settings.new_per_day - doneNew)
  // "A few more" is that many past today's caps, less the ones already answered
  // past them (without this the stack kept refilling: found 2026-11-23).
  const extraLeft = Math.max(0, extra - Math.max(0, doneReviews - settings.reviews_per_day) - Math.max(0, doneNew - settings.new_per_day))
  const moreReviews = Math.min(extraLeft, Math.max(0, reviews.length - reviewRoom))
  const moreNew = extraLeft - moreReviews
  const takenReviews = [...reviews.slice(0, reviewRoom + moreReviews), ...examReviews].sort(byRecall)
  // New ones climb the levels (lib/cards/levels): easier first, a few harder.
  const doneNewIds = counted.filter(r => r.was === 0).map(r => r.card_id)
  const takenNew = pickNew(climbPools(cards, decks, fresh, settings.new_per_day, doneNewIds), newRoom, moreNew)
  for (const [id, examOn] of exam) {
    const faces = (examFresh.get(id) ?? []).sort(byOrder)
    const doneHere = reviewsToday.filter(r => r.was === 0 && r.deck_id === id).length
    const want = examNewToday(faces.length + doneHere, examOn, today, settings) - doneHere
    takenNew.push(...faces.slice(0, Math.max(0, want)))
  }

  // Reviews with the new ones spread among them; learning ones that are due
  // first, those still waiting last (shown early only when nothing else is left).
  const mixed: Face[] = []
  const every = takenNew.length ? Math.max(1, Math.round(takenReviews.length / takenNew.length)) : 0
  let r = 0
  for (const n of takenNew) {
    mixed.push(...takenReviews.slice(r, r + every))
    r += every
    mixed.push(n)
  }
  mixed.push(...takenReviews.slice(r))
  learning.sort((a, b) => a.due - b.due)
  const nowMs = now.getTime()
  // Priority: due learning ones, then due reviews, then the new ones; the
  // learning ones still waiting go before the others' waiting ones.
  const due = learning.filter(f => f.due <= nowMs), waiting = learning.filter(f => f.due > nowMs)
  const isPrio = (f: Face) => prio.has(f.card_id), notPrio = (f: Face) => !prio.has(f.card_id)
  const stack = [...due.filter(isPrio), ...prioDue.sort(byRecall), ...prioNew.sort((a, b) => Number(later.has(a.card_id)) - Number(later.has(b.card_id)) || byOrder(a, b)), ...due.filter(notPrio), ...mixed, ...waiting.filter(isPrio), ...waiting.filter(notPrio)]
  return stack.map(({ card_id, face, deck_id, kind }) => ({ card_id, face, deck_id, kind }))
}
