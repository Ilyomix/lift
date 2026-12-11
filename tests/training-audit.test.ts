import { afterEach, test } from 'node:test'
import assert from 'node:assert/strict'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { defaultState } from '../src/lib/backup'
import { addDays } from '../src/lib/date'
import { cutDaysNeeded, cutLossPct, KCAL_PER_KG, CUT_MAX_DEFICIT } from '../src/lib/energy'
import { effortSummary, effortTarget, recordedRir } from '../src/lib/effort'
import { setLang } from '../src/lib/i18n'
import { useStore } from '../src/lib/store'
import { SessionSummary } from '../src/screens/Session'
import { configurePlan, DEFAULT_GOAL, buildPeriods } from '../src/lib/program'
import { calorieAdvice, plannedWeightPath, weightStatus } from '../src/lib/stats'
import { compareExercise, finalizeWorkout, intraSessionAdjust, loadDecision, previousPerformance, progressionFor } from '../src/lib/training'
import { upgradeTrainingDiagnostics } from '../src/lib/trainingMigration'
import { localizeComparison } from '../src/lib/trainingMessages'
import { visualPlan } from '../src/lib/visual'
import { EffortGuidance, EffortReport } from '../src/components/EffortGuidance'
import type { AppState, Workout, WorkoutExercise, WorkoutSet } from '../src/lib/types'

setLang('fr')
afterEach(() => { setLang('fr'); configurePlan(DEFAULT_GOAL) })
const set = (weight = 40, reps = 10, rir: number | null = 2): WorkoutSet => ({ weight, reps, cleanReps: reps, rir, flags: [], completed: true, note: '' })
function exercise(id = 'pec-deck', reps = [10, 10, 10], weight = 40, rir: number | null = 2): WorkoutExercise {
  return { exerciseId: id, name: id, muscle: '', unit: 'kg', target: { weight, sets: 3, minReps: 8, maxReps: 12, restSeconds: 120, rir: '1–2' }, prescription: { weight, sets: 3, minReps: 8, maxReps: 12, restSeconds: 120, rir: '2', loadFactor: 1, notes: [] }, sets: reps.map((r) => set(weight, r, rir)), notes: '', skipped: false, validated: true, comparison: null }
}
function workout(n: number, exercises: WorkoutExercise[]): Workout {
  return { id: `synthetic-${n}`, date: addDays('2026-10-05', (n - 1) * 3), sessionNumber: n, type: 'SHOULDERS_5', startedAt: '', completedAt: '', exercises, notes: '', periodId: 'b1', deload: false }
}
function measured(entries: [string, number][]): AppState {
  return { ...defaultState(), profile: { heightCm: 180, age: 35, sex: 'm' }, bodyEntries: entries.map(([date, weight], i) => ({ id: `synthetic-weight-${i}`, date, weight, waist: null, arm: null, chest: null, shoulders: null })) }
}

test('dated RIR wins; failure flags override contradictory input; missing RIR stays unknown', () => {
  const ex = exercise()
  ex.prescription!.rir = '3'
  assert.equal(effortTarget(ex), '3')
  assert.equal(recordedRir({ ...set(), rir: 4, flags: ['failure'] }), 0)
  assert.equal(recordedRir(set(40, 10, null)), null)
  for (const invalid of [-1, 12, NaN, Infinity]) assert.equal(recordedRir(set(40, 10, invalid)), null)
  ex.sets = [set(40, 10, 0), set(40, 10, null), set(40, 10, 3), set(40, 8, 1)]
  assert.deepEqual(effortSummary([ex]), { completed: 4, logged: 3, failures: 1, belowTarget: 2, extra: 1 })
})

test('optional bonus sets count in volume but cannot validate a heavier load', () => {
  const ex = exercise('chest-press', [10, 10, 10])
  ex.sets.push(set(60, 12), set(60, 12))
  assert.equal(loadDecision(ex), null)
  const done = finalizeWorkout([], workout(1, [ex])).workout.exercises[0]
  assert.equal(done.comparison!.volume, 2640)
  assert.equal(done.sets.length, 5)
  const prev = exercise('chest-press')
  assert.equal(compareExercise(ex, prev, [], false).deltaCleanReps, 0)
})

test('pain on an extra set blocks progression and failure cannot masquerade as easy work', () => {
  const ex = exercise('chest-press', [12, 12, 12])
  ex.sets.push({ ...set(40, 12), flags: ['pain'] })
  assert.equal(progressionFor(ex), null)
  const hard = exercise('chest-press', [12, 0, 0])
  hard.sets[0] = { ...set(40, 12, 4), flags: ['failure'] }
  hard.sets[1].completed = false
  hard.sets[2].completed = false
  assert.equal(intraSessionAdjust(hard, 0), null)
})

test('range preference never resurrects an old machine through a documented context boundary', () => {
  const old = exercise('pec-deck', [10, 10, 10], 60)
  const changed = exercise('pec-deck', [10, 11], 25)
  changed.comparisonContext = 'Machine B'
  changed.target = { ...changed.target, maxReps: 15 }
  changed.prescription = { ...changed.prescription!, maxReps: 15 }
  const ws = [workout(1, [old]), workout(2, [changed])]
  const current = exercise('pec-deck', [10, 10, 10], 25)
  assert.equal(previousPerformance(ws, 'pec-deck', undefined, undefined, current.target)?.workout.id, ws[1].id)
  const result = finalizeWorkout(ws, workout(3, [current]))
  assert.equal(result.workout.exercises[0].comparison!.contextReason, 'conditions-changed')
  assert.equal(result.workout.exercises[0].comparison!.marked, false)
  assert.equal(result.generalDrop, false)
  assert.equal(result.changes.length, 0)
})

test('identical named machine context can be compared; changed rest or range cannot trigger fatigue', () => {
  const before = exercise(); before.comparisonContext = 'Machine B'
  const now = exercise('pec-deck', [11, 10, 10]); now.comparisonContext = 'Machine B'
  assert.equal(compareExercise(now, before, [], false).status, 'progress')
  now.prescription!.restSeconds = 60
  assert.equal(compareExercise(now, before, [], false).contextReason, 'rest-changed')
  now.prescription!.restSeconds = 120; now.prescription!.maxReps = 15
  assert.equal(compareExercise(now, before, [], false).contextReason, 'rep-range-changed')
})

test('sheet order and other rows cannot invent different execution conditions for Dips', () => {
  const a = workout(1, [exercise('chest-press', [10, 10]), exercise('triceps-rope', [10, 10]), exercise('dips', [8, 8])])
  a.type = 'CHEST_5'
  const b = structuredClone(a)
  b.id = 'reordered'; b.date = addDays(a.date, 7); b.sessionNumber++
  for (const order of [[1, 0, 2], [2, 0, 1]]) {
    b.exercises = order.map(i => structuredClone(a.exercises[i]))
    const c = finalizeWorkout([a], b).workout.exercises.find(ex => ex.exerciseId === 'dips')!.comparison!
    assert.equal(c.status, 'stable')
    assert.equal(c.contextReason, undefined)
    assert.equal(c.deltaCleanReps, 0)
  }
  b.exercises.push(exercise('triceps-overhead-rope'))
  const result = finalizeWorkout([a], b)
  assert.equal(result.workout.exercises[0].comparison!.status, 'stable', 'other rows do not establish when work happened')
  assert.equal(result.changes.some(change => change.kind === 'sets'), false)

  const state = defaultState()
  state.progressRevision = 3
  b.exercises[0].comparison = { ...result.workout.exercises[0].comparison!, status: 'different-context', headline: 'CONDITIONS DIFFÉRENTES', contextReason: 'preceding-work-changed', detail: 'Le travail précédent sur ces muscles a changé : ne pas conclure à une baisse de niveau.' }
  state.workouts = [a, b]
  const original = structuredClone(state)
  const migrated = upgradeTrainingDiagnostics(state)
  assert.equal(migrated.workouts[1].exercises[0].comparison!.status, 'stable', 'build 30 history is regraded too')
  assert.equal(migrated.workouts[1].exercises[0].comparison!.contextReason, undefined)
  assert.deepEqual(migrated.workouts.map(w => w.exercises.map(({ comparison: _, ...ex }) => ex)), original.workouts.map(w => w.exercises.map(({ comparison: _, ...ex }) => ex)))
  assert.deepEqual(migrated.templates, original.templates)
  assert.deepEqual(state, original, 'migration never mutates its input')
  assert.equal(upgradeTrainingDiagnostics(migrated), migrated)
})

test('the first different workout type establishes its own baseline even with identical rows', () => {
  const a = workout(1, [exercise('triceps-rope')])
  const b = { ...workout(2, [exercise('triceps-rope', [7, 7, 7])]), type: 'CHEST_5' as const }
  const comparison = finalizeWorkout([a], b).workout.exercises[0].comparison!
  assert.equal(comparison.contextReason, 'workout-type-changed')
  assert.equal(comparison.status, 'new-baseline')
  assert.equal(comparison.marked, false)
})

test('programmed two-set reminders follow their own split without hiding changed conditions', async () => {
  const templates = defaultState().templates
  // The program has no two-set slot any more: the chest sheet's rope pushdown becomes the reminder of the shoulder sheet's.
  templates.CHEST_5.exercises.find((ex) => ex.exerciseId === 'triceps-rope')!.target.sets = 2
  const planned = (n: number, type: Workout['type']): Workout => ({
    ...workout(n, templates[type].exercises.map((template) => ({
      ...template,
      target: { ...template.target, weight: 20 },
      prescription: { ...template.target, weight: 20, rir: template.target.rir ?? '1–2', loadFactor: 1, notes: [] },
      sets: Array.from({ length: template.target.sets }, () => set(20, 10)),
      notes: '', skipped: false, validated: true, comparison: null,
    }))), type,
  })
  const item = (w: Workout) => w.exercises.find((ex) => ex.exerciseId === 'triceps-rope')!
  const upper = planned(1, 'CHEST_5')
  const push = planned(2, 'SHOULDERS_5')
  const reminder = planned(3, 'CHEST_5')
  item(reminder).sets = [set(20, 11), set(20, 11)]
  assert.deepEqual([item(upper).sets.length, item(push).sets.length], [2, 4], 'real program reminder and main slot')
  assert.equal(item(finalizeWorkout([upper], push).workout).comparison!.status, 'new-baseline', 'first different split is not a warning')
  const result = finalizeWorkout([upper, push], reminder)
  const comparison = item(result.workout).comparison!
  assert.deepEqual([comparison.status, comparison.deltaCleanReps, comparison.previousSetReps], ['progress', 2, [10, 10]])
  assert.equal(previousPerformance([upper, push], item(reminder).exerciseId, undefined, undefined, item(reminder).target, 'CHEST_5')!.workout.id, upper.id)
  const named = structuredClone([upper, push, reminder])
  for (const w of named) item(w).comparisonContext = 'Machine A'
  assert.equal(previousPerformance(named.slice(0, 2), item(named[2]).exerciseId, undefined, undefined, item(named[2]).target, 'CHEST_5')!.workout.id, named[0].id, 'the same named machine is not a context boundary')
  assert.equal(item(finalizeWorkout(named.slice(0, 2), named[2]).workout).comparison!.status, 'progress')
  const reordered = structuredClone(reminder)
  const index = reordered.exercises.indexOf(item(reordered))
  reordered.exercises.splice(index, 0, exercise('triceps-overhead-rope'))
  assert.equal(item(finalizeWorkout([upper, push], reordered).workout).comparison!.status, 'progress', 'the sheet cannot prove execution order')
  const otherMachine = structuredClone(push)
  item(otherMachine).comparisonContext = 'Machine B'
  const changed = item(finalizeWorkout([upper, otherMachine], reminder).workout).comparison!
  assert.equal(changed.contextReason, 'conditions-changed', 'the split preference cannot cross an intervening machine change')
  item(otherMachine).comparisonContext = ''
  item(otherMachine).unit = 'kg/main'
  assert.equal(item(finalizeWorkout([upper, otherMachine], reminder).workout).comparison!.contextReason, 'unit-changed', 'nor an intervening measurement change')

  const state = defaultState()
  state.templates = templates
  state.progressRevision = 2
  state.workouts = [upper, push, reminder]
  const rawSets = state.workouts.map((w) => w.exercises.map((ex) => ex.sets))
  const migrated = upgradeTrainingDiagnostics(state)
  assert.equal(item(migrated.workouts[2]).comparison!.status, 'progress', 'existing history is repaired too')
  assert.deepEqual(migrated.workouts.map((w) => w.exercises.map((ex) => ex.sets)), rawSets)
  assert.equal(upgradeTrainingDiagnostics(migrated), migrated)

  // Exercise the actual finish action and both summary sources: immediate result
  // and the stored workout used after reopening the app.
  const original = useStore.getState()
  const initial = useStore.getInitialState()
  const originalInitial = { ...initial }
  try {
    state.workouts = [upper, push]
    state.activeWorkout = { ...reminder, timerEndAt: null, timer: null }
    useStore.setState({ state, ready: true, hasData: false, storage: 'memory', lastFinish: null })
    assert.equal(useStore.getState().finishSession(), reminder.id)
    assert.equal(item(useStore.getState().lastFinish!.workout).comparison!.status, 'progress')
    for (const savedOnly of [false, true]) {
      if (savedOnly) useStore.setState({ lastFinish: null })
      Object.assign(initial, useStore.getState())
      const html = renderToStaticMarkup(createElement(SessionSummary))
      assert.match(html, /Séance terminée/)
      assert.doesNotMatch(html, /Conditions différentes/i, savedOnly ? 'persisted summary' : 'immediate finish summary')
    }
  } finally {
    await useStore.getState().flush()
    Object.assign(initial, originalInitial)
    useStore.setState(original, true)
  }
})

test('backdated edits and unordered imports never compare against future sessions', () => {
  const first = workout(1, [exercise()])
  const current = workout(2, [exercise('pec-deck', [11, 11, 11])])
  const future = workout(3, [exercise('pec-deck', [16, 16, 16])])
  const r = finalizeWorkout([future, first, current], current)
  assert.deepEqual(r.workout.exercises[0].comparison!.previousSetReps, [10, 10, 10])
  assert.equal(r.workout.exercises[0].comparison!.status, 'progress')
  assert.equal(previousPerformance([future, current, first], 'pec-deck', current.id)?.workout.id, first.id)
})

test('migration regrades diagnostics once, preserving raw observations and load targets', () => {
  const state = defaultState()
  const a = workout(1, [exercise('overhead-press')])
  const b = workout(2, [exercise('overhead-press', [8, 8, 8])])
  const c = workout(3, [exercise('overhead-press', [6, 6, 6])])
  c.exercises[0].prescription!.restSeconds = 60
  state.workouts = [a, b, c]
  const item = state.templates.SHOULDERS_5.exercises.find((e) => e.exerciseId === 'overhead-press')!
  item.autoAdjust = { sets: -1, since: c.date, reason: 'baisse 2 séances de suite' }
  const raw = JSON.stringify(state)
  const result = upgradeTrainingDiagnostics(state)
  assert.equal(JSON.stringify(state), raw)
  assert.deepEqual(result.workouts.map((w) => w.exercises.map((e) => e.sets)), state.workouts.map((w) => w.exercises.map((e) => e.sets)))
  assert.deepEqual(result.templates.SHOULDERS_5.exercises.find((e) => e.exerciseId === item.exerciseId)!.target, item.target)
  assert.equal(result.templates.SHOULDERS_5.exercises.find((e) => e.exerciseId === item.exerciseId)!.autoAdjust, undefined)
  assert.equal(upgradeTrainingDiagnostics(result), result)
})

test('effort UI and persisted diagnostic reasons switch FR to EN to FR', () => {
  const ex = exercise(); ex.prescription!.rir = '3'; ex.sets.push(set())
  for (const language of ['fr', 'en', 'fr'] as const) {
    setLang(language)
    const html = renderToStaticMarkup(createElement(EffortGuidance, { exercise: ex }))
    const trigger = html.match(/<button\b.*?<\/button>/s)?.[0] ?? ''
    assert.match(trigger, /aria-haspopup="dialog"/)
    assert.match(trigger, language === 'en' ? /aria-label="Understand the target: 3 reps in reserve"/ : /aria-label="Comprendre l’objectif : 3 répétitions en réserve"/)
    assert.match(trigger, language === 'en' ? />3 reps in reserve / : />3 rép\. en réserve /)
    assert.doesNotMatch(html, /role="dialog"|about 3 more reps|encore faire environ 3 répétitions/, 'explanation stays in the closed help sheet')
    assert.doesNotMatch(html, /Today’s instruction|Consigne du jour/)
    const afterTrigger = html.split('</button>')[1]
    assert.match(afterTrigger, /aria-live="polite"/)
    assert.match(afterTrigger, language === 'en' ? /4 sets completed with fewer reps in reserve than planned/ : /4 séries réalisées avec moins de répétitions en réserve que prévu/, 'adaptive warning remains visible while the help sheet is closed')
    const report = renderToStaticMarkup(createElement(EffortReport, { exercises: [ex] }))
    assert.match(report, language === 'en' ? /extra set/ : /supplémentaire/)
    const prev = exercise(); prev.prescription!.restSeconds = 60
    const c = compareExercise(ex, prev, [], false)
    const stored = JSON.parse(JSON.stringify(c))
    assert.match(localizeComparison(stored).detail, language === 'en' ? /^Prescribed rest/ : /^Repos prescrit/)
  }
})

test('effort help labels keep zero and missing targets distinct without an unwarranted warning', () => {
  const ex = exercise()
  for (const language of ['fr', 'en'] as const) {
    setLang(language)
    ex.prescription!.rir = '0'
    let html = renderToStaticMarkup(createElement(EffortGuidance, { exercise: ex }))
    assert.match(html, language === 'en' ? /aria-label="Understand the target: 0 reps in reserve"/ : /aria-label="Comprendre l’objectif : 0 répétitions en réserve"/)
    assert.match(html, language === 'en' ? />0 reps in reserve / : />0 rép\. en réserve /)
    assert.doesNotMatch(html, /role="dialog"/, 'help starts closed')
    assert.doesNotMatch(html.split('</button>')[1], /<p\b/, 'sets at or above target do not show a warning')
    ex.prescription!.rir = ''
    ex.target.rir = ''
    html = renderToStaticMarkup(createElement(EffortGuidance, { exercise: ex }))
    assert.match(html, language === 'en' ? /Reserve not set/ : /Réserve non définie/)
    assert.doesNotMatch(html, /0 =|Infinity|NaN/)
    assert.doesNotMatch(html.split('</button>')[1], /<p\b/, 'missing target cannot claim effort was exceeded')
  }
})

test('weight trend excludes future dates, duplicate-day inflation and sparse measurements', () => {
  const sparse = measured([['2026-09-01', 85], ['2026-09-29', 88], ['2026-10-02', 87], ['2027-01-01', 110]])
  assert.equal(weightStatus(sparse, '2026-10-03').current, 87)
  assert.equal(weightStatus(sparse, '2026-10-03').weeklyChange, null)
  assert.equal(calorieAdvice(sparse, '2026-10-03').status, 'wait')
  const duplicate = measured(Array.from({ length: 20 }, () => ['2026-10-02', 87] as [string, number]))
  assert.equal(weightStatus(duplicate, '2026-10-03').trendWeighIns, 1)
})

test('shared energy budget bounds both daily forecasts and cut estimates', () => {
  assert.ok(cutLossPct(110, 0.6) < 0.5)
  const goal = '2027-03-28'
  const cut = buildPeriods(goal, 8, '2027-01-04', null)
  const state = measured([['2027-01-04', 110]])
  const path = plannedWeightPath('2027-01-04', 110, { periods: cut, goal })
  for (let i = 1; i < path.length; i++) {
    const days = (Date.parse(path[i].date) - Date.parse(path[i - 1].date)) / 86400000
    assert.ok((path[i - 1].value - path[i].value) * KCAL_PER_KG <= CUT_MAX_DEFICIT * days + 1e-6)
  }
  const plan = visualPlan(state, { look: 'sec', bodyFat: { pct: 20, source: 'mesure' }, start: '2027-01-04', today: '2027-01-04', goal: '2028-06-30' })!
  assert.deepEqual(plan.target, [99, 101])
  assert.ok(plan.cutWeeks * 7 >= cutDaysNeeded(110, 88 / 0.87))
  assert.ok(Math.abs(plan.atGoal.prudent.pct - (1 - plan.lean / plan.atGoal.prudent.weight) * 100) < 1e-9)
})

test('forecast respects mid-week phase boundaries and stops at its target band', () => {
  const p = buildPeriods('2027-06-30', 12, '2027-01-04', null)
  const base = p[0]
  const periods = [
    { ...base, start: '2027-01-04', end: '2027-01-05', phase: 'cut' as const },
    { ...base, start: '2027-01-06', end: '2027-01-10', phase: 'diet-break' as const },
  ]
  const end = plannedWeightPath('2027-01-04', 100, { periods, goal: '2027-01-11' }).at(-1)!.value
  assert.ok(Math.abs(end - (100 - 2 * 500 / 7700)) < 1e-9)
  const stopped = plannedWeightPath('2027-01-04', 100, { periods: p, goal: '2027-06-30', minimumWeight: 99 }).at(-1)!.value
  assert.equal(stopped, 99)
})

test('stale or invalid body data cannot produce a precise visual plan', () => {
  const s = measured([['2026-09-01', 85]])
  assert.equal(visualPlan(s, { look: 'sec', bodyFat: { pct: 20, source: 'mesure' }, today: '2026-10-03' }), null)
  assert.equal(visualPlan(s, { look: 'sec', bodyFat: { pct: NaN, source: 'mesure' }, today: '2026-09-01' }), null)
})
