import { settledRegion } from './lib/story/realms'
import { IS_DEMO } from './lib/core/demo'
import { fixedName } from './lib/companion/nameFixes'
import Dexie, { type EntityTable, type Table } from 'dexie'
import { meetingAt, withMet } from './lib/companion/met'
import type { UserProfile, WeightEntry, MealEntry, MeasurementEntry, AppOpenLog, Label, Habit, HabitCompletion, Task, Project, WaterEntry, ExerciseEntry, MoodEntry, MoodTag, SleepEntry, Medicine, MedicineLog, PointsTransaction, Reward, RewardClaim, Achievement, ProgressPhoto, GroceryList, GroceryItem, Book, Companion, MotivationNote, GameState, GameQuest, GameCompanionAffinity, GameCustomQuestion, FastingRecord, PersonalityGroup, Win, Recipe, MealPlanItem, AbstinenceCounter, AbstinenceEvent, Person, SocialContact, GoalTrack, GoalMilestone, NonScaleCheck, CravingEvent, FutureLetter, Folder, CompanionMemory, CompanionGift, CompanionRelation, SocialEvent, CalendarEvent, IcsCalendar, IcsEvent, Show, StoryQuestProgress, StoryFlag, CleaningRoom, CleaningTask, SaveSlot, SaveBond, UndoStep, SceneNote, TownReputation, TryItem, TryTrial, TryCheckin, Note, NoteImage, Flashcard, CardDeck, DeckFolder, CardReview, CardSettings } from './types'
import { mergeQuotesIntoCompanions } from './lib/data/quotesMigration'
import { autoFromText } from './lib/health/goals'
import { foldDeckNames, TOP_FOLDER } from './lib/cards/deckFolders'

const DEFAULT_LABELS = [
  { name: 'Health', color: '#5cb176' },
  { name: 'Exercise', color: '#f47e6c' },
  { name: 'School', color: '#4eb499' },
  { name: 'Work', color: '#eaaa08' },
]

export class ItGetsBetterDB extends Dexie {
  userProfile!: EntityTable<UserProfile, 'id'>
  weightEntries!: EntityTable<WeightEntry, 'id'>
  mealEntries!: EntityTable<MealEntry, 'id'>
  measurements!: EntityTable<MeasurementEntry, 'id'>
  appOpenLog!: EntityTable<AppOpenLog, 'id'>
  labels!: EntityTable<Label, 'id'>
  habits!: EntityTable<Habit, 'id'>
  habitCompletions!: EntityTable<HabitCompletion, 'id'>
  tasks!: EntityTable<Task, 'id'>
  projects!: EntityTable<Project, 'id'>
  waterEntries!: EntityTable<WaterEntry, 'id'>
  exerciseEntries!: EntityTable<ExerciseEntry, 'id'>
  moodEntries!: EntityTable<MoodEntry, 'id'>
  moodTags!: EntityTable<MoodTag, 'id'>
  sleepEntries!: EntityTable<SleepEntry, 'id'>
  medicines!: EntityTable<Medicine, 'id'>
  medicineLogs!: EntityTable<MedicineLog, 'id'>
  pointsTransactions!: EntityTable<PointsTransaction, 'id'>
  rewards!: EntityTable<Reward, 'id'>
  rewardClaims!: EntityTable<RewardClaim, 'id'>
  achievements!: EntityTable<Achievement, 'id'>
  progressPhotos!: EntityTable<ProgressPhoto, 'id'>
  groceryLists!: EntityTable<GroceryList, 'id'>
  groceryItems!: EntityTable<GroceryItem, 'id'>
  books!: EntityTable<Book, 'id'>
  tryItems!: EntityTable<TryItem, 'id'>
  notes!: EntityTable<Note, 'id'>
  noteImages!: EntityTable<NoteImage, 'id'>
  cardDecks!: EntityTable<CardDeck, 'id'>
  deckFolders!: EntityTable<DeckFolder, 'id'>
  cards!: EntityTable<Flashcard, 'id'>
  cardReviews!: EntityTable<CardReview, 'id'>
  cardSettings!: EntityTable<CardSettings, 'id'>
  tryTrials!: EntityTable<TryTrial, 'id'>
  tryCheckins!: EntityTable<TryCheckin, 'id'>
  companions!: EntityTable<Companion, 'id'>
  motivationNotes!: EntityTable<MotivationNote, 'id'>
  gameState!: EntityTable<GameState, 'id'>
  gameQuests!: EntityTable<GameQuest, 'id'>
  gameCompanionAffinity!: EntityTable<GameCompanionAffinity, 'id'>
  gameCustomQuestions!: EntityTable<GameCustomQuestion, 'id'>
  fastingRecords!: EntityTable<FastingRecord, 'id'>
  personalityGroups!: EntityTable<PersonalityGroup, 'id'>
  wins!: EntityTable<Win, 'id'>
  recipes!: EntityTable<Recipe, 'id'>
  mealPlanItems!: EntityTable<MealPlanItem, 'id'>
  abstinenceCounters!: EntityTable<AbstinenceCounter, 'id'>
  abstinenceEvents!: EntityTable<AbstinenceEvent, 'id'>
  people!: EntityTable<Person, 'id'>
  socialContacts!: EntityTable<SocialContact, 'id'>
  goalTracks!: EntityTable<GoalTrack, 'id'>
  goalMilestones!: EntityTable<GoalMilestone, 'id'>
  nonScaleChecks!: EntityTable<NonScaleCheck, 'id'>
  cravingEvents!: EntityTable<CravingEvent, 'id'>
  futureLetters!: EntityTable<FutureLetter, 'id'>
  folders!: EntityTable<Folder, 'id'>
  companionMemories!: EntityTable<CompanionMemory, 'id'>
  companionGifts!: EntityTable<CompanionGift, 'id'>
  companionRelations!: EntityTable<CompanionRelation, 'id'>
  socialEvents!: EntityTable<SocialEvent, 'id'>
  calendarEvents!: EntityTable<CalendarEvent, 'id'>
  icsCalendars!: EntityTable<IcsCalendar, 'id'>
  icsEvents!: EntityTable<IcsEvent, 'id'>
  shows!: EntityTable<Show, 'id'>
  storyQuests!: EntityTable<StoryQuestProgress, 'id'>
  storyFlags!: EntityTable<StoryFlag, 'id'>
  cleaningRooms!: EntityTable<CleaningRoom, 'id'>
  cleaningTasks!: EntityTable<CleaningTask, 'id'>
  saveSlots!: EntityTable<SaveSlot, 'id'>
  saveBonds!: EntityTable<SaveBond, 'id'>
  sceneNotes!: EntityTable<SceneNote, 'id'>
  reputation!: EntityTable<TownReputation, 'id'>
  undoSteps!: EntityTable<UndoStep, 'id'>

  // The name is only overridden in tests, to run upgrades on a separate database.
  constructor(name = 'ItGetsBetter') {
    super(name)

    this.version(1).stores({
      userProfile: '++id',
      weightEntries: '++id, date, logged_at',
      mealEntries: '++id, date, meal_slot, logged_at',
      measurements: '++id, date',
      appOpenLog: '++id, date',
    })

    this.version(2).stores({
      userProfile: '++id',
      weightEntries: '++id, date, logged_at',
      mealEntries: '++id, date, meal_slot, logged_at',
      measurements: '++id, date',
      appOpenLog: '++id, date',
      labels: '++id',
      habits: '++id, is_active, is_queued',
      habitCompletions: '++id, habit_id, date',
      tasks: '++id, project_id, parent_task_id, is_completed, due_date, priority',
      projects: '++id',
    })

    this.version(3).stores({
      userProfile: '++id',
      weightEntries: '++id, date, logged_at',
      mealEntries: '++id, date, meal_slot, logged_at',
      measurements: '++id, date',
      appOpenLog: '++id, date',
      labels: '++id',
      habits: '++id, is_active, is_queued',
      habitCompletions: '++id, habit_id, date',
      tasks: '++id, project_id, parent_task_id, is_completed, due_date, priority, show_in_today',
      projects: '++id',
    }).upgrade(tx => {
      return tx.table('tasks').toCollection().modify(task => {
        if (task.show_in_today === undefined) {
          task.show_in_today = true
        }
      })
    })

    this.version(4).stores({
      userProfile: '++id',
      weightEntries: '++id, date, logged_at',
      mealEntries: '++id, date, meal_slot, logged_at',
      measurements: '++id, date',
      appOpenLog: '++id, date',
      labels: '++id',
      habits: '++id, is_active, is_queued',
      habitCompletions: '++id, habit_id, date',
      tasks: '++id, project_id, parent_task_id, is_completed, due_date, priority, show_in_today',
      projects: '++id',
      waterEntries: '++id, date, logged_at',
      exerciseEntries: '++id, date, exercise_type',
    })

    this.version(5).stores({
      userProfile: '++id',
      weightEntries: '++id, date, logged_at',
      mealEntries: '++id, date, meal_slot, logged_at',
      measurements: '++id, date',
      appOpenLog: '++id, date',
      labels: '++id',
      habits: '++id, is_active, is_queued',
      habitCompletions: '++id, habit_id, date',
      tasks: '++id, project_id, parent_task_id, is_completed, due_date, priority, show_in_today',
      projects: '++id',
      waterEntries: '++id, date, logged_at',
      exerciseEntries: '++id, date, exercise_type',
      moodEntries: '++id, date, logged_at',
      moodTags: '++id',
      sleepEntries: '++id, date',
      medicines: '++id, is_active',
      medicineLogs: '++id, medicine_id, date',
      pointsTransactions: '++id, source_type, date',
      rewards: '++id, is_available',
      rewardClaims: '++id, reward_id, claimed_at',
      achievements: '++id, trigger_type, is_unlocked',
    })

    this.version(6).stores({
      userProfile: '++id',
      weightEntries: '++id, date, logged_at',
      mealEntries: '++id, date, meal_slot, logged_at',
      measurements: '++id, date',
      appOpenLog: '++id, date',
      labels: '++id',
      habits: '++id, is_active, is_queued',
      habitCompletions: '++id, habit_id, date',
      tasks: '++id, project_id, parent_task_id, is_completed, due_date, priority, show_in_today',
      projects: '++id',
      waterEntries: '++id, date, logged_at',
      exerciseEntries: '++id, date, exercise_type',
      moodEntries: '++id, date, logged_at',
      moodTags: '++id',
      sleepEntries: '++id, date',
      medicines: '++id, is_active',
      medicineLogs: '++id, medicine_id, date',
      pointsTransactions: '++id, source_type, date',
      rewards: '++id, is_available',
      rewardClaims: '++id, reward_id, claimed_at',
      achievements: '++id, trigger_type, is_unlocked',
      progressPhotos: '++id, date',
      healthInsights: '++id, correlation_type, is_confirmed, is_rejected',
    })

    this.version(7).stores({
      userProfile: '++id',
      weightEntries: '++id, date, logged_at',
      mealEntries: '++id, date, meal_slot, logged_at',
      measurements: '++id, date',
      appOpenLog: '++id, date',
      labels: '++id',
      habits: '++id, is_active, is_queued',
      habitCompletions: '++id, habit_id, date',
      tasks: '++id, project_id, parent_task_id, is_completed, due_date, priority, show_in_today',
      projects: '++id',
      waterEntries: '++id, date, logged_at',
      exerciseEntries: '++id, date, exercise_type',
      moodEntries: '++id, date, logged_at',
      moodTags: '++id',
      sleepEntries: '++id, date',
      medicines: '++id, is_active',
      medicineLogs: '++id, medicine_id, date',
      pointsTransactions: '++id, source_type, date',
      rewards: '++id, is_available',
      rewardClaims: '++id, reward_id, claimed_at',
      achievements: '++id, trigger_type, is_unlocked',
      progressPhotos: '++id, date',
      healthInsights: '++id, correlation_type, is_confirmed, is_rejected',
      customQuotes: '++id',
      scheduleProfiles: '++id, &profile_name',
      dayConfigs: '&date',
    })

    this.version(8).stores({
      userProfile: '++id',
      weightEntries: '++id, date, logged_at',
      mealEntries: '++id, date, meal_slot, logged_at',
      measurements: '++id, date',
      appOpenLog: '++id, date',
      labels: '++id',
      habits: '++id, is_active, is_queued',
      habitCompletions: '++id, habit_id, date',
      tasks: '++id, project_id, parent_task_id, is_completed, due_date, priority, show_in_today',
      projects: '++id',
      waterEntries: '++id, date, logged_at',
      exerciseEntries: '++id, date, exercise_type',
      moodEntries: '++id, date, logged_at',
      moodTags: '++id',
      sleepEntries: '++id, date',
      medicines: '++id, is_active',
      medicineLogs: '++id, medicine_id, date',
      pointsTransactions: '++id, source_type, date',
      rewards: '++id, is_available',
      rewardClaims: '++id, reward_id, claimed_at',
      achievements: '++id, trigger_type, is_unlocked',
      progressPhotos: '++id, date',
      healthInsights: '++id, correlation_type, is_confirmed, is_rejected',
      customQuotes: '++id',
      scheduleProfiles: '++id, &profile_name',
      dayConfigs: '&date',
      groceryLists: '++id, is_template',
      groceryItems: '++id, list_id, is_checked',
    })

    this.version(9).stores({
      userProfile: '++id',
      weightEntries: '++id, date, logged_at',
      mealEntries: '++id, date, meal_slot, logged_at',
      measurements: '++id, date',
      appOpenLog: '++id, date',
      labels: '++id',
      habits: '++id, is_active, is_queued',
      habitCompletions: '++id, habit_id, date',
      tasks: '++id, project_id, parent_task_id, is_completed, due_date, priority, show_in_today',
      projects: '++id',
      waterEntries: '++id, date, logged_at',
      exerciseEntries: '++id, date, exercise_type',
      moodEntries: '++id, date, logged_at',
      moodTags: '++id',
      sleepEntries: '++id, date',
      medicines: '++id, is_active',
      medicineLogs: '++id, medicine_id, date',
      pointsTransactions: '++id, source_type, date',
      rewards: '++id, is_available',
      rewardClaims: '++id, reward_id, claimed_at',
      achievements: '++id, trigger_type, is_unlocked',
      progressPhotos: '++id, date',
      healthInsights: '++id, correlation_type, is_confirmed, is_rejected',
      customQuotes: '++id',
      scheduleProfiles: '++id, &profile_name',
      dayConfigs: '&date',
      groceryLists: '++id, is_template',
      groceryItems: '++id, list_id, is_checked',
      books: '++id, status',
    })

    this.version(10).stores({
      userProfile: '++id',
      weightEntries: '++id, date, logged_at',
      mealEntries: '++id, date, meal_slot, logged_at',
      measurements: '++id, date',
      appOpenLog: '++id, date',
      labels: '++id',
      habits: '++id, is_active, is_queued',
      habitCompletions: '++id, habit_id, date',
      tasks: '++id, project_id, parent_task_id, is_completed, due_date, priority, show_in_today',
      projects: '++id',
      waterEntries: '++id, date, logged_at',
      exerciseEntries: '++id, date, exercise_type',
      moodEntries: '++id, date, logged_at',
      moodTags: '++id',
      sleepEntries: '++id, date',
      medicines: '++id, is_active',
      medicineLogs: '++id, medicine_id, date',
      pointsTransactions: '++id, source_type, date',
      rewards: '++id, is_available',
      rewardClaims: '++id, reward_id, claimed_at',
      achievements: '++id, trigger_type, is_unlocked',
      progressPhotos: '++id, date',
      healthInsights: '++id, correlation_type, is_confirmed, is_rejected',
      customQuotes: '++id',
      scheduleProfiles: '++id, &profile_name',
      dayConfigs: '&date',
      groceryLists: '++id, is_template',
      groceryItems: '++id, list_id, is_checked',
      books: '++id, status',
      companions: '++id, is_default',
    })

    this.version(11).stores({
      userProfile: '++id',
      weightEntries: '++id, date, logged_at',
      mealEntries: '++id, date, meal_slot, logged_at',
      measurements: '++id, date',
      appOpenLog: '++id, date',
      labels: '++id',
      habits: '++id, is_active, is_queued',
      habitCompletions: '++id, habit_id, date',
      tasks: '++id, project_id, parent_task_id, is_completed, due_date, priority, show_in_today',
      projects: '++id',
      waterEntries: '++id, date, logged_at',
      exerciseEntries: '++id, date, exercise_type',
      moodEntries: '++id, date, logged_at',
      moodTags: '++id',
      sleepEntries: '++id, date',
      medicines: '++id, is_active',
      medicineLogs: '++id, medicine_id, date',
      pointsTransactions: '++id, source_type, date',
      rewards: '++id, is_available',
      rewardClaims: '++id, reward_id, claimed_at',
      achievements: '++id, trigger_type, is_unlocked',
      progressPhotos: '++id, date',
      healthInsights: '++id, correlation_type, is_confirmed, is_rejected',
      customQuotes: '++id',
      scheduleProfiles: '++id, &profile_name',
      dayConfigs: '&date',
      groceryLists: '++id, is_template',
      groceryItems: '++id, list_id, is_checked',
      books: '++id, status',
      companions: '++id, is_default',
      motivationNotes: '++id, category',
    })

    this.version(12).stores({
      userProfile: '++id',
      weightEntries: '++id, date, logged_at',
      mealEntries: '++id, date, meal_slot, logged_at',
      measurements: '++id, date',
      appOpenLog: '++id, date',
      labels: '++id',
      habits: '++id, is_active, is_queued',
      habitCompletions: '++id, habit_id, date',
      tasks: '++id, project_id, parent_task_id, is_completed, due_date, priority, show_in_today',
      projects: '++id',
      waterEntries: '++id, date, logged_at',
      exerciseEntries: '++id, date, exercise_type',
      moodEntries: '++id, date, logged_at',
      moodTags: '++id',
      sleepEntries: '++id, date',
      medicines: '++id, is_active',
      medicineLogs: '++id, medicine_id, date',
      pointsTransactions: '++id, source_type, date',
      rewards: '++id, is_available',
      rewardClaims: '++id, reward_id, claimed_at',
      achievements: '++id, trigger_type, is_unlocked',
      progressPhotos: '++id, date',
      healthInsights: '++id, correlation_type, is_confirmed, is_rejected',
      customQuotes: '++id',
      scheduleProfiles: '++id, &profile_name',
      dayConfigs: '&date',
      groceryLists: '++id, is_template',
      groceryItems: '++id, list_id, is_checked',
      books: '++id, status',
      companions: '++id, is_default',
      motivationNotes: '++id, category',
      gameState: '++id',
      gameQuests: '++id, status, tier, end_date',
      gameCompanionAffinity: '++id, companion_id',
      gameCustomQuestions: '++id',
    })

    // Companions gain `is_active` (multiple can speak during a session) in place
    // of the profile's old single `active_companion_id`. Preserve whichever
    // companion was previously active (or the default one) as the sole active
    // companion so behavior doesn't change until the user picks more.
    this.version(13).stores({
      userProfile: '++id',
      weightEntries: '++id, date, logged_at',
      mealEntries: '++id, date, meal_slot, logged_at',
      measurements: '++id, date',
      appOpenLog: '++id, date',
      labels: '++id',
      habits: '++id, is_active, is_queued',
      habitCompletions: '++id, habit_id, date',
      tasks: '++id, project_id, parent_task_id, is_completed, due_date, priority, show_in_today',
      projects: '++id',
      waterEntries: '++id, date, logged_at',
      exerciseEntries: '++id, date, exercise_type',
      moodEntries: '++id, date, logged_at',
      moodTags: '++id',
      sleepEntries: '++id, date',
      medicines: '++id, is_active',
      medicineLogs: '++id, medicine_id, date',
      pointsTransactions: '++id, source_type, date',
      rewards: '++id, is_available',
      rewardClaims: '++id, reward_id, claimed_at',
      achievements: '++id, trigger_type, is_unlocked',
      progressPhotos: '++id, date',
      healthInsights: '++id, correlation_type, is_confirmed, is_rejected',
      customQuotes: '++id',
      scheduleProfiles: '++id, &profile_name',
      dayConfigs: '&date',
      groceryLists: '++id, is_template',
      groceryItems: '++id, list_id, is_checked',
      books: '++id, status',
      companions: '++id, is_default, is_active',
      motivationNotes: '++id, category',
      gameState: '++id',
      gameQuests: '++id, status, tier, end_date',
      gameCompanionAffinity: '++id, companion_id',
      gameCustomQuestions: '++id',
    }).upgrade(async tx => {
      const profile = await tx.table('userProfile').toCollection().first()
      const previousActiveId: number | null = profile?.active_companion_id ?? null
      await tx.table('companions').toCollection().modify(companion => {
        companion.is_active = previousActiveId != null
          ? companion.id === previousActiveId
          : companion.is_default === true
      })
    })

    // Adds fastingRecords (was written to via db.table() without ever being
    // declared — every breakFast() call was silently throwing) and
    // personalityGroups (shared companion message pools).
    this.version(14).stores({
      userProfile: '++id',
      weightEntries: '++id, date, logged_at',
      mealEntries: '++id, date, meal_slot, logged_at',
      measurements: '++id, date',
      appOpenLog: '++id, date',
      labels: '++id',
      habits: '++id, is_active, is_queued',
      habitCompletions: '++id, habit_id, date',
      tasks: '++id, project_id, parent_task_id, is_completed, due_date, priority, show_in_today',
      projects: '++id',
      waterEntries: '++id, date, logged_at',
      exerciseEntries: '++id, date, exercise_type',
      moodEntries: '++id, date, logged_at',
      moodTags: '++id',
      sleepEntries: '++id, date',
      medicines: '++id, is_active',
      medicineLogs: '++id, medicine_id, date',
      pointsTransactions: '++id, source_type, date',
      rewards: '++id, is_available',
      rewardClaims: '++id, reward_id, claimed_at',
      achievements: '++id, trigger_type, is_unlocked',
      progressPhotos: '++id, date',
      healthInsights: '++id, correlation_type, is_confirmed, is_rejected',
      customQuotes: '++id',
      scheduleProfiles: '++id, &profile_name',
      dayConfigs: '&date',
      groceryLists: '++id, is_template',
      groceryItems: '++id, list_id, is_checked',
      books: '++id, status',
      companions: '++id, is_default, is_active, personality_group_id',
      motivationNotes: '++id, category',
      gameState: '++id',
      gameQuests: '++id, status, tier, end_date',
      gameCompanionAffinity: '++id, companion_id',
      gameCustomQuestions: '++id',
      fastingRecords: '++id, date',
      personalityGroups: '++id',
    }).upgrade(async tx => {
      await tx.table('companions').toCollection().modify(companion => {
        if (companion.personality_group_id === undefined) companion.personality_group_id = null
      })
    })

    // Adds icon, category, type, stock, cooldown_days, url, image, is_preset,
    // pinned, is_savings_goal to rewards; adds reward_name and note to rewardClaims.
    this.version(15).stores({
      userProfile: '++id',
      weightEntries: '++id, date, logged_at',
      mealEntries: '++id, date, meal_slot, logged_at',
      measurements: '++id, date',
      appOpenLog: '++id, date',
      labels: '++id',
      habits: '++id, is_active, is_queued',
      habitCompletions: '++id, habit_id, date',
      tasks: '++id, project_id, parent_task_id, is_completed, due_date, priority, show_in_today',
      projects: '++id',
      waterEntries: '++id, date, logged_at',
      exerciseEntries: '++id, date, exercise_type',
      moodEntries: '++id, date, logged_at',
      moodTags: '++id',
      sleepEntries: '++id, date',
      medicines: '++id, is_active',
      medicineLogs: '++id, medicine_id, date',
      pointsTransactions: '++id, source_type, date',
      rewards: '++id, is_available',
      rewardClaims: '++id, reward_id, claimed_at',
      achievements: '++id, trigger_type, is_unlocked',
      progressPhotos: '++id, date',
      healthInsights: '++id, correlation_type, is_confirmed, is_rejected',
      customQuotes: '++id',
      scheduleProfiles: '++id, &profile_name',
      dayConfigs: '&date',
      groceryLists: '++id, is_template',
      groceryItems: '++id, list_id, is_checked',
      books: '++id, status',
      companions: '++id, is_default, is_active, personality_group_id',
      motivationNotes: '++id, category',
      gameState: '++id',
      gameQuests: '++id, status, tier, end_date',
      gameCompanionAffinity: '++id, companion_id',
      gameCustomQuestions: '++id',
      fastingRecords: '++id, date',
      personalityGroups: '++id',
    }).upgrade(async tx => {
      await tx.table('rewards').toCollection().modify((reward: Record<string, unknown>) => {
        if (reward.icon === undefined) reward.icon = null
        if (reward.category === undefined) reward.category = null
        if (reward.type === undefined) reward.type = 'recurring'
        if (reward.stock === undefined) reward.stock = null
        if (reward.cooldown_days === undefined) reward.cooldown_days = null
        if (reward.url === undefined) reward.url = null
        if (reward.image === undefined) reward.image = null
        if (reward.is_preset === undefined) reward.is_preset = false
        if (reward.pinned === undefined) reward.pinned = false
        if (reward.is_savings_goal === undefined) reward.is_savings_goal = false
      })
      const allRewards: Array<{ id: number; name: string }> = await tx.table('rewards').toArray()
      const nameMap = new Map(allRewards.map(r => [r.id, r.name]))
      await tx.table('rewardClaims').toCollection().modify((claim: Record<string, unknown>) => {
        if (claim.reward_name === undefined) {
          claim.reward_name = nameMap.get(claim.reward_id as number) ?? 'Unknown reward'
        }
        if (claim.note === undefined) claim.note = null
      })
    })

    // "My Quotes" was replaced by the companion: saved quotes move into the
    // default companion's General lines, then the table is removed. Dexie runs
    // this upgrade before deleting the table, so it can still read it.
    this.version(16).stores({
      customQuotes: null,
    }).upgrade(async tx => {
      const quotes = await tx.table('customQuotes').toArray()
      if (quotes.length === 0) return
      const companions = await tx.table('companions').toArray()
      const merged = mergeQuotesIntoCompanions(companions, quotes)
      for (let i = 0; i < merged.length; i++) {
        if (merged[i] !== companions[i]) await tx.table('companions').put(merged[i])
      }
    })

    // Non-scale wins from the Daily Check (and later the wins jar).
    this.version(17).stores({
      wins: '++id, date',
    })

    // Meal prep: a recipe library and a week planner. New tables only;
    // mealEntries gains optional nutrition fields that need no index.
    this.version(18).stores({
      recipes: '++id, name',
      mealPlanItems: '++id, date, recipe_id',
    })

    // Abstinence counters and their slips / resisted cravings. New tables only.
    this.version(19).stores({
      abstinenceCounters: '++id, created_at',
      abstinenceEvents: '++id, counter_id, at',
    })

    // The Social page: people and the times you saw or talked to them. New tables only.
    this.version(20).stores({
      people: '++id, name, created_at',
      socialContacts: '++id, person_id, date',
    })

    // Mini-goals. The profile's single goal weight becomes a Weight track,
    // so it isn't lost (the profile field stays for the weight page).
    this.version(21).stores({
      goalTracks: '++id, created_at',
      goalMilestones: '++id, track_id',
    }).upgrade(async tx => {
      const profile = await tx.table('userProfile').toCollection().first()
      const goal = profile?.goal_weight_milestone_kg
      if (!goal || goal === profile.starting_weight_kg) return
      const now = new Date().toISOString()
      const trackId = await tx.table('goalTracks').add({ name: 'Weight', emoji: '⚖️', archived: false, created_at: now })
      await tx.table('goalMilestones').add({
        track_id: trackId, text: `Reach ${goal} kg`, order: 0, done_at: null, aim_for: null, treat: null, points_given: false, created_at: now,
      })
    })

    // Weight goal steps tick themselves from the trend (step 9b): steps
    // written like "−2 kg from where I started" or "Reach 83 kg" get their
    // automatic check. No index changes.
    this.version(22).stores({}).upgrade(async tx => {
      await tx.table('goalMilestones').toCollection().modify((m: GoalMilestone) => {
        if (m.auto === undefined) m.auto = autoFromText(m.text)
      })
    })

    // Monthly non-scale check-ins (step 9c). New table only.
    this.version(23).stores({
      nonScaleChecks: '++id, date',
    })

    // The craving flow (step 9d). New table only.
    this.version(24).stores({
      cravingEvents: '++id, date',
    })

    // Letters to your future self (step 10c). New table only.
    this.version(25).stores({
      futureLetters: '++id, created_at',
    })

    // Folders for long lists, starting with companions. New table only:
    // items without a folder_id simply have no folder.
    this.version(26).stores({
      folders: '++id, area',
    })

    // Each companion's own memories of you (step 11d). New table only.
    this.version(27).stores({
      companionMemories: '++id, companion_id',
    })

    // The gift safe: gifts companions gave you (step 11h). New table only.
    this.version(28).stores({
      companionGifts: '++id, companion_id, received_at',
    })

    // Relationships between companions and their shared history (ROADMAP S2).
    // New tables only.
    this.version(29).stores({
      companionRelations: '++id, &[a+b], a, b',
      socialEvents: '++id, [a+b], a, b, date',
    })

    // The calendar. New table only.
    this.version(30).stores({
      calendarEvents: '++id, date',
    })

    // Story quests (QUEST-SYSTEM): your progress per save slot, and story
    // flags ("first monster beaten"). New tables, nothing to carry over.
    this.version(31).stores({
      storyQuests: '++id, save_slot, quest_id, status',
      storyFlags: '++id, save_slot, key',
    })

    // Cleaning at home (lib/health/cleaning). New tables, nothing to carry over.
    this.version(32).stores({
      cleaningRooms: '++id',
      cleaningTasks: '++id, room_id',
    })

    // Save slots (lib/data/saveSlots). New tables: what you have stays the first save,
    // the main one, right where it is.
    this.version(33).stores({
      saveSlots: '++id, &slot',
      saveBonds: '++id, slot, [slot+companion_id]',
    })

    // Notes on scenes, to fix later. A new table, nothing to carry over.
    this.version(34).stores({
      sceneNotes: '++id, scene_id',
    })

    // Reputation per town, per save (lib/story/reputation). A new table, nothing to carry over.
    this.version(35).stores({
      reputation: '++id, save_slot, [save_slot+town]',
    })

    // Everyone belongs to a realm now; "traveller" waits for later (lib/story/realms).
    this.version(36).stores({}).upgrade(async tx => {
      const companions = await tx.table('companions').toArray() as { id: number; name: string }[]
      const nameOf = new Map(companions.map(c => [c.id, c.name]))
      for (const name of ['gameCompanionAffinity', 'saveBonds']) {
        await tx.table(name).toCollection().modify((b: { companion_id: number; home_region: string | null }) => {
          b.home_region = settledRegion(nameOf.get(b.companion_id) ?? '', b.home_region)
        })
      }
    })

    // Met is a checkmark (lib/companion/met, WORLD-CHECK 38): everyone you're close
    // enough with now has met you. Old backups get the same in backup.ts (ROW_FIXUPS).
    this.version(37).stores({}).upgrade(async tx => {
      const now = new Date().toISOString()
      for (const name of ['gameCompanionAffinity', 'saveBonds']) {
        await tx.table(name).toCollection().modify((b: GameCompanionAffinity) => {
          const at = withMet(b, now).met_at
          if (at) b.met_at = at
        })
      }
    })

    // Things you try (lib/health/tryThings). New tables, nothing to carry over.
    this.version(38).stores({
      tryItems: '++id, category, status',
      tryTrials: '++id, item_id',
      tryCheckins: '++id, trial_id, date',
    })

    // Names saved with a typo, spelled right (lib/companion/nameFixes).
    this.version(39).stores({}).upgrade(async tx => {
      await tx.table('companions').toCollection().modify((c: { name: string }) => { c.name = fixedName(c.name) })
    })

    // Things you try, step 2: receipts and return deadlines. Old rows get none.
    this.version(40).stores({}).upgrade(async tx => {
      await tx.table('tryItems').toCollection().modify((i: Record<string, unknown>) => {
        i.receipt ??= null
        i.return_days ??= null
        i.returned_on ??= null
      })
    })

    // Undoing a story step (lib/data/undoSteps): the last few steps of each save. New table, nothing to carry over.
    this.version(41).stores({
      undoSteps: '++id, save_slot',
    })

    // Notes (lib/notes): pages inside pages and their pictures. New tables, nothing to carry over.
    this.version(42).stores({
      notes: '++id, parent_id',
      noteImages: '++id, note_id',
    })

    // Flashcards (lib/cards): decks, cards (with their faces' FSRS memory), every answer, and the daily stack's settings. New tables, nothing to carry over.
    this.version(43).stores({
      cardDecks: '++id',
      cards: '++id, deck_id, note_id',
      cardReviews: '++id, day, card_id',
      cardSettings: 'id',
    })

    // Deck folders and labels (PLAN, 2026-11-21): every deck gets a folder (0, the top) and labels;
    // decks named "SQL › Joins" (Anki's subdecks) move into folder SQL as deck Joins.
    this.version(44).stores({
      deckFolders: '++id, parent_id',
      cardDecks: '++id, folder_id',
    }).upgrade(async tx => {
      await tx.table('cardDecks').toCollection().modify((d: CardDeck) => {
        d.folder_id ??= TOP_FOLDER
        d.labels ??= []
      })
      await foldDeckNames(tx.table('deckFolders'), tx.table('cardDecks'))
    })

    // Other calendars from .ics files and links (lib/health/icsCalendars, the user 2026-11-27).
    // New tables only, nothing to carry over.
    this.version(45).stores({
      icsCalendars: '++id',
      icsEvents: '++id, calendar_id',
    })

    // Series and movies (features/shows, the user 2026-11-28). A new table only.
    this.version(46).stores({
      shows: '++id, status',
    })

    // The checkmark ticks itself the first time closeness reaches MET_AT, however it got there.
    for (const table of [this.gameCompanionAffinity, this.saveBonds] as Table<GameCompanionAffinity>[]) {
      table.hook('creating', (_key, row) => {
        const at = meetingAt(row, row.affinity, new Date().toISOString())
        if (at) row.met_at = at
      })
      table.hook('updating', (mods, _key, row) => {
        if ('met_at' in mods) return undefined
        const at = meetingAt(row, (mods as Partial<GameCompanionAffinity>).affinity, new Date().toISOString())
        return at ? { met_at: at } : undefined
      })
    }

    this.on('populate', () => {
      this.labels.bulkAdd(
        DEFAULT_LABELS.map(l => ({ ...l, created_at: new Date().toISOString() }))
      )
    })
  }
}

// The web demo keeps its made-up data in a database of its own (lib/core/demo).
export const db = new ItGetsBetterDB(IS_DEMO ? 'ItGetsBetter-demo' : undefined)

export async function ensureDefaults() {
  const labelCount = await db.labels.count()
  if (labelCount === 0) {
    await db.labels.bulkAdd(
      DEFAULT_LABELS.map(l => ({ ...l, created_at: new Date().toISOString() }))
    )
  }

  const profileCount = await db.table('scheduleProfiles').count()
  if (profileCount === 0) {
    await db.table('scheduleProfiles').bulkAdd([
      { profile_name: 'school_day', wake_time: '07:00', phone_free_until: '08:00', expected_first_meal: '12:00', expected_dinner: '18:00', phone_away_at: '21:00', target_sleep_time: '22:00' },
      { profile_name: 'free_day', wake_time: '08:00', phone_free_until: '09:00', expected_first_meal: '12:00', expected_dinner: '19:00', phone_away_at: '21:00', target_sleep_time: '22:00' },
    ])
  }
}
