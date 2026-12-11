import assert from 'node:assert/strict'
import { afterEach, beforeEach, test } from 'node:test'
import { defaultState } from '../src/lib/backup'
import { LIBRARY } from '../src/lib/library'
import { activeSheets, configurePlan, DEFAULT_GOAL, EXTRA_TYPES, nextAfter, PLAN, PROGRAM_SOURCE, projectSessions, rotationFor, SHEET_TYPES, TYPE_META } from '../src/lib/program'
import { useStore } from '../src/lib/store'
import { finishedState } from '../src/lib/training'
import type { AppState, WorkoutType } from '../src/lib/types'

const TODAY = '2026-12-08'

beforeEach((t) => {
  t.mock.timers.enable({ apis: ['Date'], now: new Date(`${TODAY}T12:00:00Z`) })
  configurePlan(DEFAULT_GOAL)
  const base = defaultState()
  useStore.setState({ state: { ...base, settings: { ...base.settings, programStart: '2026-09-28', foundationStart: null, goalDate: '2027-07-31' } }, hasData: false, storage: 'memory', ready: true })
})
afterEach(async () => {
  await useStore.getState().flush()
  configurePlan(DEFAULT_GOAL)
})

const lines = (type: WorkoutType) => PLAN[type].map((p) => `${p.id} ${p.sets}×${p.reps[0]}-${p.reps[1]}`)

test('the sheets are Spartan Workout’s gym mass-gain sessions, exercise for exercise', () => {
  assert.equal(PROGRAM_SOURCE.url, 'https://www.spartan-workout.com/program')
  // The one-session full body of the site.
  assert.deepEqual(lines('FULL'), [
    'bench-press 5×8-12', 'lat-pulldown 4×8-12', 'deadlift 5×8-12', 'barbell-squat 5×8-12',
    'overhead-press 5×8-12', 'dips 4×10-15', 'barbell-curl 4×8-15', 'ab-wheel 4×12-15',
  ])
  // A session of each program (the site's “15” reps are written 12–15, so that the load has a range to move in).
  assert.deepEqual(lines('PUSH'), [
    'bench-press 4×8-12', 'incline-bench-press 4×8-12', 'overhead-press 4×8-12', 'lateral-raise 3×8-15',
    'dips 4×8-15', 'triceps-rope 3×8-15', 'face-pull 3×8-12', 'push-up 3×12-15',
  ])
  assert.deepEqual(lines('ARMS_4'), [
    'deadlift 4×8-12', 'leg-curl 4×8-12', 'dips 3×10-15', 'triceps-rope 5×8-15', 'hammer-curl 5×8-15', 'barbell-curl 4×8-15', 'ab-wheel 4×12-15',
  ])
  assert.deepEqual(lines('BACK_5'), [
    'lat-pulldown 4×8-12', 'deadlift 5×8-12', 'barbell-row 4×8-12', 'low-cable-row 3×8-12', 'hammer-curl 4×8-15', 'preacher-curl 3×8-15', 'face-pull 3×8-12',
  ])
  // Every exercise is one of Lift's, with Lift's effort and rest by kind of exercise.
  for (const type of SHEET_TYPES) {
    assert.ok(PLAN[type].length >= 6, type)
    for (const p of PLAN[type]) {
      assert.ok(LIBRARY[p.id], `${type}: ${p.id}`)
      assert.equal(p.rir, LIBRARY[p.id].role === 'compound' ? '1–2' : '0–1', `${type}: ${p.id}`)
    }
  }
  // The former research sheets are kept empty, for the history that names them.
  assert.deepEqual([PLAN.UPPER, PLAN.LOWER], [[], []])
  assert.deepEqual([...SHEET_TYPES].sort(), [...rotationFor(3), ...rotationFor(4), ...rotationFor(5), 'FULL'].sort())
  assert.deepEqual(activeSheets(), [...rotationFor(5), ...EXTRA_TYPES])
  assert.equal(TYPE_META.FULL.label, 'Full body')
})

function done(state: AppState, type: WorkoutType, date: string): AppState {
  const exercise = state.templates[type].exercises[0]
  const active = {
    id: `w-${type}-${date}`, type, date, startedAt: `${date}T17:00:00Z`, notes: '', timerEndAt: null, timer: null,
    exercises: [{ ...exercise, notes: '', skipped: false, validated: true, comparison: null, sets: [{ weight: 20, reps: 10, cleanReps: 10, rir: 2, flags: [], note: '', completed: true }] }],
  }
  return finishedState({ ...state, activeWorkout: active }, `${date}T18:00:00Z`, date)!.state
}

test('the full body is an extra workout: finishing it leaves the rotation where it was', () => {
  const start = { ...defaultState(), nextWorkoutType: 'SHOULDERS_5' as const }
  const full = done(start, 'FULL', '2026-12-08')
  assert.equal(full.workouts.at(-1)?.type, 'FULL')
  assert.equal(full.completedSessions, start.completedSessions + 1, 'it counts as a session done')
  assert.equal(full.nextWorkoutType, 'SHOULDERS_5', 'the rotation does not move')
  const next = done(full, 'SHOULDERS_5', '2026-12-10')
  assert.equal(next.nextWorkoutType, 'LEGS_5', 'a session of the rotation moves it on')
  assert.deepEqual([nextAfter('FULL', 'LEGS_5'), nextAfter('MIXED_5', 'LEGS_5'), nextAfter('PUSH', 'BACK_5')], ['LEGS_5', 'CHEST_5', 'BACK_5'])
  // The plan ahead: the full body in progress takes no place of the rotation.
  const inProgress: AppState = { ...start, activeWorkout: { id: 'a', type: 'FULL', date: TODAY, startedAt: `${TODAY}T10:00:00Z`, notes: '', timerEndAt: null, timer: null, exercises: [] } }
  assert.equal(projectSessions(inProgress, '2026-12-31', TODAY)[0].type, 'SHOULDERS_5')
})

test('changing the number of training days changes the program and starts it from its first session', () => {
  const { toggleTrainingDay } = useStore.getState()
  const days = () => [0, 1, 2, 3, 4, 5, 6].filter((d) => useStore.getState().state.schedule[d])
  const week = () => days().map((d) => `${d}:${useStore.getState().state.schedule[d]}`)
  assert.deepEqual(week(), ['1:CHEST_5', '2:BACK_5', '4:SHOULDERS_5', '5:LEGS_5', '6:MIXED_5'])
  useStore.setState({ state: { ...useStore.getState().state, nextWorkoutType: 'LEGS_5' } })
  toggleTrainingDay(6)
  assert.deepEqual(week(), ['1:CHEST_4', '2:BACK_4', '4:LEGS_4', '5:ARMS_4'])
  assert.equal(useStore.getState().state.nextWorkoutType, 'CHEST_4')
  toggleTrainingDay(5)
  assert.deepEqual(week(), ['1:PUSH', '2:PULL', '4:LEGS'])
  assert.equal(useStore.getState().state.nextWorkoutType, 'PUSH')
  // Two days: still the 3-day program, its rotation running on over the weeks; the next session stays.
  useStore.setState({ state: { ...useStore.getState().state, nextWorkoutType: 'PULL' } })
  toggleTrainingDay(4)
  assert.deepEqual(week(), ['1:PUSH', '2:PULL'])
  assert.equal(useStore.getState().state.nextWorkoutType, 'PULL')
  assert.equal(useStore.getState().state.goals.sessionsPerWeek, 2)
})
