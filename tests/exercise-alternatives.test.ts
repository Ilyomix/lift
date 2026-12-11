import assert from 'node:assert/strict'
import test from 'node:test'
import { alternativeEquipment, alternativesFor, spartanAlternatives } from '../src/lib/exerciseAlternatives'
import { LIBRARY } from '../src/lib/library'
import { setLang } from '../src/lib/i18n'

test('machine alternatives cover multiple useful options without unrelated muscle swaps', () => {
  assert(alternativesFor('chest-press').length >= 5)
  assert(alternativesFor('triceps-overhead-rope').length >= 5)
  assert.deepEqual(alternativesFor('shoulder-press-machine').map(info => info.id), ['overhead-press', 'db-shoulder-press', 'arnold-press', 'pike-push-up'])
  // Lift's own choices come first, then the Spartan Workout swaps for the same muscle.
  assert.deepEqual(alternativesFor('leg-extension').map(info => info.id), ['sissy-squat', 'barbell-squat', 'smith-squat', 'leg-press', 'db-lunge'])
  assert.deepEqual(alternativesFor('leg-curl').map(info => info.id), ['lying-leg-curl', 'sliding-leg-curl', 'nordic-curl', 'romanian-deadlift', 'db-lunge'])
  assert.deepEqual(alternativesFor('custom-import'), [])
  // A taken hip thrust station leaves a guided bar, the floor, a dumbbell on any bench or the back extension.
  assert.deepEqual(alternativesFor('hip-thrust').map(info => info.id), ['smith-hip-thrust', 'glute-bridge', 'db-hip-thrust', 'single-leg-hip-thrust', 'back-extension-45'])
  assert.ok(alternativesFor('hip-thrust').every(info => info.groups.glutes === 1))
  assert.ok(alternativesFor('back-extension-45').some(info => info.id === 'romanian-deadlift'))
  for (const id of Object.keys(LIBRARY)) {
    const choices = alternativesFor(id)
    assert(choices.every(info => info.id !== id && LIBRARY[info.id] && info.cues.length > 0))
    assert.equal(choices.length, new Set(choices.map(info => info.id)).size)
  }
})

test('the Spartan Workout swaps join Lift’s own alternatives, after them and only once', () => {
  const bench = alternativesFor('bench-press').map(info => info.id)
  assert.equal(bench[0], 'chest-press', 'Lift’s own alternatives come first')
  for (const id of spartanAlternatives('bench-press')) assert.ok(bench.includes(id), id)
  assert.deepEqual(spartanAlternatives('barbell-shrug'), ['db-shrug', 'upright-row'])
  assert.deepEqual(spartanAlternatives('chest-press'), [], 'an exercise outside the Spartan program has no site swaps')
  for (const id of Object.keys(LIBRARY)) {
    for (const swap of spartanAlternatives(id)) assert.ok(LIBRARY[swap], `${id} → ${swap}`)
  }
  // At home, the site's swaps follow the equipment too.
  const home = alternativesFor('bench-press', { place: 'home', equipment: ['dumbbells'] }).map(info => info.id)
  assert.deepEqual(home, ['db-floor-press', 'push-up', 'feet-elevated-push-up', 'db-fly'], 'no bench, no cable: the site’s dumbbell fly stays, its cable fly and bench press go')
})

test('home alternatives use owned equipment and still let people browse all choices', () => {
  const none = { place: 'home' as const, equipment: [] }
  assert.deepEqual(alternativesFor('chest-press', none).map(info => info.id), ['push-up', 'feet-elevated-push-up', 'close-grip-push-up'])
  assert.deepEqual(alternativesFor('triceps-overhead-rope', none), [])
  const bands = alternativesFor('triceps-overhead-rope', { place: 'home', equipment: ['bands'] }).map(info => info.id)
  assert.deepEqual(bands, ['band-overhead-extension', 'band-pushdown'])
  assert(alternativesFor('triceps-overhead-rope').some(info => info.id === 'triceps-rope'))
  assert(!alternativesFor('chest-press', { place: 'home', equipment: ['dumbbells'] }).some(info => info.id === 'db-bench-press'))
})

test('equipment and choice names follow French and English without rebuilding the catalogue', () => {
  try {
    setLang('fr')
    assert.equal(alternativeEquipment('db-bench-press'), 'Haltères · Banc')
    const option = alternativesFor('triceps-overhead-rope')[0]
    assert.match(option.name, /triceps/)
    setLang('en')
    assert.equal(alternativeEquipment('db-bench-press'), 'Dumbbells · Bench')
    assert.equal(alternativeEquipment('lat-pulldown'), 'Cable')
    assert.equal(alternativeEquipment('leg-press'), 'Machine')
    assert.equal(alternativeEquipment('hip-thrust'), 'Barbell')
    assert.equal(alternativeEquipment('push-up'), 'Bodyweight')
    assert.equal(alternativeEquipment('glute-bridge'), 'Barbell')
    assert.equal(alternativeEquipment('smith-hip-thrust'), 'Smith machine')
    assert.match(option.name, /Overhead/)
  } finally { setLang('fr') }
})
