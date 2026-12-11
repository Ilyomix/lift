export type ISODate = string // YYYY-MM-DD, local calendar day

/**
 * Session sheets. The program follows Spartan Workout's gym mass-gain programs, chosen by the
 * number of training days: PUSH · PULL · LEGS at three days, the *_4 sessions at four, the *_5
 * sessions at five. FULL is the full-body session, done on top of the rotation. UPPER and LOWER
 * belong to the earlier program: they stay valid for the sessions already logged.
 */
export type WorkoutType =
  | 'PUSH' | 'PULL' | 'LEGS'
  | 'CHEST_4' | 'BACK_4' | 'LEGS_4' | 'ARMS_4'
  | 'CHEST_5' | 'BACK_5' | 'SHOULDERS_5' | 'LEGS_5' | 'MIXED_5'
  | 'FULL'
  | 'UPPER' | 'LOWER'
export const WORKOUT_TYPES: WorkoutType[] = [
  'PUSH', 'PULL', 'LEGS',
  'CHEST_4', 'BACK_4', 'LEGS_4', 'ARMS_4',
  'CHEST_5', 'BACK_5', 'SHOULDERS_5', 'LEGS_5', 'MIXED_5',
  'FULL',
  'UPPER', 'LOWER',
]
export type ReplacementScope = 'session' | 'program'
export interface SessionReplacement { index: number; fromId: string; exerciseId: string }

/** An exercise left for the next workout (its machine was taken): it joins the end of that workout. */
export interface PostponedExercise {
  /** The exercise as planned that day, without its sets. */
  exercise: TemplateExercise
  /** Sheet the exercise belongs to: its load follows that sheet. */
  fromType: WorkoutType
  fromDate: ISODate
  /** Workout it was left in: restoring it there, or discarding that workout, cancels the move. */
  fromWorkoutId: string
}

export type Unit = 'kg' | 'kg/main' | 'PDC'
export type SetFlag = 'failure' | 'bad-technique' | 'pain'
export type Role = 'compound' | 'isolation'

export interface Target {
  weight: number | null
  sets: number
  minReps: number
  maxReps: number
  restSeconds: number
  /** Research-based effort target for weeks 3–4 of a block, e.g. "1–2". */
  rir?: string
}

export interface TemplateExercise {
  exerciseId: string
  name: string
  muscle: string
  unit: Unit
  target: Target
  nextTarget?: string
  technique?: string
  bodyweight?: boolean
  calibration?: boolean
  role?: Role
  /** When true, the next exercise is performed back-to-back and rest starts after it. */
  supersetWithNext?: boolean
  /** Program note, e.g. the accepted alternative. */
  note?: string
  /** Volume rules of the program: priority muscles gain a set from block 2, calves from block 3. */
  volumeTag?: 'priority' | 'calves'
  /** Priority zone chosen in the visual goal: +1 set from block 2 like a priority muscle, on top of the calves rule. */
  focus?: boolean
  /** Loads at gyms other than the first one, for machine and cable work (a machine differs from one gym to another). */
  gymLoads?: Record<string, number | null>
  /** Automatic set change (e.g. −1 after two sessions in a row with fewer reps), valid until the end of the period of `since`. */
  autoAdjust?: { sets: number; since: ISODate; reason: string }
}

export interface Template {
  type: WorkoutType
  label: string
  configured: boolean
  exercises: TemplateExercise[]
}

export interface WorkoutSet {
  weight: number | null
  reps: number | null
  cleanReps: number | null
  flags: SetFlag[]
  note: string
  completed: boolean
  rir?: number | null
}

export type ComparisonStatus =
  | 'new-baseline'
  | 'progress'
  | 'stable'
  | 'down'
  | 'load-change'
  | 'different-sets'
  | 'different-context'
  | 'skipped'
  | 'deload'

export interface Comparison {
  /** Context used by the comparison engine; translated at read time. */
  contextReason?: import('./trainingMessages').ContextReason
  /** Number of prescribed sets actually compared, excluding optional bonus work. */
  comparedSets?: number
  status: ComparisonStatus
  headline: string
  detail: string
  totalReps: number
  totalCleanReps: number
  volume: number
  deltaCleanReps: number | null
  previousTotalCleanReps: number | null
  previousSetReps: number[] | null
  previousWeights: (number | null)[] | null
  chargeValidated: boolean
  suggestion: string | null
  isRecord: boolean
  /**
   * On a drop: true when it is beyond the normal variation between two sessions, so that it
   * counts for the fatigue signal (training.ts, dropMargin). Absent on comparisons made before
   * the margin existed.
   */
  marked?: boolean
}

export interface Prescription {
  sets: number
  /** Sets the plan asks at five days, when the session has more (fewer training days): the load progression is judged on these. */
  planSets?: number
  minReps: number
  maxReps: number
  rir: string
  restSeconds: number
  weight: number | null
  loadFactor: number
  notes: string[]
}

export interface WorkoutExercise extends TemplateExercise {
  sets: WorkoutSet[]
  notes: string
  skipped: boolean
  skipReason?: string
  validated: boolean
  comparison: Comparison | null
  comparisonContext?: string
  replacement?: { fromId: string; fromName: string }
  prescription?: Prescription
  /** In-session load change on the following sets, with what is needed to undo it. */
  hint?: { text: string; from: number; to: number; sets: number[]; sourceSet?: number }
  /** First time at this gym on a gym-bound exercise: load of another gym offered as a starting point. */
  gymTrial?: { fromGym: string; weight: number | null }
  /** Moved here from an earlier workout whose machine was taken: its load follows that workout's sheet. */
  postponedFrom?: { type: WorkoutType; date: ISODate }
}

/** A change of the plan made after a session: load up or down, starting load, or one set less. */
export interface AutoChange {
  id: string
  type: WorkoutType
  exerciseId: string
  name: string
  gymId: string
  date: ISODate
  kind: 'up' | 'down' | 'baseline' | 'sets'
  from: number | null
  to: number | null
  text: string
  /** Language `text` was written in: shown as it is in that language, rebuilt from the figures in the other. */
  lang?: 'fr' | 'en'
  /** Other sessions that have the exercise in the same rep range, at the same load: their sheets take the new load too. */
  also?: WorkoutType[]
}

export interface Workout {
  id: string
  sessionNumber: number
  type: WorkoutType
  date: ISODate
  startedAt: string
  completedAt: string | null
  notes: string
  exercises: WorkoutExercise[]
  periodId?: string
  week?: number
  deload?: boolean
  /** Gym where the session took place (absent = the first gym). */
  gymId?: string
  /**
   * Changes of the plan this session led to: kept with it, so that they can be undone or applied after the app was closed.
   * An empty list when it changed nothing; absent on sessions logged before they were kept.
   */
  changes?: AutoChange[]
  /** The return after a break as it stood when the session was finished: restored if the session is reopened or deleted. */
  reentry?: ReentryInfo | null
}

export interface RestTimer {
  endAt: number
  total: number
  label: string
  next?: string
}

export interface ReentryInfo {
  sessionsLeft: number
  days: number
  setsFactor: number
  loadFactor: number
  rir: string
  label: string
  advice: string
}

export interface ActiveWorkout {
  id: string
  type: WorkoutType
  date: ISODate
  startedAt: string
  notes: string
  timerEndAt: string | null
  timer: RestTimer | null
  exercises: WorkoutExercise[]
  /** Current exercise occurrence, retained when rest is stopped or the app is reopened. */
  activeExerciseIndex?: number
  periodId?: string
  week?: number
  deload?: boolean
  reentry?: ReentryInfo | null
  gymId?: string
  /** A finished session reopened to be corrected: it keeps the time it ended at. */
  reopened?: { completedAt: string | null }
}

export interface BodyEntry {
  id: string
  date: ISODate
  weight: number | null
  waist: number | null
  arm: number | null
  chest: number | null
  shoulders: number | null
}

export interface NutritionEntry {
  date: ISODate
  calories: number
  protein: number
  creatine: number
}

export type PauseReason = 'vacances' | 'maladie' | 'blessure' | 'fatigue' | 'autre'

export interface PauseRecord {
  startedAt: string
  endedAt: string
  reason?: PauseReason
  note?: string
}

export interface ProgramPause {
  active: boolean
  startedAt: string | null
  reason?: PauseReason
  plannedEnd?: ISODate | null
  note?: string
  history: PauseRecord[]
}

export interface PlanUpdateRecord {
  updateId: string
  basedOnSession: number | null
  summary: string
  appliedAt: string
  changeCount: number
  /** 'coach': a plan update pasted back from an AI assistant. */
  source?: 'coach' | 'program' | 'progression'
}

export interface NutritionTargets {
  calories: number
  proteinMin: number
  proteinMax: number
  creatine: number
  /** Day the calorie target last changed: the weight gets two weeks to answer before the next change. */
  caloriesChangedAt?: ISODate
  /**
   * The sized step of the cut (the plan's deficit taken at once), when it was taken: there is one a
   * cut, and part of it goes back if the pace then shows it overshot.
   */
  sizedStep?: { at: ISODate; from: number; to: number }
  /** Protein follows the 7-day average weight (≈ 2 g/kg) instead of the fixed range. */
  adaptive?: boolean
}

/** Home equipment; body weight is always available. */
export type Equipment = 'dumbbells' | 'bench' | 'pullupBar' | 'bands'

export interface TrainingSetup {
  place: 'gym' | 'home'
  equipment: Equipment[]
}

export interface Prefs {
  theme: 'auto' | 'light' | 'dark'
  /** Interface language; auto follows the phone. */
  lang?: 'auto' | 'fr' | 'en'
  accent: 'blue' | 'orange'
  /** Loads follow the performance automatically after each session (undo available). */
  autoLoad: boolean
  /** With fewer than five training days, sessions take more sets to keep the plan's weekly volume (on unless set to false). */
  keepWeeklyVolume?: boolean
  /** End-of-rest notifications sent by the push server, delivered with the phone locked. */
  push: boolean
  sound: boolean
  /** Native lock-screen workout tracking (enabled unless explicitly disabled). */
  liveActivity?: boolean
  notifications: boolean
  wakeLock: boolean
  trainingTime: string
  weighInTime: string
}

export interface Goals {
  targetWeightMin: number
  targetWeightMax: number
  targetWaist: number | null
  sessionsPerWeek: number
}

export interface Gym {
  id: string
  name: string
}

export type Look = 'athletique' | 'sec' | 'taille' | 'tres-sec'
export type Zone = 'epaules' | 'pectoraux' | 'dos' | 'bras' | 'abdos' | 'jambes' | 'mollets'

/** The physique aimed at: the look (a body-fat range), the zones to emphasise, a reference picture. */
export interface VisualGoal {
  look: Look
  zones: Zone[]
  /** Measured body fat (impedance scale, DEXA…), preferred over the waist estimate. */
  bodyFat: number | null
  /** Id of the reference picture in the photo store. */
  photoId?: string
  /** Cut length (weeks) the look asks for, fixed when the goal is applied: the plan follows it. */
  cutWeeks?: number
}

export interface AppState {
  version: number
  programId: string
  programRevision: number
  totalSessions: number
  completedSessions: number
  nextWorkoutType: WorkoutType
  workouts: Workout[]
  templates: Record<WorkoutType, Template>
  /** One-off choices for the next session of each type, anchored to its original slot. */
  sessionReplacements?: Partial<Record<WorkoutType, SessionReplacement[]>>
  /** Exercises moved to the next workout, whatever its type. */
  postponed?: PostponedExercise[]
  activeWorkout: ActiveWorkout | null
  lastCompletedWorkoutId: string | null
  appliedPlanUpdates: PlanUpdateRecord[]
  programPause: ProgramPause
  reentry: ReentryInfo | null
  nutritionTargets: NutritionTargets
  nutritionEntries: Record<ISODate, NutritionEntry>
  bodyEntries: BodyEntry[]
  settings: {
    /** Goal date of the plan. Kept in maintenance mode, and offered again when leaving it. */
    goalDate: ISODate
    /** Maintenance mode: training with no goal date — blocks and deloads with no cut and no end, calories at maintenance. */
    maintenance?: boolean
    /** Monday of the program's first week; the report's data starts on 28 Sept 2026. */
    programStart?: ISODate
    /** Sessions logged before the program (the report's data), shown as a foundation phase. */
    foundationStart?: ISODate | null
    /** Where the sessions happen: a gym (machines) or at home with the equipment listed. */
    setup?: TrainingSetup
  }
  /** Deload brought forward after a general drop of performance. */
  manualDeload: { start: ISODate; end: ISODate } | null
  gyms: Gym[]
  /** Gym of the next session (the last one used). */
  gymId: string
  progressRevision: number
  profile: { heightCm: number; age: number; sex?: 'm' | 'f' }
  visualGoal: VisualGoal | null
  goals: Goals
  prefs: Prefs
  /** weekday (0 = Sunday) → planned session type */
  schedule: Record<number, WorkoutType | null>
  /** One ISO Monday's choices only. Target counts sessions, including multiple workouts on one day; days use 0 = Sunday. */
  weekSchedules?: Record<ISODate, { days: number[]; target: number }>
  exerciseVideos: Record<string, string>
  archive?: {
    templatesBeforeResearch?: Record<string, Template>
    /** Sheets of the research program, kept when the program moved to Spartan Workout's. */
    templatesBeforeSpartan?: Record<string, Template>
    /** Sessions of the other training place, restored when switching back (gym ↔ home). */
    templatesBySetup?: Partial<Record<'gym' | 'home', Record<WorkoutType, Template>>>
  }
  meta: { createdAt: string; lastBackupAt: string | null; importedAt: string | null }
}

export interface Photo {
  id: string
  date: ISODate
  dataUrl: string
  name: string
}

export interface Backup {
  backupVersion: number
  exportedAt: string
  app?: string
  state: AppState
  photos: Photo[]
}
