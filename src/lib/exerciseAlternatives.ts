import { L } from './i18n'
import { LIBRARY } from './library'
import { doableAt } from './program'
import type { TrainingSetup } from './types'

// Curated movement families: a shared muscle alone does not make a useful swap.
// All entries have their own instructions, load history and demonstration.
const FAMILIES: readonly (readonly string[])[] = [
  ['chest-press', 'bench-press', 'incline-bench-press', 'db-bench-press', 'incline-db-press', 'db-floor-press', 'push-up', 'feet-elevated-push-up'],
  ['pec-deck', 'cable-fly', 'db-fly', 'band-fly'],
  ['dips', 'close-grip-bench-press', 'close-grip-push-up', 'chest-press', 'db-floor-press'],
  ['lat-pulldown', 'pull-up', 'chin-up', 'band-pulldown'],
  ['low-cable-row', 'chest-supported-row', 'barbell-row', 'one-arm-db-row', 'band-row', 'inverted-row', 'doorframe-row'],
  ['cable-pullover', 'single-arm-pulldown', 'db-pullover', 'band-straight-arm-pulldown'],
  ['reverse-pec-deck', 'face-pull', 'db-rear-delt-fly', 'band-pull-apart', 'prone-y-raise'],
  ['shoulder-press-machine', 'overhead-press', 'db-shoulder-press', 'arnold-press', 'pike-push-up'],
  ['lateral-raise', 'cable-lateral-raise', 'band-lateral-raise'],
  ['triceps-overhead-rope', 'db-overhead-extension', 'band-overhead-extension', 'skull-crusher', 'db-skull-crusher', 'triceps-rope', 'band-pushdown'],
  ['ez-curl', 'barbell-curl', 'preacher-curl', 'seated-db-curl', 'incline-db-curl', 'db-curl', 'concentration-curl', 'hammer-curl', 'band-curl'],
  ['leg-press', 'hack-squat', 'barbell-squat', 'smith-squat', 'goblet-squat', 'bulgarian-split-squat', 'db-split-squat', 'db-lunge'],
  ['leg-extension', 'sissy-squat'],
  ['leg-curl', 'lying-leg-curl', 'sliding-leg-curl', 'nordic-curl'],
  ['romanian-deadlift', 'deadlift', 'db-romanian-deadlift', 'single-leg-rdl', 'back-extension-45'],
  // A taken hip thrust station: the Smith machine, the floor, a dumbbell on any bench, or the glute-focused back extension.
  ['hip-thrust', 'smith-hip-thrust', 'glute-bridge', 'db-hip-thrust', 'single-leg-hip-thrust', 'back-extension-45'],
  ['calf-press', 'standing-calf-raise', 'seated-calf-raise', 'single-leg-calf-raise'],
  ['roman-chair-abs', 'hanging-leg-raise', 'reverse-crunch', 'cable-crunch', 'crunch', 'ab-wheel'],
  ['barbell-shrug', 'db-shrug'],
  ['db-side-bend', 'russian-twist', 'oblique-crunch'],
]

// Spartan Workout's swaps ("Changer l'exercice" on spartan-workout.com/program): every exercise
// of its programs offers the others of its main muscle. Kept on top of Lift's families.
type SpartanMuscle =
  | 'chest' | 'lats' | 'triceps' | 'biceps' | 'brachialis' | 'quads' | 'hams' | 'erectors'
  | 'frontDelts' | 'sideDelts' | 'rearDelts' | 'rhomboids' | 'traps' | 'gastrocnemius' | 'soleus' | 'abs' | 'obliques'

/** The site's alternatives for each main muscle ("Grand pectoral", "Grand dorsal"…), as Lift's exercises. */
const SPARTAN_SWAPS: Record<SpartanMuscle, readonly string[]> = {
  chest: ['db-bench-press', 'incline-db-press', 'db-fly', 'cable-fly', 'dips'],
  lats: ['pull-up', 'lat-pulldown'],
  triceps: ['triceps-rope', 'skull-crusher', 'dips', 'close-grip-push-up'],
  biceps: ['barbell-curl', 'preacher-curl', 'hammer-curl'],
  brachialis: ['hammer-curl', 'barbell-curl', 'preacher-curl'],
  quads: ['barbell-squat', 'smith-squat', 'leg-press', 'leg-extension', 'db-lunge'],
  hams: ['lying-leg-curl', 'romanian-deadlift', 'db-lunge'],
  erectors: ['deadlift', 'romanian-deadlift'],
  frontDelts: ['overhead-press', 'db-shoulder-press', 'arnold-press'],
  sideDelts: ['lateral-raise', 'upright-row', 'cable-lateral-raise'],
  rearDelts: ['face-pull', 'db-rear-delt-fly'],
  rhomboids: ['low-cable-row', 'barbell-row', 'one-arm-db-row'],
  traps: ['barbell-shrug', 'db-shrug', 'upright-row'],
  gastrocnemius: ['single-leg-calf-raise', 'calf-press', 'seated-calf-raise'],
  soleus: ['seated-calf-raise', 'standing-calf-raise'],
  abs: ['ab-wheel', 'cable-crunch', 'hanging-leg-raise'],
  obliques: ['db-side-bend', 'russian-twist', 'oblique-crunch'],
}

/** Main muscle the site gives each of the exercises it shows. */
const SPARTAN_MUSCLE: Record<string, SpartanMuscle> = {
  'bench-press': 'chest', 'incline-bench-press': 'chest', 'db-bench-press': 'chest', 'incline-db-press': 'chest', 'db-fly': 'chest', 'cable-fly': 'chest', dips: 'chest', 'push-up': 'chest',
  'lat-pulldown': 'lats', 'pull-up': 'lats',
  'triceps-rope': 'triceps', 'skull-crusher': 'triceps', 'close-grip-push-up': 'triceps',
  'barbell-curl': 'biceps', 'preacher-curl': 'biceps', 'concentration-curl': 'biceps',
  'hammer-curl': 'brachialis',
  'barbell-squat': 'quads', 'smith-squat': 'quads', 'leg-press': 'quads', 'leg-extension': 'quads', 'db-lunge': 'quads',
  'leg-curl': 'hams', 'lying-leg-curl': 'hams', 'romanian-deadlift': 'hams',
  deadlift: 'erectors',
  'overhead-press': 'frontDelts', 'db-shoulder-press': 'frontDelts', 'arnold-press': 'frontDelts',
  'lateral-raise': 'sideDelts', 'cable-lateral-raise': 'sideDelts', 'upright-row': 'sideDelts',
  'face-pull': 'rearDelts', 'db-rear-delt-fly': 'rearDelts',
  'barbell-row': 'rhomboids', 'low-cable-row': 'rhomboids', 'one-arm-db-row': 'rhomboids',
  'barbell-shrug': 'traps', 'db-shrug': 'traps',
  'standing-calf-raise': 'gastrocnemius', 'single-leg-calf-raise': 'gastrocnemius', 'calf-press': 'gastrocnemius',
  'seated-calf-raise': 'soleus',
  'ab-wheel': 'abs', 'cable-crunch': 'abs', 'hanging-leg-raise': 'abs',
  'db-side-bend': 'obliques', 'russian-twist': 'obliques', 'oblique-crunch': 'obliques',
}

/** The site's alternatives for an exercise: the other exercises of its main muscle. */
export function spartanAlternatives(id: string): string[] {
  const muscle = SPARTAN_MUSCLE[id]
  return muscle ? SPARTAN_SWAPS[muscle].filter((candidate) => candidate !== id) : []
}

/** An explicit setup filters choices; omitting it lets users browse all equipment. */
/** Lift's family of the exercise first, then the site's alternatives for its main muscle. */
export function alternativesFor(id: string, setup?: TrainingSetup) {
  if (!LIBRARY[id]) return []
  const families = FAMILIES.filter(family => family.includes(id))
  const candidates = [...(families.length ? families.flat() : LIBRARY[id].alternatives), ...spartanAlternatives(id)]
  return [...new Set(candidates)].filter(candidate => candidate !== id && LIBRARY[candidate] && (!setup || doableAt(candidate, setup)))
    .map(candidate => LIBRARY[candidate])
}

/** Gym equipment other than a plate-loaded or selectorized machine. */
const GYM_KIT: Record<string, 'barbell' | 'smith' | 'cable' | 'dips' | 'bench45' | 'romanChair' | 'abWheel'> = {
  'ez-curl': 'barbell', 'romanian-deadlift': 'barbell', 'glute-bridge': 'barbell', 'hip-thrust': 'barbell',
  'barbell-shrug': 'barbell', 'upright-row': 'barbell', 'skull-crusher': 'barbell', 'ab-wheel': 'abWheel',
  'bench-press': 'barbell', 'incline-bench-press': 'barbell', 'close-grip-bench-press': 'barbell', 'barbell-squat': 'barbell', 'barbell-curl': 'barbell', 'overhead-press': 'barbell', 'barbell-row': 'barbell', 'deadlift': 'barbell',
  'smith-squat': 'smith', 'smith-hip-thrust': 'smith',
  'cable-fly': 'cable', 'lat-pulldown': 'cable', 'low-cable-row': 'cable', 'cable-pullover': 'cable', 'single-arm-pulldown': 'cable',
  'face-pull': 'cable', 'cable-lateral-raise': 'cable', 'triceps-overhead-rope': 'cable', 'triceps-rope': 'cable', 'cable-crunch': 'cable',
  dips: 'dips', 'back-extension-45': 'bench45', 'roman-chair-abs': 'romanChair',
}

export function alternativeEquipment(id: string): string {
  const exercise = LIBRARY[id]
  if (!exercise) return ''
  if (!exercise.requires) {
    switch (GYM_KIT[id]) {
      case 'barbell': return L('Barre', 'Barbell')
      case 'smith': return L('Barre guidée (Smith)', 'Smith machine')
      case 'cable': return L('Poulie', 'Cable')
      case 'dips': return L('Barres parallèles', 'Dip bars')
      case 'bench45': return L('Banc à 45°', '45° bench')
      case 'romanChair': return L('Chaise romaine', 'Roman chair')
      case 'abWheel': return L('Roue abdominale', 'Ab wheel')
      default: return L('Machine', 'Machine')
    }
  }
  const labels = {
    dumbbells: L('Haltères', 'Dumbbells'), bench: L('Banc', 'Bench'),
    bands: L('Élastique', 'Band'), pullupBar: L('Barre de traction', 'Pull-up bar'),
  }
  return exercise.requires.length ? exercise.requires.map(item => labels[item]).join(' · ') : L('Poids du corps', 'Bodyweight')
}
