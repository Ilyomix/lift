import assert from 'node:assert/strict'
import { afterEach, beforeEach, test } from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { SortableExerciseList } from '../src/components/SortableExerciseList'
import { defaultState, makeBackup, parseBackup } from '../src/lib/backup'
import { sessionExercises } from '../src/lib/exerciseReplacement'
import { lang, setLang } from '../src/lib/i18n'
import { buildProgramTemplates } from '../src/lib/program'
import { useStore } from '../src/lib/store'
import { WORKOUT_TYPES, type TrainingSetup, type Workout } from '../src/lib/types'

const state = () => useStore.getState().state
const actions = () => useStore.getState()
const originalLanguage = lang()
beforeEach(() => useStore.setState({ state: defaultState(), ready: true, hasData: false, storage: 'memory' }))
afterEach(async () => { setLang(originalLanguage); await actions().flush() })

test('dropping across several positions saves the exact order and targets through a backup round trip', () => {
  const original = state().templates.CHEST_5.exercises
  assert.ok(original.length >= 4)
  actions().reorderTemplateExercise('CHEST_5', 0, 3)
  const expected = [original[1], original[2], original[3], original[0], ...original.slice(4)]
  assert.deepEqual(state().templates.CHEST_5.exercises, expected)
  assert.deepEqual(parseBackup(JSON.stringify(makeBackup(state(), []))).state.templates.CHEST_5.exercises, JSON.parse(JSON.stringify(expected)))
  actions().reorderTemplateExercise('CHEST_5', 3, 0)
  assert.deepEqual(state().templates.CHEST_5.exercises, original)
})

test('reordering the future plan leaves the active workout, history and other templates untouched', () => {
  actions().startSession('CHEST_5')
  const active = state().activeWorkout!
  const historical: Workout = { ...active, completedAt: '2026-10-01T12:00:00Z', sessionNumber: 1 }
  useStore.setState({ state: { ...state(), workouts: [historical] } })
  const before = state()
  actions().reorderTemplateExercise('CHEST_5', 2, 0)
  assert.equal(state().activeWorkout, active)
  assert.equal(state().workouts, before.workouts)
  assert.equal(state().workouts[0], historical)
  assert.equal(state().templates.BACK_5, before.templates.BACK_5)
})

test('repeated exercises keep their own prescriptions when moved, and invalid drops do nothing', () => {
  const base = state()
  const first = base.templates.CHEST_5.exercises[0]
  const repeated = { ...first, target: { ...first.target, weight: 25, minReps: 15, maxReps: 20 } }
  const middle = base.templates.CHEST_5.exercises[1]
  useStore.setState({ state: { ...base, templates: { ...base.templates, CHEST_5: { ...base.templates.CHEST_5, exercises: [first, middle, repeated] } } } })
  actions().reorderTemplateExercise('CHEST_5', 2, 0)
  assert.deepEqual(state().templates.CHEST_5.exercises, [repeated, first, middle])
  assert.equal(state().templates.CHEST_5.exercises[0], repeated)
  for (const [from, to] of [[0, 0], [-1, 1], [0, -1], [3, 0], [0, 3], [0.5, 1], [0, Infinity]]) {
    const before = state()
    actions().reorderTemplateExercise('CHEST_5', from, to)
    assert.equal(state(), before)
  }
})

test('a drop does not attach a one-session alternative to the wrong exercise slot', () => {
  assert.ok(actions().replacePlannedExercise('CHEST_5', 0, 'db-bench-press', 'session'))
  actions().reorderTemplateExercise('CHEST_5', 0, 3)
  assert.equal(state().sessionReplacements?.CHEST_5, undefined)
})

test('restoring default order restores every gym template without rebuilding its exercises', () => {
  for (const type of WORKOUT_TYPES) {
    const original = state().templates[type].exercises
    const before = state()
    useStore.setState({ state: { ...before, templates: { ...before.templates, [type]: { ...before.templates[type], exercises: [...original].reverse() } } } })
    actions().resetTemplateOrder(type)
    const restored = state().templates[type].exercises
    assert.deepEqual(restored, original)
    restored.forEach((exercise, index) => assert.equal(exercise, original[index]))
  }
})

test('restoring home order follows the actual available equipment, including omitted slots', () => {
  const setups: TrainingSetup[] = [
    { place: 'home', equipment: [] },
    { place: 'home', equipment: ['dumbbells', 'bench', 'bands', 'pullupBar'] },
  ]
  for (const setup of setups) {
    const canonical = buildProgramTemplates(undefined, [], setup)
    const before = state()
    useStore.setState({ state: { ...before, settings: { ...before.settings, setup }, templates: canonical } })
    for (const type of WORKOUT_TYPES) {
      const original = canonical[type].exercises
      const current = state()
      useStore.setState({ state: { ...current, templates: { ...current.templates, [type]: { ...current.templates[type], exercises: [...original].reverse() } } } })
      actions().resetTemplateOrder(type)
      assert.deepEqual(state().templates[type].exercises, original)
      state().templates[type].exercises.forEach((exercise, index) => assert.equal(exercise, original[index]))
    }
  }
})

test('reset keeps durable alternatives, extra exercises and each duplicate prescription through backup', () => {
  const first = state().templates.CHEST_5.exercises[0]
  const second = state().templates.CHEST_5.exercises[1]
  assert(actions().replaceTemplateExercise('CHEST_5', 0, 'db-bench-press'))
  const alternative = {
    ...state().templates.CHEST_5.exercises[0],
    target: { weight: 32.5, sets: 4, minReps: 9, maxReps: 14, restSeconds: 105, rir: '3' },
    technique: 'User setup note', note: 'User instruction', focus: true,
  }
  actions().addTemplateExercise('CHEST_5', 'band-curl')
  const extra = state().templates.CHEST_5.exercises.at(-1)!
  const repeated = { ...first, target: { ...first.target, weight: 25, minReps: 15, maxReps: 20 }, gymLoads: { other: 30 } }
  const before = state()
  useStore.setState({ state: { ...before, templates: { ...before.templates, CHEST_5: { ...before.templates.CHEST_5, exercises: [alternative, repeated, second, extra, first] } } } })
  actions().resetTemplateOrder('CHEST_5')
  const expected = [repeated, first, second, alternative, extra]
  const restored = state().templates.CHEST_5.exercises
  assert.deepEqual(restored, expected, 'known exercises sort stably; extras remain in their relative order at the end')
  restored.forEach((exercise, index) => assert.equal(exercise, expected[index]))
  assert.deepEqual(parseBackup(JSON.stringify(makeBackup(state(), []))).state.templates.CHEST_5.exercises, JSON.parse(JSON.stringify(expected)))
})

test('reset changes only the future template, leaving the active workout and history untouched', () => {
  actions().startSession('CHEST_5')
  const active = state().activeWorkout!
  const historical: Workout = { ...active, completedAt: '2026-10-01T12:00:00Z', sessionNumber: 1 }
  const base = state()
  useStore.setState({ state: { ...base, workouts: [historical], templates: { ...base.templates, CHEST_5: { ...base.templates.CHEST_5, exercises: [...base.templates.CHEST_5.exercises].reverse() } } } })
  const before = state()
  actions().resetTemplateOrder('CHEST_5')
  assert.equal(state().activeWorkout, active)
  assert.equal(state().workouts, before.workouts)
  assert.equal(state().workouts[0], historical)
  for (const type of WORKOUT_TYPES.filter(type => type !== 'CHEST_5')) assert.equal(state().templates[type], before.templates[type])
  assert.equal(state().nextWorkoutType, before.nextWorkoutType)
})

test('reset remaps a one-workout alternative by occurrence when its original ID is repeated', () => {
  const base = state()
  const first = base.templates.CHEST_5.exercises[0]
  const second = base.templates.CHEST_5.exercises[1]
  const repeated = { ...first, target: { ...first.target, sets: 5, minReps: 15, maxReps: 20 } }
  useStore.setState({ state: { ...base, templates: { ...base.templates, CHEST_5: { ...base.templates.CHEST_5, exercises: [second, first, repeated] } } } })
  assert(actions().replacePlannedExercise('CHEST_5', 2, 'db-bench-press', 'session'))
  assert(actions().replacePlannedExercise('BACK_5', 0, 'goblet-squat', 'session'))
  const other = structuredClone(state().sessionReplacements!.BACK_5)
  actions().resetTemplateOrder('CHEST_5')
  assert.equal(state().templates.CHEST_5.exercises[0], first)
  assert.equal(state().templates.CHEST_5.exercises[1], repeated)
  assert.deepEqual(state().sessionReplacements!.CHEST_5, [{ index: 1, fromId: first.exerciseId, exerciseId: 'db-bench-press' }])
  assert.deepEqual(state().sessionReplacements!.BACK_5, other)
  const effective = sessionExercises(state(), 'CHEST_5')
  assert.deepEqual(effective.map(exercise => exercise.exerciseId), ['bench-press', 'db-bench-press', 'incline-bench-press'])
  assert.equal(effective[1].target.sets, 5)
  assert.equal(effective[1].target.minReps, 15)
  assert.equal(effective[1].target.maxReps, 20)
  const restored = parseBackup(JSON.stringify(makeBackup(state(), []))).state
  assert.deepEqual(restored.sessionReplacements, state().sessionReplacements)
})

test('reset is a state no-op for canonical order and an empty template, preserving pending choices', () => {
  assert(actions().replacePlannedExercise('CHEST_5', 0, 'db-bench-press', 'session'))
  const canonical = state()
  actions().resetTemplateOrder('CHEST_5')
  assert.equal(state(), canonical)
  const empty = { ...state(), templates: { ...state().templates, CHEST_5: { ...state().templates.CHEST_5, exercises: [] } }, sessionReplacements: undefined }
  useStore.setState({ state: empty })
  actions().resetTemplateOrder('CHEST_5')
  assert.equal(state(), empty)
})

/** The program pairs no exercises any more: the shoulder sheet's lateral raise is paired with the face pull that follows it. */
function pairLateralRaise() {
  const base = state()
  const exercises = base.templates.SHOULDERS_5.exercises.map(exercise => exercise.exerciseId === 'lateral-raise' ? { ...exercise, supersetWithNext: true } : exercise)
  useStore.setState({ state: { ...base, templates: { ...base.templates, SHOULDERS_5: { ...base.templates.SHOULDERS_5, exercises } } } })
}

test('reset restores the canonical SHOULDERS_5 superset and its next-set behavior', () => {
  pairLateralRaise()
  const original = state().templates.SHOULDERS_5.exercises
  const pairedIndex = original.findIndex(exercise => exercise.supersetWithNext)
  assert.equal(original[pairedIndex].exerciseId, 'lateral-raise')
  assert.equal(original[pairedIndex + 1].exerciseId, 'face-pull')
  actions().reorderTemplateExercise('SHOULDERS_5', pairedIndex, original.length - 1)
  actions().resetTemplateOrder('SHOULDERS_5')
  assert.deepEqual(state().templates.SHOULDERS_5.exercises, original)
  actions().startSession('SHOULDERS_5')
  const exercises = state().activeWorkout!.exercises
  assert.equal(exercises[pairedIndex].supersetWithNext, true)
  assert.equal(exercises[pairedIndex + 1].exerciseId, 'face-pull')
  actions().completeSet(pairedIndex, 0, { weight: 20, reps: 15 })
  assert.equal(state().activeWorkout!.exercises[pairedIndex].sets[0].completed, true)
  assert.equal(state().activeWorkout!.timer, null, 'first superset exercise flows into its partner instead of starting rest')
  assert.ok(actions().toast!.message.includes(exercises[pairedIndex + 1].name))
})

test('a custom superset keeps its actual partner when moved after the canonical exercises', () => {
  pairLateralRaise()
  const index = state().templates.SHOULDERS_5.exercises.findIndex(exercise => exercise.exerciseId === 'lateral-raise')
  assert(actions().replaceTemplateExercise('SHOULDERS_5', index, 'band-lateral-raise'))
  actions().addTemplateExercise('SHOULDERS_5', 'band-curl')
  const before = state().templates.SHOULDERS_5.exercises
  const head = before[index], partner = before[index + 1], extra = before.at(-1)!
  assert.equal(head.supersetWithNext, true)
  assert.equal(partner.exerciseId, 'face-pull')
  actions().resetTemplateOrder('SHOULDERS_5')
  const expected = [...before.filter(exercise => exercise !== head && exercise !== partner && exercise !== extra), head, partner, extra]
  const restored = state().templates.SHOULDERS_5.exercises
  assert.deepEqual(restored, expected, 'the custom pair stays together; its first exercise must not become paired with the unrelated extra')
  restored.forEach((exercise, i) => assert.equal(exercise, expected[i]))
  const pairedIndex = restored.indexOf(head)
  actions().startSession('SHOULDERS_5')
  const exercises = state().activeWorkout!.exercises
  actions().completeSet(pairedIndex, 0, { weight: 10, reps: 15 })
  assert.equal(state().activeWorkout!.exercises[pairedIndex].sets[0].completed, true)
  assert.equal(state().activeWorkout!.timer, null)
  assert.ok(actions().toast!.message.includes(exercises[pairedIndex + 1].name))
  assert.equal(exercises[pairedIndex + 1].exerciseId, 'face-pull')
  const canonical = state()
  actions().resetTemplateOrder('SHOULDERS_5')
  assert.equal(state(), canonical, 'custom groups must also have an idempotent default order')
})

test('a canonical superset head keeps a substituted partner instead of pairing with the next ranked exercise', () => {
  pairLateralRaise()
  const original = state().templates.SHOULDERS_5.exercises
  const index = original.findIndex(exercise => exercise.exerciseId === 'face-pull')
  assert(actions().replaceTemplateExercise('SHOULDERS_5', index, 'db-rear-delt-fly'))
  const head = state().templates.SHOULDERS_5.exercises[index - 1]
  const partner = state().templates.SHOULDERS_5.exercises[index]
  assert.equal(head.exerciseId, 'lateral-raise')
  assert.equal(head.supersetWithNext, true)
  actions().reorderTemplateExercise('SHOULDERS_5', 0, original.length - 1)
  actions().resetTemplateOrder('SHOULDERS_5')
  const restored = state().templates.SHOULDERS_5.exercises
  const pairedIndex = restored.indexOf(head)
  assert.equal(restored[pairedIndex + 1], partner, 'dumbbell rear delt fly stays paired; triceps rope must not become the partner')
  assert.deepEqual(restored, original.map((exercise, i) => i === index ? partner : exercise))
  actions().startSession('SHOULDERS_5')
  actions().completeSet(pairedIndex, 0, { weight: 20, reps: 15 })
  assert.equal(state().activeWorkout!.exercises[pairedIndex].sets[0].completed, true)
  assert.equal(state().activeWorkout!.timer, null)
  assert.ok(actions().toast!.message.includes(partner.name))
  const canonical = state()
  actions().resetTemplateOrder('SHOULDERS_5')
  assert.equal(state(), canonical)
})

test('the actual list renders one named, touch-safe keyboard handle per occurrence in both languages', () => {
  const first = state().templates.CHEST_5.exercises[0]
  const exercises = [first, { ...first, target: { ...first.target, sets: 4 } }]
  for (const language of ['fr', 'en'] as const) {
    setLang(language)
    const html = renderToStaticMarkup(createElement(SortableExerciseList, { exercises, inSession: [3, 4], onEdit() {}, onMove() {} }))
    const handles = [...html.matchAll(/<button\b([^>]*)>/g)].filter((match) => match[1].includes('aria-roledescription='))
    assert.equal(handles.length, 2)
    for (const handle of handles) {
      assert.match(handle[1], /touch-none/)
      assert.match(handle[1], /h-11 w-11/)
      assert.match(handle[1], /aria-describedby=/)
      assert.match(handle[1], language === 'fr' ? /aria-label="Déplacer / : /aria-label="Move /)
      assert.match(handle[1], /aria-disabled="false"/)
      assert.doesNotMatch(handle[1], /\sdisabled(?:=|\s|$)/)
    }
    assert.doesNotMatch(html, /aria-label="(?:Monter|Descendre|Move up|Move down)"/)
    assert.match(html, /role="list"/)
    assert.equal((html.match(/role="listitem"/g) ?? []).length, 2)
  }
})
