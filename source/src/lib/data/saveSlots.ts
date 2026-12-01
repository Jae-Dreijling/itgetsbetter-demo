import { RELATION_KINDS } from '../companion/relationships'
import { db } from '../../db'
import { nowISO } from '../core/date'
import { changeCloseness, closenessAfter, FRIEND_AT } from '../companion/closeness'
import type { GameCompanionAffinity, SaveBond, SaveSlot, CompanionRelation } from '../../types'

// Save slots (STORY-PLAN "Save files", decided 2026-11-03): five saves for
// replaying the Journey, one of them the main one, and the app always follows
// the main one. So gameCompanionAffinity keeps holding the main save's
// relationships, exactly as everything in the app expects, and another save's
// are kept apart in saveBonds, read and written only by the Journey. Making
// another save the main one swaps the two.
//
// A save also has its own quests and flags (save_slot on those tables), gold,
// region, keys and a few things on this device, which change places when you
// switch saves. Your home, its furniture, Sparks and all of the app are shared.

export const SLOT_COUNT = 5
// The test save (lib/story/storyEvents): hidden, never one of the five.
export const TEST_SLOT = 99
const FIRST_SLOT = 1

// How much closeness the Journey itself has given or taken, per companion, so undoing a story
// step (lib/data/undoSteps) takes back only the Journey's part of the main save's closeness and
// leaves what the app gave since.
export const LEDGER_KEY = 'igb_closeness_ledger'
export function readLedger(local: Record<string, string>): Record<string, number> {
  try { return JSON.parse(local[LEDGER_KEY] ?? '{}') as Record<string, number> } catch { return {} }
}
function noteJourneyDelta(companionId: number, applied: number) {
  if (!applied) return
  try {
    const ledger = readLedger({ [LEDGER_KEY]: localStorage.getItem(LEDGER_KEY) ?? '{}' })
    ledger[companionId] = (ledger[companionId] ?? 0) + applied
    localStorage.setItem(LEDGER_KEY, JSON.stringify(ledger))
  } catch { /* nothing kept: an undo then leaves this closeness as it is */ }
}

// What's kept on this device per save: exact keys, and everything starting with these.
const SAVE_KEYS = ['igb_crushes', 'igb_hurt', 'igb_witnessed', 'igb_journey_where', 'igb_journey_spot', 'igb_fortune_week', 'igb_game_beg_date', 'igb_game_performs', 'igb_joined_routines', 'igb_get_togethers', 'igb_invites', 'igb_outings', 'igb_parties', 'igb_dates', 'igb_apple_orders', 'igb_mac_covers', 'igb_mac_date_ask', 'igb_with_you_duty', 'igb_try_asked', 'igb_study', 'igb_tastes', 'igb_date_talk', 'igb_movie_asks', 'igb_movie_memories', LEDGER_KEY]
const SAVE_PREFIXES = ['igb_boss_']

export function takeLocal(store: Pick<Storage, 'length' | 'key' | 'getItem' | 'removeItem'>): Record<string, string> {
  const out: Record<string, string> = {}
  const names: string[] = []
  for (let i = 0; i < store.length; i++) {
    const k = store.key(i)
    if (k && (SAVE_KEYS.includes(k) || SAVE_PREFIXES.some(p => k.startsWith(p)))) names.push(k)
  }
  for (const k of names) {
    const v = store.getItem(k)
    if (v !== null) out[k] = v
    store.removeItem(k)
  }
  return out
}

// A copy of what the active save keeps on this device, for a backup.
export function peekLocal(): Record<string, string> {
  const out: Record<string, string> = {}
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)
      const v = k === null ? null : localStorage.getItem(k)
      if (k !== null && v !== null && (SAVE_KEYS.includes(k) || SAVE_PREFIXES.some(p => k.startsWith(p)))) out[k] = v
    }
  } catch { /* nothing kept */ }
  return out
}
// And putting it back: what's there now makes way.
export function restoreLocal(saved: Record<string, string>) {
  try {
    takeLocal(localStorage)
    for (const [k, v] of Object.entries(saved)) localStorage.setItem(k, v)
  } catch { /* nothing to restore into */ }
}

// Relationships between companions belong to a save (decided by the user, 2026-11-06), and
// so does what they remember about you (2026-11-09). The tables hold the save you're
// playing, so nothing that reads them needs to know. A save
// that has none yet starts from the canon ones (the brothers are siblings), at their start.
function canonOnly(rows: CompanionRelation[]): CompanionRelation[] {
  // A new save starts back at canon, with nothing "as far as you know" (WORLD-CHECK 21).
  return rows.filter(r => r.kind).map(r => {
    const fresh = { ...r, score: RELATION_KINDS[r.kind!].start, met_at: null, day: null, day_gain: 0 }
    delete fresh.known
    delete fresh.known_at
    return fresh
  })
}
async function swapRelations(leaving: SaveSlot, target: SaveSlot): Promise<void> {
  await db.transaction('rw', db.companionRelations, db.socialEvents, db.companionMemories, db.saveSlots, async () => {
    const [relations, events, memories] = await Promise.all([db.companionRelations.toArray(), db.socialEvents.toArray(), db.companionMemories.toArray()])
    await db.saveSlots.update(leaving.id!, { relations, social_events: events, memories })
    await db.companionRelations.clear()
    await db.socialEvents.clear()
    await db.companionMemories.clear()
    await db.companionRelations.bulkAdd(target.relations ?? canonOnly(relations))
    await db.socialEvents.bulkAdd(target.social_events ?? [])
    await db.companionMemories.bulkAdd(target.memories ?? memories)
    await db.saveSlots.update(target.id!, { relations: undefined, social_events: undefined, memories: undefined })
  })
}

function swapLocal(next: Record<string, string>): Record<string, string> {
  try {
    const old = takeLocal(localStorage)
    for (const [k, v] of Object.entries(next)) localStorage.setItem(k, v)
    return old
  } catch {
    return {}
  }
}

export interface SaveState { active: number; main: number }

// Which save you're playing and which is the main one. A save that doesn't exist
// doesn't count (nothing made yet, or the Journey was reset): that's the first.
//
// Anything a live query reads has to start before the first await: after awaiting
// another async function, Dexie has lost track of the live query and those reads are
// no longer watched. So read a table alongside this, with Promise.all, not after it
// (this made scenes replay forever, 2026-11-07; lib/data/liveSaveReads.test).
export async function saveState(): Promise<SaveState> {
  const [rows, p] = await Promise.all([db.saveSlots.toArray(), db.userProfile.toCollection().first()])
  const made = new Set(rows.map(r => r.slot))
  const pick = (slot: number | undefined) => (slot !== undefined && made.has(slot) ? slot : FIRST_SLOT)
  return { active: pick(p?.save_active), main: pick(p?.save_main) }
}

export const activeSlot = async () => (await saveState()).active

const freshRow = (slot: number, name?: string): SaveSlot => ({
  slot, name: name?.trim() || `Save ${slot}`, started_at: nowISO(), last_played_at: nowISO(), gold: 0, region: 'town', keys: [], local: {},
})

async function rowOf(slot: number): Promise<SaveSlot> {
  const row = await db.saveSlots.where('slot').equals(slot).first()
  if (row) return row
  const fresh = freshRow(slot)
  return { ...fresh, id: await db.saveSlots.add(fresh) }
}

// ── The Journey's relationships ──

// The bonds of the save you're playing.
export async function journeyBonds(): Promise<(GameCompanionAffinity | SaveBond)[]> {
  const [{ active, main }, mine, others] = await Promise.all([saveState(), db.gameCompanionAffinity.toArray(), db.saveBonds.toArray()])
  return active === main ? mine : others.filter(b => b.slot === active)
}

export async function journeyBondOf(companionId: number): Promise<GameCompanionAffinity | SaveBond | undefined> {
  return (await journeyBonds()).find(b => b.companion_id === companionId)
}

// A bond in another save, made if needed. Custom lover lines and a home region
// are settings on the companion rather than progress, so they come along.
export async function saveBondFor(slot: number, companionId: number): Promise<SaveBond> {
  const row = await db.saveBonds.where('[slot+companion_id]').equals([slot, companionId]).first()
  if (row) return row
  const main = await db.gameCompanionAffinity.where('companion_id').equals(companionId).first()
  const fresh: SaveBond = {
    slot, companion_id: companionId, affinity: 0, is_lover: false, lover_dialogue: main?.lover_dialogue ?? [],
    home_region: main?.home_region ?? 'town', is_discovered: false, last_visit_at: null, created_at: nowISO(),
  }
  return { ...fresh, id: await db.saveBonds.add(fresh) }
}

// Closeness from a moment in the Journey: it counts for the save you're playing.
// Moments in the app use changeCloseness, which is always the main save.
export async function changeJourneyCloseness(companionId: number, delta: number): Promise<number> {
  const { active, main } = await saveState()
  if (active === main) {
    const before = (await db.gameCompanionAffinity.where('companion_id').equals(companionId).first())?.affinity ?? 0
    const next = await changeCloseness(companionId, delta)
    noteJourneyDelta(companionId, next - before)
    return next
  }
  const bond = await saveBondFor(active, companionId)
  const next = closenessAfter(bond.affinity, delta)
  await db.saveBonds.update(bond.id!, { affinity: next })
  noteJourneyDelta(companionId, next - bond.affinity)
  return next
}

// The debug mode (test save only): closeness set straight to a value, past any cap.
export async function setJourneyCloseness(companionId: number, value: number): Promise<void> {
  const { active } = await saveState()
  if (active !== TEST_SLOT) return
  const bond = await saveBondFor(active, companionId)
  // "Not met" (0) in the debug panel means a stranger again: the met checkmark goes too (lib/companion/met).
  await db.saveBonds.update(bond.id!, value === 0 ? { affinity: 0, met_at: undefined } : { affinity: value })
}

// ── Saves ──

async function startPlaying(row: SaveSlot, profileId: number | undefined) {
  const game = await db.gameState.toCollection().first()
  if (game) await db.gameState.update(game.id!, { gold: row.gold, current_region: row.region })
  if (profileId !== undefined) await db.userProfile.update(profileId, { home_keys: row.keys, save_active: row.slot })
  await db.saveSlots.update(row.id!, { last_played_at: nowISO() })
}

export async function switchTo(slot: number): Promise<void> {
  const { active, main } = await saveState()
  const profile = await db.userProfile.toCollection().first()
  // Pointers first, so they're written even when there were no saves yet.
  if (profile) await db.userProfile.update(profile.id!, { save_main: main })
  const leaving = await rowOf(active)
  if (slot === active) return
  const game = await db.gameState.toCollection().first()
  const target = await rowOf(slot)
  await db.saveSlots.update(leaving.id!, {
    gold: game?.gold ?? leaving.gold, region: game?.current_region ?? leaving.region, keys: profile?.home_keys ?? [], local: swapLocal(target.local), last_played_at: nowISO(),
  })
  await swapRelations(leaving, target)
  await startPlaying(target, profile?.id)
}

export async function startNewSave(slot: number, name?: string): Promise<void> {
  const existing = await db.saveSlots.where('slot').equals(slot).count()
  if (existing) throw new Error(`Save ${slot} is already in use`)
  // The save you were playing gets its row first, or a first new save would count as the only one.
  const { active } = await saveState()
  await rowOf(active)
  // A new save: nobody remembers anything about you yet.
  await db.saveSlots.add({ ...freshRow(slot, name), memories: [] })
  await db.undoSteps.where('save_slot').equals(slot).delete()
  await switchTo(slot)
}

export async function renameSave(slot: number, name: string): Promise<void> {
  const row = await rowOf(slot)
  if (name.trim()) await db.saveSlots.update(row.id!, { name: name.trim() })
}

function withoutId<T extends { id?: number }>(row: T): T {
  const copy = { ...row }
  delete copy.id
  return copy
}

// The app starts following this save, and the old main becomes an ordinary one.
export async function makeMain(slot: number): Promise<void> {
  const { active, main } = await saveState()
  if (slot === main) return
  await rowOf(active)
  await rowOf(slot)
  // Their closeness changes tables: undo steps from before can't be put back right.
  await db.undoSteps.where('save_slot').anyOf([slot, main]).delete()
  await db.transaction('rw', db.gameCompanionAffinity, db.saveBonds, db.userProfile, async () => {
    const oldMain = await db.gameCompanionAffinity.toArray()
    const coming = await db.saveBonds.where('slot').equals(slot).toArray()
    const settingsOf = new Map(oldMain.map(b => [b.companion_id, b]))
    await db.gameCompanionAffinity.clear()
    await db.saveBonds.where('slot').equals(slot).delete()
    await db.saveBonds.bulkAdd(oldMain.map(b => withoutId({ ...b, slot: main })))
    await db.gameCompanionAffinity.bulkAdd(coming.map(b => {
      const { slot: _slot, ...bond } = withoutId(b)
      void _slot
      return { ...bond, lover_dialogue: settingsOf.get(b.companion_id)?.lover_dialogue ?? b.lover_dialogue }
    }))
    // Whoever the new main hadn't met keeps their settings too, with no closeness.
    const has = new Set(coming.map(b => b.companion_id))
    await db.gameCompanionAffinity.bulkAdd(oldMain.filter(b => !has.has(b.companion_id)).map(b => ({
      ...withoutId(b), affinity: 0, is_lover: false, is_discovered: false, last_visit_at: null, met_at: undefined,
    })))
    const profile = await db.userProfile.toCollection().first()
    if (profile) await db.userProfile.update(profile.id!, { save_main: slot, save_active: active })
  })
}

// Never the main one. If you're playing it, you go back to the main one first.
export async function deleteSave(slot: number): Promise<void> {
  const { active, main } = await saveState()
  if (slot === main) return
  if (slot === active) await switchTo(main)
  await db.saveBonds.where('slot').equals(slot).delete()
  await db.storyQuests.where('save_slot').equals(slot).delete()
  await db.storyFlags.where('save_slot').equals(slot).delete()
  await db.reputation.where('save_slot').equals(slot).delete()
  await db.saveSlots.where('slot').equals(slot).delete()
  await db.undoSteps.where('save_slot').equals(slot).delete()
  await db.calendarEvents.filter(e => e.from_game === true && e.save_slot === slot).delete()
}

export interface SaveSummary {
  slot: number
  row: SaveSlot | null
  isMain: boolean
  isActive: boolean
  friends: number
  questsDone: number
  gold: number
}

// All five, for the saves page. The save you're playing always counts as started.
export async function listSaves(): Promise<SaveSummary[]> {
  const [{ active, main }, rows, game, mainBonds, saveBonds, allQuests] = await Promise.all([
    saveState(), db.saveSlots.toArray(), db.gameState.toCollection().first(), db.gameCompanionAffinity.toArray(), db.saveBonds.toArray(), db.storyQuests.toArray(),
  ])
  const out: SaveSummary[] = []
  for (let slot = 1; slot <= SLOT_COUNT; slot++) {
    const row = rows.find(r => r.slot === slot) ?? (slot === active ? freshRow(slot) : null)
    const bonds = slot === main ? mainBonds : saveBonds.filter(b => b.slot === slot)
    const quests = allQuests.filter(q => q.save_slot === slot)
    out.push({
      slot, row, isMain: slot === main, isActive: slot === active,
      friends: bonds.filter(b => b.affinity >= FRIEND_AT).length,
      questsDone: quests.filter(q => q.status === 'done' || q.times_done > 0).length,
      gold: slot === active ? game?.gold ?? 0 : row?.gold ?? 0,
    })
  }
  return out
}
