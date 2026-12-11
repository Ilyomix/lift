import { EffortGuidance, EffortReport, reserveLabel } from '../components/EffortGuidance'
import { effortTarget, prescribedSets, recordedRir } from '../lib/effort'
import { exerciseContextReason, workoutsBefore } from '../lib/comparability'
import { currentExerciseIndex, deferredFocus, hasPendingSets } from '../lib/activeExercise'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowDown, ArrowDownLeft, ArrowUp, ArrowUpRight, CalendarClock, Check, Equal, ChevronDown, ChevronLeft, ChevronRight, CircleCheck, Dumbbell, Ellipsis, Footprints, HeartPulse, Hourglass, House, Info, Link as LinkIcon, List, ListEnd, MapPin, Pencil, PersonStanding, Play, Plus, Replace, SkipForward, Timer, Trash, TriangleAlert, Undo2, X,
} from 'lucide-react'
import { unlockAudio } from '../lib/alerts'
import { capitalize, fmtDate, mondayOf, todayISO } from '../lib/date'
import { bodyweightLabel, fmtClock, fmtLoad, fmtNum, fmtRest, parseNumber, plural, unitLabel as loadUnitLabel } from '../lib/format'
import { gymName, gymOf, HOME_GYM, isGymBound, placeName } from '../lib/gyms'
import { L, lang } from '../lib/i18n'
import { sessionExercises } from '../lib/exerciseReplacement'
import { alternativesFor } from '../lib/exerciseAlternatives'
import { postponedFor, postponedReason, POSTPONED_REASONS, withPostponed } from '../lib/postponed'
import { infoFor, LIBRARY } from '../lib/library'
import { localizeGymName } from '../lib/localize'
import { activeSheets, contextAt, daysFactor, GOAL_DATE, inRotation, nextInRotation, prescribeSession, projectSessions, PROGRAM_START, ROTATION, sessionMinutes, takesLest, templateSets, TYPE_META, WEEK_DAYS, weekShape } from '../lib/program'
import { navigate } from '../lib/router'
import { useStore } from '../lib/store'
import {
  changeLabel, changesOf, changeState, cleanOf, doneSets, heldByEffort, knownLoads, lastFinished, loadDecision, loadOutcome, PLATEAU_SESSIONS, previousPerformance, progressionFor, sessionDurationMin, sessionEffort, sessionPace,
  sessionNotes, sessionSetCount, setsSummary, toppedOut, type AutoChange,
} from '../lib/training'
import type { PostponedExercise, SetFlag, Unit, Workout, WorkoutExercise, WorkoutType } from '../lib/types'
import { DemoFrames, ExerciseSheet } from '../components/ExerciseSheet'
import { ExerciseAlternatives } from '../components/ExerciseAlternatives'
import { GymSheet } from '../components/GymSheet'
import { workoutArt } from '../components/SportArt'
import { WeekScheduleSheet } from '../components/WeekScheduleSheet'
import { useSessionStart } from '../components/useSessionStart'
import { RecordTag, StatusTag } from '../components/Status'
import {
  Button, Card, cx, DateInput, Disclosure, Empty, Header, IconButton, inputClass, ProgressBar, Screen, Section, SectionHeading, Segmented, Sheet, Tag,
} from '../components/ui'

// ───────────────────────── Entry ─────────────────────────

const workoutIcons: Record<WorkoutType, typeof Dumbbell> = {
  PUSH: ArrowUpRight, PULL: ArrowDownLeft, LEGS: PersonStanding,
  CHEST_4: ArrowUpRight, BACK_4: ArrowDownLeft, LEGS_4: PersonStanding, ARMS_4: Dumbbell,
  CHEST_5: ArrowUpRight, BACK_5: ArrowDownLeft, SHOULDERS_5: ArrowUp, LEGS_5: PersonStanding, MIXED_5: Dumbbell,
  FULL: HeartPulse,
  UPPER: Dumbbell, LOWER: Footprints,
}

export function SessionScreen() {
  const active = useStore((s) => !!s.state.activeWorkout)
  return active ? <ActiveSession /> : <SessionPreview />
}

// ───────────────────────── Preview ─────────────────────────

function SessionPreview() {
  const state = useStore((s) => s.state)
  const { start, confirmation } = useSessionStart(() => window.scrollTo({ top: 0 }))
  const today = todayISO()
  const planned = useMemo(() => projectSessions(state, GOAL_DATE, today), [state, today])
  const [type, setType] = useState<WorkoutType>(planned[0]?.type ?? state.nextWorkoutType)
  const [sheet, setSheet] = useState<number | null>(null)
  const [gymOpen, setGymOpen] = useState(false)
  const date = today < PROGRAM_START ? PROGRAM_START : today
  const ctx = contextAt(date)
  const tpl = state.templates[type]
  const own = sessionExercises(state, type)
  // Exercises moved from an earlier workout join whichever workout comes next.
  const carried = postponedFor(state, today, own)
  const exercises = [...own, ...carried.map((c) => c.exercise)]
  const rx = prescribeSession(exercises, date, state.reentry, state.gymId, state.workouts)
  const totalSets = rx.reduce((a, p) => a + p.sets, 0)
  const ownSets = rx.slice(0, own.length).reduce((a, p) => a + p.sets, 0)
  const sheetSets = tpl.exercises.reduce((a, e) => a + e.target.sets, 0)
  // The reason is given when it is the case: with two days, or sheets the ceiling cuts into, the week holds clearly less than the plan.
  const keepsWeek = weekShape(templateSets(state.templates)).share >= 0.95
  // The lifter's own pace once five sessions are known, the report's lengths until then.
  const minutes = sessionMinutes(type, totalSets, sessionPace(state.workouts, type))
  const isNext = type === (planned[0]?.type ?? state.nextWorkoutType)

  const begin = () => {
    start(type)
  }
  const dropMoved = (item: PostponedExercise) => {
    const { dropPostponed, notify, update } = useStore.getState()
    setSheet(null)
    dropPostponed(item.exercise.exerciseId)
    notify(L(`Retiré de la prochaine séance : ${item.exercise.name}.`, `Removed from the next workout: ${item.exercise.name}.`), 'default', {
      label: L('Annuler', 'Undo'),
      run: () => update((s) => withPostponed(s, [...(s.postponed ?? []).filter((other) => other.exercise.exerciseId !== item.exercise.exerciseId), item])),
    })
  }

  return (
    <Screen>
      <Header
        eyebrow={`${TYPE_META[type].fr}${today < PROGRAM_START ? ` · ${L('Séance d’essai', 'Trial workout')}` : ''}`}
        art={workoutArt[type]}
        title={TYPE_META[type].label}
        sub={`${plural(exercises.length, L('exercice', 'exercise'), L('exercices', 'exercises'))} · ${plural(totalSets, L('série', 'set'), L('séries', 'sets'))} · ~${minutes} min`}
        right={<GymChip id={state.gymId} onClick={() => setGymOpen(true)} />}
      />
      <Segmented label={L('Type de séance', 'Workout type')} layout="scroll" value={type} onChange={value => { setType(value); setSheet(null) }} options={activeSheets().map((t) => {
        const Icon = workoutIcons[t]
        return { value: t, label: TYPE_META[t].label, icon: <Icon size={16} aria-hidden /> }
      })} />

      <div className="mt-5 flex flex-wrap items-center gap-2">
        <Tag tone="outline">{ctx.before ? L('Bloc 1 · S1', 'Block 1 · W1') : ctx.title}</Tag>
        <span className="text-[13px] text-text-2">{ctx.effortDetail}</span>
      </div>
      {state.reentry && <p className="mt-2 text-[13px] text-text-2">{L(`${state.reentry.label} : ${state.reentry.advice}`, `${state.reentry.label}: ${state.reentry.advice}`)}</p>}
      {daysFactor() > 1 && ownSets > sheetSets && (
        <p className="mt-2 text-[13px] leading-[1.45] text-text-2">
          {L(
            `${plural(WEEK_DAYS, 'séance', 'séances')} par semaine : la séance contient plus de séries que le programme de base${keepsWeek ? ', pour garder le volume de la semaine' : ''}.`,
            `${plural(WEEK_DAYS, 'workout', 'workouts')} a week: this workout has more sets than the base program${keepsWeek ? ', to keep the weekly volume' : ''}.`,
          )}
        </p>
      )}
      {!isNext && (ROTATION.includes(type)
        ? <p className="mt-2 text-[13px] text-muted">{L(`La rotation reprendra après cette séance : ${TYPE_META[type].label} → ${TYPE_META[nextInRotation(type)].label}.`, `The rotation resumes after this workout: ${TYPE_META[type].label} → ${TYPE_META[nextInRotation(type)].label}.`)}</p>
        : <p className="mt-2 text-[13px] text-muted">{L(`Séance en plus : la rotation ne bouge pas, ${TYPE_META[inRotation(state.nextWorkoutType)].label} reste la prochaine.`, `Extra workout: the rotation stays put, ${TYPE_META[inRotation(state.nextWorkoutType)].label} is still next.`)}</p>)}

      <ol className="mt-5 divide-y divide-line rounded-[12px] border border-line bg-surface">
        {exercises.map((e, i) => {
          const moved: PostponedExercise | undefined = carried[i - own.length]?.item
          return <li key={`${e.exerciseId}-${i}`} className="flex items-center">
            <button type="button" onClick={() => setSheet(i)} className="pressable flex min-w-0 flex-1 items-center gap-3 px-4 py-3.5 text-left hover:bg-surface-2">
              <span className="w-6 shrink-0 text-[12px] font-semibold text-muted tnum">{String(i + 1).padStart(2, '0')}</span>
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] leading-5 font-medium">{e.name}</span>
                <span className="mt-0.5 block text-[13px] text-text-2 tnum">
                  {rx[i].sets} × {rx[i].minReps}–{rx[i].maxReps} · {reserveLabel(rx[i].rir)} · {rx[i].weight === null && e.unit !== 'PDC' ? (isGymBound(e) && state.gymId !== HOME_GYM ? L('première fois ici', 'first time here') : L('charge à trouver', 'find your load')) : <span className="whitespace-nowrap">{fmtLoad(rx[i].weight, e.unit)}</span>}
                </span>
                {e.supersetWithNext && <span className="mt-1 inline-flex items-center gap-1 text-[12px] font-medium text-signal-text"><LinkIcon size={12} aria-hidden /> {L('À enchaîner avec l’exercice suivant', 'Follow immediately with the next exercise')}</span>}
                {!moved && e.exerciseId !== tpl.exercises[i]?.exerciseId && <span className="mt-1 block text-[12px] font-medium text-signal-text">{L('Alternative pour cette séance', 'Alternative for this workout')}</span>}
                {moved && <span className="mt-1 block text-[12px] font-medium text-signal-text">{L(`Reporté de ${TYPE_META[moved.fromType].label} (${fmtDate(moved.fromDate)})`, `Moved from ${TYPE_META[moved.fromType].label} (${fmtDate(moved.fromDate)})`)}</span>}
              </span>
              <Info size={18} className="shrink-0 text-muted" aria-hidden />
            </button>
            {moved && <IconButton label={L(`Ne pas ajouter ${e.name} à cette séance`, `Don’t add ${e.name} to this workout`)} className="mr-2" onClick={() => dropMoved(moved)}><X size={18} /></IconButton>}
          </li>
        })}
      </ol>
      {carried.length > 0 && <p className="mt-2 text-[12px] leading-[1.45] text-muted">{L('Les exercices reportés s’ajoutent à la fin de ta prochaine séance, quel que soit son type.', 'Moved exercises join the end of your next workout, whatever its type.')}</p>}

      <div className="sticky bottom-[calc(66px+env(safe-area-inset-bottom))] z-20 mt-6">
        <Button variant="primary" size="lg" full icon={<Play size={18} aria-hidden />} onClick={begin}>
          {L('Commencer', 'Start')} {TYPE_META[type].label}
        </Button>
      </div>

      {sheet !== null && exercises[sheet] && <ExerciseSheet key={`${type}-${sheet}-${exercises[sheet].exerciseId}`} exerciseId={exercises[sheet].exerciseId} open onClose={() => setSheet(null)} prescription={rx[sheet]} replacement={sheet < tpl.exercises.length ? { kind: 'planned', type, index: sheet } : undefined} />}
      {gymOpen && <GymSheet onClose={() => setGymOpen(false)} />}
      {confirmation}
    </Screen>
  )
}

function GymChip({ id, onClick }: { id: string | undefined; onClick: () => void }) {
  const name = useStore((s) => placeName(s.state, id))
  return (
    <button type="button" onClick={onClick} className="pressable inline-flex min-h-11 min-w-0 max-w-full items-center gap-1 rounded-full border border-line-strong px-2 text-[13px] font-semibold text-text-2 hover:text-text" aria-label={L(`Changer le lieu de la séance. Lieu actuel : ${name}`, `Change workout location. Current location: ${name}`)}>
      <MapPin size={14} className="shrink-0" aria-hidden />
      <span className="min-w-0 truncate">{name}</span>
      <ChevronDown size={14} className="shrink-0 text-muted" aria-hidden />
    </button>
  )
}

// ───────────────────────── Active session ─────────────────────────

function useElapsed(startedAt: string): number | null {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [])
  const s = (now - new Date(startedAt).getTime()) / 1000
  return s >= 0 && s < 5 * 3600 ? s : null
}

function ActiveSession() {
  const a = useStore((s) => s.state.activeWorkout)!
  const { finishSession, discardSession, setSessionField, focusExercise } = useStore.getState()
  // No clock on a finished session reopened to be corrected: nothing is being timed.
  const running = useElapsed(a.startedAt)
  const elapsed = a.reopened ? null : running
  const [menu, setMenu] = useState(false)
  const [gymOpen, setGymOpen] = useState(false)
  const [confirmFinish, setConfirmFinish] = useState(false)
  const [confirmDiscard, setConfirmDiscard] = useState(false)
  const [exercisePicker, setExercisePicker] = useState(false)
  // Reviewing completed work must not change the exercise announced by Live Activity.
  const [reviewIndex, setReviewIndex] = useState<number | null>(null)
  const ctx = contextAt(a.date)
  const total = a.exercises.filter((e) => !e.skipped).reduce((n, e) => n + e.sets.length, 0)
  const done = a.exercises.filter((e) => !e.skipped).reduce((n, e) => n + doneSets(e).length, 0)
  const pending = total - done
  const logged = a.exercises.reduce((n, e) => n + doneSets(e).length, 0)
  const current = currentExerciseIndex(a)
  const displayed = reviewIndex ?? current
  const displayedExercise = a.exercises[displayed]

  useEffect(() => {
    if (reviewIndex !== null && hasPendingSets(a.exercises[reviewIndex])) {
      focusExercise(reviewIndex)
      setReviewIndex(null)
    }
  }, [reviewIndex, a.exercises, focusExercise])

  const chooseExercise = (index: number) => {
    if (!a.exercises[index]) return
    if (hasPendingSets(a.exercises[index])) {
      focusExercise(index)
      setReviewIndex(null)
    } else setReviewIndex(index)
    setExercisePicker(false)
  }

  // The active card follows the same focus as rest and Live Activity, including supersets.
  const cardSlot = useRef<HTMLDivElement>(null)
  const prev = useRef(displayed)
  useEffect(() => {
    if (displayed !== prev.current) {
      const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      cardSlot.current?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' })
    }
    prev.current = displayed
  }, [displayed])

  const showSets = () => {
    const sets = cardSlot.current?.querySelector<HTMLElement>(`#sets-${displayed}`)
    if (!sets) return
    sets.focus({ preventScroll: true })
    sets.scrollIntoView({ behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' })
  }

  const finish = () => {
    const id = finishSession()
    if (id) navigate('seance/bilan', { replace: true })
  }
  return (
    <Screen className="pb-[calc(170px+env(safe-area-inset-bottom))]">
      <Header
        eyebrow={`${ctx.title} · ${fmtDate(a.date)}`}
        art={workoutArt[a.type]}
        title={TYPE_META[a.type].label}
        right={
          <div className="flex min-w-0 items-center gap-1">
            <GymChip id={a.gymId} onClick={() => setGymOpen(true)} />
            <IconButton label={L('Options de la séance', 'Workout options')} onClick={() => setMenu(true)}><Ellipsis size={20} /></IconButton>
          </div>
        }
      />

      {/* Focus bar: stays on top while scrolling, opaque (nothing blurs under it). */}
      <div className="sticky top-[var(--top-bar)] z-30 -mx-4 border-b border-line bg-bg px-4 pt-2 pb-3">
        <div className="mb-2 flex items-center justify-between gap-3 text-[12px] text-text-2">
          <span className="tnum">{done}/{total} {L('séries validées', 'sets logged')}</span>
          {elapsed !== null && <span className="inline-flex shrink-0 items-center gap-1.5" aria-label={L(`Durée de la séance : ${fmtClock(elapsed)}`, `Workout duration: ${fmtClock(elapsed)}`)}>
            <Timer size={13} className="text-muted" aria-hidden />
            <span className="seg seg-ghost text-[13px] leading-none text-text tnum" data-ghost={fmtClock(elapsed).replace(/\d/g, '8')} aria-hidden>{fmtClock(elapsed)}</span>
          </span>}
        </div>
        <div role="group" aria-label={L('Actions de l’exercice', 'Exercise actions')} className="flex items-center gap-1.5">
          <Button variant="outline" size="sm" icon={<List size={16} aria-hidden />} onClick={() => setExercisePicker(true)} aria-label={L('Choisir un exercice', 'Choose an exercise')} aria-haspopup="dialog">
            {L('Exercices', 'Exercises')}
          </Button>
          <Button variant="soft" size="sm" className="flex-1" icon={<List size={16} aria-hidden />} disabled={!displayedExercise || displayedExercise.skipped} onClick={showSets} aria-controls={displayedExercise && !displayedExercise.skipped ? `sets-${displayed}` : undefined}>
            {displayedExercise && hasPendingSets(displayedExercise) ? L('Saisir les séries', 'Log sets') : L('Voir les séries', 'Review sets')}
            <ArrowDown size={16} aria-hidden />
          </Button>
        </div>
        <ProgressBar className="mt-3" value={total ? done / total : 0} label={L('Séries validées', 'Sets logged')} />
      </div>

      {a.reopened && (
        <p className="mt-3 flex gap-2 text-[13px] leading-[1.45] text-text-2">
          <Pencil size={14} className="mt-0.5 shrink-0 text-signal-text" aria-hidden />
          {L('Correction d’une séance terminée : ouvre un exercice, corrige ses séries, puis termine. Les comparaisons et les charges sont recalculées.', 'Editing a completed workout: open an exercise, edit its sets, then finish the workout. Comparisons and loads are recalculated.')}
        </p>
      )}

      {(a.deload || a.reentry) && (
        <p className="mt-3 text-[13px] leading-[1.45] text-text-2">
          {a.deload ? L('Semaine allégée : moitié des séries, charges −10 %, 3–4 répétitions en réserve.', 'Deload week: half the sets, loads −10%, 3–4 reps in reserve.') : L(`${a.reentry!.label} : ${a.reentry!.advice}`, `${a.reentry!.label}: ${a.reentry!.advice}`)}
        </p>
      )}

      <div ref={cardSlot} className="mt-4 scroll-mt-[calc(var(--top-bar)+132px)]">
        {/* Keep sheet hosts mounted while cards change, so dismissals can finish. */}
        {a.exercises.map((ex, i) => (
          <div key={i} hidden={i !== displayed}>
            <ExerciseLogger index={i} ex={ex} nextName={a.exercises[i + 1]?.name} current={i === current} displayed={i === displayed} gymId={gymOf(a)} />
          </div>
        ))}
        {displayed < 0 && <Card className="p-5 text-center">
          <h2 className="text-[18px] font-semibold">{L('Toutes les séries sont faites', 'All sets done')}</h2>
          <p className="mt-2 text-[13px] leading-5 text-text-2">{L('Termine ta séance pour voir ton bilan, ou sélectionne un exercice pour corriger une série.', 'Finish your workout to see your summary, or select an exercise to edit a set.')}</p>
        </Card>}
      </div>

      <div role="group" aria-label={L('Parcourir les exercices', 'Browse exercises')} className="mt-3 grid grid-cols-2 gap-2">
        <Button variant="outline" size="sm" icon={<ChevronLeft size={16} aria-hidden />} aria-label={L('Exercice précédent', 'Previous exercise')} disabled={displayed === 0 || !a.exercises.length} onClick={() => chooseExercise(displayed < 0 ? a.exercises.length - 1 : displayed - 1)}>{L('Précédent', 'Previous')}</Button>
        <Button variant="outline" size="sm" aria-label={L('Exercice suivant', 'Next exercise')} disabled={displayed < 0 || displayed >= a.exercises.length - 1} onClick={() => chooseExercise(displayed + 1)}>{L('Suivant', 'Next')}<ChevronRight size={16} aria-hidden /></Button>
      </div>

      <Button variant={pending > 0 ? 'outline' : 'primary'} size="lg" full className="mt-5" icon={<CircleCheck size={18} aria-hidden />} onClick={() => (pending > 0 ? setConfirmFinish(true) : finish())}>
        {L('Terminer la séance', 'Finish workout')}
      </Button>
      <p className="mt-2 text-center text-[12px] text-muted">{pending > 0 ? `${plural(pending, L('série restante', 'set left'), L('séries restantes', 'sets left'))}` : L('Toutes les séries sont validées.', 'All sets are logged.')}</p>

      <Sheet icon={<Dumbbell />} open={exercisePicker} onClose={() => setExercisePicker(false)} title={L('Exercices de la séance', 'Workout exercises')}>
        <ol className="divide-y divide-line">
          {a.exercises.map((ex, i) => <li key={`${ex.exerciseId}-${i}`}>
            <button type="button" onClick={() => chooseExercise(i)} aria-current={i === displayed ? 'step' : undefined} className="pressable flex min-h-14 w-full items-center gap-3 py-3 text-left">
              <span className={cx('w-6 shrink-0 text-center text-[12px] font-semibold tnum', i === current ? 'text-signal-text' : 'text-muted')}>{!ex.skipped && !hasPendingSets(ex) ? <Check size={18} aria-hidden /> : String(i + 1).padStart(2, '0')}</span>
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-medium">{ex.name}</span>
                <span className="mt-0.5 block text-[12px] text-text-2">{ex.skipped ? (movedOn(ex.skipReason) ? postponedReason() : L('Non réalisé', 'Not done')) : L(`${doneSets(ex).length}/${ex.sets.length} séries validées`, `${doneSets(ex).length}/${ex.sets.length} sets logged`)}</span>
              </span>
              <ChevronRight size={16} className="shrink-0 text-muted" aria-hidden />
            </button>
          </li>)}
        </ol>
      </Sheet>

      <Sheet icon={<Dumbbell />} open={menu} onClose={() => setMenu(false)} title={L('Séance', 'Workout')}>
        <p className="mb-1.5 text-[13px] font-medium text-text-2">{L('Date de la séance', 'Workout date')}</p>
        <DateInput label={L('Date de la séance', 'Workout date')} value={a.date} max={todayISO()} onChange={(v) => v && setSessionField({ date: v })} />
        <label className="mt-5 block">
          <span className="mb-1.5 block text-[13px] font-medium text-text-2">{L('Notes de séance', 'Workout notes')}</span>
          <textarea className={cx(inputClass, 'h-24 resize-none py-2.5')} placeholder={L('Sensations, sommeil, machine différente…', 'How you felt, sleep, different machine…')} value={a.notes} onChange={(e) => setSessionField({ notes: e.target.value })} />
        </label>
        <div className="mt-5">
          <Button variant="danger" full icon={<Trash size={16} aria-hidden />} closeSheet onClick={() => { setMenu(false); if (!a.reopened && logged > 0) setConfirmDiscard(true); else discardSession() }}>
            {a.reopened ? L('Annuler la correction', 'Cancel the correction') : L('Abandonner la séance', 'Discard workout')}
          </Button>
          <p className="mt-2 text-[12px] text-muted">{a.reopened ? L('La séance reste telle qu’elle était enregistrée.', 'The saved workout stays unchanged.') : L('Les séries saisies seront perdues. La rotation ne change pas.', 'The sets you logged will be lost. The rotation doesn’t change.')}</p>
        </div>
      </Sheet>
      {gymOpen && <GymSheet session onClose={() => setGymOpen(false)} />}

      <Sheet
        open={confirmFinish}
        onClose={() => setConfirmFinish(false)}
        icon={<CircleCheck />}
        title={L('Terminer maintenant ?', 'Finish now?')}
        footer={
          <div className="flex gap-2">
            <Button variant="outline" size="lg" className="flex-1" icon={<Play size={18} aria-hidden />} closeSheet onClick={() => setConfirmFinish(false)}>{L('Continuer', 'Keep going')}</Button>
            <Button variant="primary" size="lg" className="flex-1" icon={<CircleCheck size={18} aria-hidden />} closeSheet onClick={() => { setConfirmFinish(false); finish() }}>{L('Terminer', 'Finish')}</Button>
          </div>
        }
      >
        <p className="text-[15px] leading-[1.5] text-text-2">
          {L(
            `${plural(pending, 'série n’est pas validée', 'séries ne sont pas validées')} : ${pending > 1 ? 'elles seront ignorées' : 'elle sera ignorée'}. Les exercices sans série validée comptent comme non réalisés.`,
            `${plural(pending, 'set isn’t logged', 'sets aren’t logged')}: ${pending > 1 ? 'they’ll be ignored' : 'it’ll be ignored'}. Exercises with no logged set count as not done.`,
          )}
        </p>
      </Sheet>

      <Sheet
        open={confirmDiscard}
        onClose={() => setConfirmDiscard(false)}
        icon={<Trash />}
        title={L('Abandonner la séance ?', 'Discard workout?')}
        footer={
          <div className="flex gap-2">
            <Button variant="outline" size="lg" className="flex-1" icon={<Play size={18} aria-hidden />} closeSheet onClick={() => setConfirmDiscard(false)}>{L('Continuer', 'Keep going')}</Button>
            <Button variant="danger" size="lg" className="flex-1" icon={<Trash size={18} aria-hidden />} closeSheet onClick={() => { setConfirmDiscard(false); discardSession() }}>{L('Abandonner', 'Discard')}</Button>
          </div>
        }
      >
        <p className="text-[15px] leading-[1.5] text-text-2">
          {L(
            `${plural(logged, 'série validée sera perdue', 'séries validées seront perdues')}. La rotation ne change pas.`,
            `${plural(logged, 'logged set will be lost', 'logged sets will be lost')}. The rotation doesn’t change.`,
          )}
        </p>
      </Sheet>
    </Screen>
  )
}

// ───────────────────────── Exercise logger ─────────────────────────

/** Re-entry labels (« Reprise après 10 j », « Remise en route (25 j) », « Return after… », « Restart… »): already shown above the exercises. */
const REENTRY_NOTE_PREFIXES = ['Reprise', 'Remise', 'Return', 'Restart']
const isReentryNote = (n: string) => REENTRY_NOTE_PREFIXES.some((x) => n.startsWith(x))

// Keep labels and every set in the same compact columns, including on phones.
const setColumns = 'grid grid-cols-[44px_minmax(0,1.1fr)_minmax(0,0.8fr)_52px_44px] items-center gap-1 min-[400px]:grid-cols-[44px_minmax(0,1.1fr)_minmax(0,0.8fr)_60px_44px] min-[400px]:gap-1.5'

/** The skip reasons stored by « Passer cet exercice » and a move to the next workout, shown in the current language; other reasons are left as typed. */
const movedOn = (r: string | undefined) => !!r && (POSTPONED_REASONS as readonly string[]).includes(r)
const skipReasonLabel = (r: string) => (r === 'Passé' || r === 'Skipped' ? L('Passé', 'Skipped') : movedOn(r) ? postponedReason() : r)

function ExerciseLogger({ index, ex, nextName, current, displayed, gymId }: { index: number; ex: WorkoutExercise; nextName?: string; current: boolean; displayed: boolean; gymId: string }) {
  const workouts = useStore((s) => s.state.workouts)
  const autoLoad = useStore((s) => s.state.prefs.autoLoad)
  const { addSet, removeSet, skipExercise, setExerciseField, undoHint, focusExercise } = useStore.getState()
  const [info, setInfo] = useState(false)
  const [menu, setMenu] = useState(false)
  const [taken, setTaken] = useState(false)
  const atHome = useStore((s) => s.state.settings.setup?.place === 'home')
  const reopened = useStore((s) => !!s.state.activeWorkout?.reopened)
  const machineTaken = useMachineTaken(index, ex)
  const exerciseInfo = infoFor(ex.exerciseId, { name: ex.name })
  const bound = isGymBound(ex)
  // Prefer the same split and rep range, so a reminder is compared with its own reference.
  const { minReps, maxReps } = ex.target
  // (A session reopened to be corrected is still in the history: it is not its own reference.)
  const self = useStore((s) => s.state.activeWorkout?.id)
  const workoutType = useStore((s) => s.state.activeWorkout?.type)
  const workoutDate = useStore((s) => s.state.activeWorkout?.date)
  const earlier = useMemo(() => self && workoutDate ? workoutsBefore(workouts, { id: self, date: workoutDate }) : [], [workouts, self, workoutDate])
  const prevPerf = useMemo(() => previousPerformance(earlier, ex.exerciseId, self, bound ? gymId : undefined, { minReps, maxReps }, workoutType), [earlier, ex.exerciseId, self, bound, gymId, minReps, maxReps, workoutType])
  const prev = prevPerf?.exercise ?? null
  const prevDate = prevPerf?.workout.date ?? null
  const p = ex.prescription
  const target = p?.weight ?? ex.target.weight
  const prevSets = prev ? doneSets(prev) : []
  // "To beat" counts the reps of the whole exercise: it only means something with as many sets as last time.
  const sameLoad = !!prev && !exerciseContextReason(ex, prev) && effortTarget(ex) === effortTarget(prev) && prevSets.length > 0 && prevSets.length === ex.sets.length && prevSets.every((s) => s.weight === target)
  const prevClean = prevSets.reduce((a, s) => a + cleanOf(s), 0)
  const allDone = ex.sets.length > 0 && ex.sets.every((s) => s.completed)
  // The next load is one the equipment has: the loads already used on it, today's included.
  const known = useMemo(() => knownLoads([...earlier, { exercises: [ex], gymId }], ex.exerciseId, bound ? gymId : undefined, ex), [earlier, ex, bound, gymId])
  // Announced as it will be applied: a heavier load held during the session can beat the standard step.
  const next = allDone && progressionFor(ex, known) ? loadDecision(ex, known) : null
  const validated = next?.kind === 'up' && { text: <><span className="whitespace-nowrap">{fmtLoad(next.weight, ex.unit)}</span> {L('la prochaine fois', 'next time')}</> }
  const noLoadLeft = allDone && toppedOut(ex)
  const lest = takesLest(ex)
  const unitLabel = ex.unit === 'kg/main' ? L('kg/main', 'kg/hand') : ex.unit === 'PDC' ? (lest ? L('Lest', '+ kg') : L('Charge', 'Load')) : 'kg'
  // Pain is about the exercise, whatever the range: the last time it was done at all.
  const hurtLastTime = useMemo(() => !!previousPerformance(earlier, ex.exerciseId, self, bound ? gymId : undefined)?.exercise.sets.some((s) => s.completed && s.flags.includes('pain')), [earlier, ex.exerciseId, self, bound, gymId])
  const currentSet = current ? ex.sets.findIndex((s) => !s.completed) : -1

  if (ex.skipped) {
    return (
      <Card id={`exercise-${index}`} className="flex scroll-mt-[calc(var(--top-bar)+96px)] items-center gap-3 p-4 opacity-70">
        <span className="w-6 text-[12px] font-semibold text-muted tnum">{String(index + 1).padStart(2, '0')}</span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-medium line-through decoration-muted">{ex.name}</p>
          <p className="text-[12px] text-muted">{L('Non réalisé', 'Not done')}{ex.skipReason ? ` · ${skipReasonLabel(ex.skipReason)}` : ''}</p>
        </div>
        <Button size="sm" variant="soft" icon={<Undo2 size={16} aria-hidden />} onClick={() => skipExercise(index, false)}>{L('Reprendre', 'Restore')}</Button>
      </Card>
    )
  }

  const movement = displayed && <div className={cx('grid items-center gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]', prevSets.length > 0 ? 'pt-1' : 'px-4 pt-3 pb-4')}>
    <DemoFrames key={ex.exerciseId} id={ex.exerciseId} name={ex.name} compact className="mx-auto w-full max-w-[320px]" />
    {(exerciseInfo.cues.length > 0 || ex.technique) && <section aria-labelledby={`technique-${index}`}>
      <h4 id={`technique-${index}`} className="text-[14px] font-semibold">{L('Technique', 'Technique')}</h4>
      {exerciseInfo.cues.length > 0 && <ol className="mt-2 list-decimal space-y-1.5 pl-4 text-[13px] leading-5 text-text-2 marker:font-semibold marker:text-signal-text">
        {exerciseInfo.cues.map((cue, cueIndex) => <li key={cueIndex} className="pl-1">{cue}</li>)}
      </ol>}
      {ex.technique && <p className="mt-2 text-[13px] leading-5 text-text">{ex.technique}</p>}
    </section>}
  </div>

  return (
    <Card
      as="article"
      id={`exercise-${index}`}
      onFocusCapture={() => focusExercise(index)}
      onClickCapture={() => focusExercise(index)}
      className={cx('scroll-mt-[calc(var(--top-bar)+96px)] overflow-hidden transition-[border-color,box-shadow]', current ? 'border-signal shadow-[0_0_0_1px_var(--signal)]' : allDone ? 'border-line-strong' : '')}
    >
      <div className="flex items-start gap-3 px-4 pt-4">
        <span className={cx('mt-[3px] w-6 shrink-0 text-[12px] font-semibold tnum', current ? 'text-signal-text' : 'text-muted')}>{String(index + 1).padStart(2, '0')}</span>
        <div className="min-w-0 flex-1">
          <h3 className="text-[17px] leading-[1.25] font-semibold tracking-[-0.015em]">{ex.name}</h3>
          <p className="mt-0.5 text-[13px] text-text-2">{ex.muscle}{ex.replacement ? L(` · remplace ${LIBRARY[ex.replacement.fromId]?.name ?? ex.replacement.fromName}`, ` · replaces ${LIBRARY[ex.replacement.fromId]?.name ?? ex.replacement.fromName}`) : ''}</p>
          {ex.postponedFrom && TYPE_META[ex.postponedFrom.type] && <p className="mt-0.5 text-[12px] font-medium text-signal-text">{L(`Reporté de ${TYPE_META[ex.postponedFrom.type].label} (${fmtDate(ex.postponedFrom.date)})`, `Moved from ${TYPE_META[ex.postponedFrom.type].label} (${fmtDate(ex.postponedFrom.date)})`)}</p>}
        </div>
        <IconButton label={L(`Détails de l’exercice : ${ex.name}`, `Exercise details: ${ex.name}`)} onClick={() => setInfo(true)} className="-mt-1.5 -mr-1"><Info size={19} /></IconButton>
        <IconButton label={L(`Options : ${ex.name}`, `Options: ${ex.name}`)} onClick={() => setMenu(true)} aria-haspopup="dialog" className="-mt-1.5 -mr-2"><Ellipsis size={19} /></IconButton>
      </div>

      <div className="flex flex-wrap items-center gap-x-1.5 px-4 pt-2">
        <Tag tone={current ? 'signal' : 'ink'}>{(p?.sets ?? ex.target.sets)} × {ex.target.minReps}–{ex.target.maxReps}</Tag>
        <EffortGuidance exercise={ex} />
        <Tag tone="outline">{fmtRest(p?.restSeconds ?? ex.target.restSeconds)}</Tag>
      </div>
      {movement && (prevSets.length > 0
        // A known movement folds away so the sets come first; a new one stays open.
        ? <Disclosure bordered={false} className="px-4" icon={<PersonStanding size={18} />} title={L('Voir le mouvement', 'See the movement')}>{movement}</Disclosure>
        : movement)}
      {/* Same row as « Voir le mouvement »: the way on when the machine is taken, before the first set. */}
      {!atHome && !reopened && !allDone && (
        <button type="button" onClick={() => setTaken(true)} aria-haspopup="dialog" aria-label={L(`Machine occupée ? Options pour ${ex.name}`, `Machine taken? Options for ${ex.name}`)}
          className="pressable flex min-h-[52px] w-full items-center gap-3 border-t border-line px-4 py-3 text-left text-[15px] leading-5 font-medium text-text-2 hover:text-text">
          <Hourglass size={18} className="shrink-0" aria-hidden />
          <span className="min-w-0 flex-1">{L('Machine occupée ?', 'Machine taken?')}</span>
          <ChevronRight size={18} className="shrink-0 text-muted" aria-hidden />
        </button>
      )}
      <div className="space-y-1 border-t border-line px-4 pt-3 text-[13px] leading-[1.45]">
        {ex.gymTrial && (
          <p className="text-text-2">
            <span className="font-semibold text-text">{L('Première fois dans cette salle.', 'First time at this gym.')}</span> {L(`Charge de ${localizeGymName(ex.gymTrial.fromGym)}`, `Starting from your load at ${localizeGymName(ex.gymTrial.fromGym)}`)} <span className="whitespace-nowrap">({fmtLoad(ex.gymTrial.weight, ex.unit)})</span>{L(' comme départ : ajuste si la machine est différente, l’app retiendra la tienne.', ': adjust if the machine is different, the app will remember yours.')}
          </p>
        )}
        {prevSets.length > 0 ? (
          <p className="text-text-2">
            <span className="text-muted">{L('Dernière fois', 'Last time')}{prevDate ? ` · ${fmtDate(prevDate)}` : ''}{L(' :', ':')}</span> <span className="font-medium text-text tnum">{setsSummary(prevSets, prev!.unit)}</span>
            {sameLoad && <span className="text-muted"> {L('→ prochaine cible :', '→ next target:')} <span className="font-semibold text-text">{L(`${prevClean + 1} répétitions propres`, `${prevClean + 1} clean reps`)}</span></span>}
          </p>
        ) : !ex.gymTrial ? (
          <p className="text-muted">{target === null && ex.unit !== 'PDC' ? L('Choisis ta charge de départ.', 'Choose your starting load.') : L('Première fois : établis ta référence.', 'First time: set your baseline.')}</p>
        ) : null}
        {hurtLastTime && (
          <p className="flex gap-1.5 text-text-2"><TriangleAlert size={13} className="mt-[3px] shrink-0 text-warn" aria-hidden />{L('Douleur signalée la dernière fois : si elle revient, compare les alternatives dans les options de l’exercice (···).', 'Pain flagged last time: if it comes back, compare alternatives in the exercise options (···).')}</p>
        )}
        {lest && !!target && <p className="text-muted">{L('Lest proposé : saisis-le si tu l’ajoutes, sinon la série compte au poids du corps.', 'Suggested added load: type it in if you use it, otherwise the set counts at body weight.')}</p>}
        {ex.note && <p className="text-muted">{ex.note}</p>}
        {p?.notes.filter((n) => !isReentryNote(n)).map((n) => <p key={n} className="text-muted">{n}</p>)}
      </div>

      <div id={`sets-${index}`} role="group" aria-label={L(`Séries : ${ex.name}`, `Sets: ${ex.name}`)} tabIndex={-1} className="mt-3 scroll-mt-[calc(var(--top-bar)+132px)] px-3 pb-3 focus-visible:outline-2 focus-visible:outline-signal">
        <div className={cx(setColumns, 'px-2 pb-1.5 text-center text-[11px] leading-[1.25] font-medium text-text-2')}>
          <span>{L('Série', 'Set')}</span>
          <span>{unitLabel}</span>
          <span>{L('Répét.', 'Reps')}</span>
          <span>{L('En réserve', 'In reserve')}</span>
          <span className="sr-only">{L('Valider', 'Log')}</span>
        </div>
        <div className="space-y-1.5">
          {ex.sets.map((_, i) => (
            <SetRow key={i} exIndex={index} setIndex={i} ex={ex} prevReps={prevSets[i] ? cleanOf(prevSets[i]) : null} fallbackWeight={target} isCurrent={i === currentSet} />
          ))}
        </div>
        {ex.hint && (
          <div className="mt-2 flex items-center gap-2 rounded-[10px] bg-signal-soft px-3 py-2 text-[13px]">
            {ex.hint.to > ex.hint.from ? <ArrowUp size={15} className="shrink-0 text-signal-text" aria-hidden /> : <ArrowDown size={15} className="shrink-0 text-signal-text" aria-hidden />}
            <span className="min-w-0 flex-1"><span className="font-semibold">{L('Charge ajustée.', 'Load adjusted.')}</span> {ex.hint.text}</span>
            <button type="button" onClick={() => undoHint(index)} className="pressable -my-1 inline-flex min-h-11 shrink-0 items-center gap-1 rounded-[8px] px-2 py-1 text-[13px] font-semibold text-signal-text hover:bg-surface-2">
              <Undo2 size={14} aria-hidden /> {L('Annuler', 'Undo')}
            </button>
          </div>
        )}
        <div className="mt-2 flex items-center justify-between gap-2 px-1">
          <button type="button" aria-label={L('Ajouter une série', 'Add a set')} onClick={() => addSet(index)} className="pressable inline-flex min-h-11 items-center gap-1.5 rounded-[9px] px-2 text-[13px] font-semibold text-text-2 hover:bg-surface-2 hover:text-text">
            <Plus size={16} aria-hidden /> {L('Ajouter', 'Add set')}
          </button>
          {ex.sets.length > 1 && !ex.sets[ex.sets.length - 1].completed && (
            <button type="button" aria-label={L('Retirer la dernière série non validée', 'Remove the last unlogged set')} onClick={() => removeSet(index, ex.sets.length - 1)} className="pressable inline-flex min-h-11 items-center gap-1.5 rounded-[9px] px-2 text-[13px] font-medium text-muted hover:bg-surface-2 hover:text-text">
              <X size={15} aria-hidden /> {L('Retirer', 'Remove')}
            </button>
          )}
        </div>
        {validated && (
          <div className="mt-2 flex items-center gap-2 rounded-[10px] bg-surface-2 px-3 py-2.5 text-[13px]">
            <CircleCheck size={16} className="shrink-0 text-good" aria-hidden />
            <span><span className="font-semibold">{L('Charge validée.', 'Load mastered.')}</span> {validated.text}{autoLoad ? L(' (appliqué à la fin de la séance)', ' (applied when you finish the workout)') : ''}.</span>
          </div>
        )}
        {noLoadLeft && (
          <div className="mt-2 flex items-center gap-2 rounded-[10px] bg-surface-2 px-3 py-2.5 text-[13px]">
            <CircleCheck size={16} className="shrink-0 text-good" aria-hidden />
            <span><span className="font-semibold">{L('Maximum de répétitions atteint.', 'Top of the rep range reached.')}</span> {L('Passe à une variante plus difficile ou à un élastique plus résistant.', 'Move to a harder variation or a stronger band.')}</span>
          </div>
        )}
      </div>

      {ex.supersetWithNext && nextName && (
        <div className="flex items-center gap-2 border-t border-dashed border-line-strong bg-signal-soft px-4 py-2.5 text-[13px] font-medium">
          <LinkIcon size={14} className="text-signal-text" aria-hidden />
          {L(`Enchaîne avec ${nextName} sans repos, puis repose-toi.`, `Go straight into ${nextName} without resting, then rest.`)}
        </div>
      )}

      <ExerciseSheet exerciseId={ex.exerciseId} name={ex.name} open={info} onClose={() => setInfo(false)} prescription={p} replacement={{ kind: 'active', index }} />
      <Sheet icon={<Dumbbell />} open={menu} onClose={() => setMenu(false)} title={ex.name}>
        <div className="space-y-5">
          <ExerciseAlternatives exerciseId={ex.exerciseId} replacement={{ kind: 'active', index }} onReplaced={() => setMenu(false)} />
          <label className="block">
            <span className="mb-1.5 block text-[13px] font-medium text-text-2">{L('Conditions différentes (rythme, prise…)', 'Different conditions (tempo, grip…)')}</span>
            <input className={inputClass} value={ex.comparisonContext ?? ''} placeholder={L('Ex. : mouvement plus lent, prise différente', 'E.g. slow tempo, different grip')} onChange={(e) => setExerciseField(index, { comparisonContext: e.target.value })} />
            <span className="mt-1 block text-[12px] text-muted">{L('Évite une fausse comparaison avec la dernière séance. Pour une autre salle, change plutôt la salle en haut de la séance.', 'Prevents a misleading comparison with your last workout. For another gym, change the location at the top of the workout instead.')}</span>
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[13px] font-medium text-text-2">{L('Note sur l’exercice', 'Exercise note')}</span>
            <textarea className={cx(inputClass, 'h-20 resize-none py-2.5')} value={ex.notes} onChange={(e) => setExerciseField(index, { notes: e.target.value })} />
          </label>
          {!reopened && <div className="space-y-2">
            <Button full icon={<ListEnd size={18} aria-hidden />} disabled={!machineTaken.later} closeSheet onClick={() => { setMenu(false); machineTaken.doLater() }}>{L('Le faire plus tard dans la séance', 'Do it later in this workout')}</Button>
            <Button full icon={<CalendarClock size={18} aria-hidden />} disabled={!machineTaken.canMove} closeSheet onClick={() => { setMenu(false); machineTaken.moveToNext() }}>{L('Le reporter à la prochaine séance', 'Move it to the next workout')}</Button>
          </div>}
          <Button variant="danger" full icon={<SkipForward size={18} aria-hidden />} closeSheet onClick={() => { skipExercise(index, true, L('Passé', 'Skipped')); setMenu(false) }}>{L('Passer cet exercice', 'Skip this exercise')}</Button>
        </div>
      </Sheet>
      <MachineTakenSheet open={taken} onClose={() => setTaken(false)} index={index} ex={ex} actions={machineTaken} />
    </Card>
  )
}

/** What a taken machine allows: go on with another exercise and come back, or leave this one for the next workout. */
function useMachineTaken(index: number, ex: WorkoutExercise) {
  const active = useStore((s) => s.state.activeWorkout)
  const laterIndex = active ? deferredFocus(active, index) : -1
  const later = laterIndex >= 0 ? active!.exercises[laterIndex].name : null
  const logged = ex.sets.some((set) => set.completed)
  const canMove = !!active && !active.reopened && !ex.skipped && !logged
  const doLater = () => {
    const { deferExercise, notify, state } = useStore.getState()
    const next = deferExercise(index)
    const name = state.activeWorkout?.exercises[next]?.name
    if (name) notify(L(`${ex.name} reviendra après les autres. Place à ${name}.`, `${ex.name} comes back after the others. Next up: ${name}.`))
  }
  const moveToNext = () => {
    const { postponeExercise, notify, skipExercise } = useStore.getState()
    const workoutId = active?.id
    if (!postponeExercise(index)) return
    notify(L(`Exercice reporté à ta prochaine séance : ${ex.name}.`, `Exercise moved to your next workout: ${ex.name}.`), 'good', {
      label: L('Annuler', 'Undo'),
      run: () => { if (useStore.getState().state.activeWorkout?.id === workoutId) skipExercise(index, false) },
    })
  }
  return { later, logged, canMove, doLater, moveToNext }
}

function MachineTakenSheet({ open, onClose, index, ex, actions }: { open: boolean; onClose: () => void; index: number; ex: WorkoutExercise; actions: ReturnType<typeof useMachineTaken> }) {
  const alternatives = alternativesFor(ex.exerciseId).length > 0
  const choice = (title: string, detail: string) => <span className="min-w-0 flex-1 text-left">
    <span className="block text-[14px] leading-5 font-semibold">{title}</span>
    <span className="mt-0.5 block text-[12px] leading-[18px] font-normal text-text-2">{detail}</span>
  </span>
  return (
    <Sheet icon={<Hourglass />} open={open} onClose={onClose} title={L('Machine occupée', 'Machine taken')}>
      <p className="text-[13px] leading-[1.5] text-text-2">{L(`Pas besoin d’attendre pour ${ex.name} : choisis comment continuer.`, `No need to wait for ${ex.name}: choose how to carry on.`)}</p>
      <div className="mt-4 space-y-2">
        <Button full className="justify-start py-3" icon={<ListEnd size={18} aria-hidden />} disabled={!actions.later} closeSheet onClick={() => { onClose(); actions.doLater() }}>
          {choice(L('Le faire plus tard', 'Do it later'), actions.later
            ? L(`Passe à ${actions.later}. Celui-ci reviendra une fois les autres exercices faits.`, `Go on with ${actions.later}. This one comes back once the other exercises are done.`)
            : L('C’est le dernier exercice à faire : attends la machine, ou choisis une autre option.', 'This is the last exercise left: wait for the machine, or choose another option.'))}
        </Button>
        <Button full className="justify-start py-3" icon={<CalendarClock size={18} aria-hidden />} disabled={!actions.canMove} closeSheet onClick={() => { onClose(); actions.moveToNext() }}>
          {choice(L('Le reporter à la prochaine séance', 'Move it to the next workout'), actions.logged
            ? L('Des séries sont déjà validées : finis-le plus tard dans cette séance.', 'Sets are already logged: finish it later in this workout.')
            : L('Il s’ajoute à la fin de ta prochaine séance, quelle qu’elle soit. La semaine garde ses séries, la charge reste celle de ton programme.', 'It joins the end of your next workout, whichever it is. The week keeps its sets, and the load stays as programmed.'))}
        </Button>
      </div>
      {alternatives && <div className="mt-6">
        <SectionHeading icon={<Replace size={18} aria-hidden />}>{L('Ou le remplacer aujourd’hui', 'Or replace it today')}</SectionHeading>
        <div className="mt-2">
          <ExerciseAlternatives exerciseId={ex.exerciseId} replacement={{ kind: 'active', index }} sessionOnly showHeading={false} onReplaced={onClose} />
        </div>
      </div>}
    </Sheet>
  )
}

function NumField({ id, value, onCommit, placeholder, decimal, label, disabled, unit, onInvalidChange }: { id?: string; value: number | null; onCommit: (n: number | null) => void; placeholder?: string; decimal?: boolean; label: string; disabled?: boolean; unit?: string; onInvalidChange?: (invalid: boolean) => void }) {
  const toText = (v: number | null) => (v === null ? '' : String(v).replace('.', L(',', '.')))
  const [text, setText] = useState(toText(value))
  const focused = useRef(false)
  useEffect(() => {
    if (!focused.current) { setText(toText(value)); onInvalidChange?.(false) }
  }, [value])
  const parsed = parseNumber(text)
  const invalid = text.trim() !== '' && (parsed === null || parsed < 0 || parsed >= 1000)
  const blur = () => {
    focused.current = false
    setText(toText(value))
    onInvalidChange?.(false)
  }
  const change = (next: string) => {
    setText(next)
    const n = parseNumber(next)
    onInvalidChange?.(next.trim() !== '' && (n === null || n < 0 || n >= 1000))
    if (next.trim() === '') onCommit(null)
    else if (n !== null && n >= 0 && n < 1000) onCommit(n)
  }
  const input = (
    <input
      id={id}
      aria-label={unit ? `${label} (${unit})` : label}
      aria-invalid={invalid || undefined}
      disabled={disabled}
      // The field sizes to its value in digit widths (ch), so the unit stays beside it and no digit is clipped.
      style={unit ? { width: `${Math.max(2, (text || placeholder || '').length) + 0.5}ch` } : undefined}
      className={cx(
        'text-[16px] font-semibold text-text tnum placeholder:font-medium placeholder:text-muted disabled:opacity-100 disabled:[-webkit-text-fill-color:var(--text)]',
        unit ? 'min-w-0 bg-transparent text-right outline-none' : 'h-11 w-full min-w-0 rounded-[10px] border border-line-strong bg-surface px-0 text-center min-[360px]:px-1 focus:border-signal focus:outline-none',
      )}
      inputMode={decimal ? 'decimal' : 'numeric'}
      pattern={decimal ? undefined : '[0-9]*'}
      enterKeyHint="done"
      placeholder={placeholder}
      value={text}
      onFocus={(e) => {
        focused.current = true
        e.currentTarget.select()
      }}
      onBlur={blur}
      onChange={(e) => {
        change(e.target.value)
      }}
    />
  )
  if (!unit) return input
  const [base, per] = unit.split('/')
  return (
    <label className="flex h-11 w-full min-w-0 cursor-text items-center justify-center rounded-[10px] border border-line-strong bg-surface px-1 focus-within:border-signal has-[[aria-invalid=true]]:border-bad-mark">
      {/* Value and unit share one baseline; « kg/main » stacks beside the value to fit a 375 pt row. */}
      <span className="flex min-w-0 items-baseline gap-1">
        {input}
        <span aria-hidden className={cx('shrink-0 font-medium text-text-2', per ? 'flex flex-col text-[11px] leading-[1.15]' : 'text-[12px]')}>{per ? <><span>{base}</span><span>/{per}</span></> : unit}</span>
      </span>
    </label>
  )
}

// Labels are getters: they follow the interface language.
const FLAGS: { id: SetFlag; label: string }[] = [
  { id: 'failure', get label() { return L('Échec musculaire', 'Muscle failure') } },
  { id: 'bad-technique', get label() { return L('Technique dégradée', 'Form breakdown') } },
  { id: 'pain', get label() { return L('Douleur', 'Pain') } },
]

function SetRow({ exIndex, setIndex, ex, prevReps, fallbackWeight, isCurrent }: { exIndex: number; setIndex: number; ex: WorkoutExercise; prevReps: number | null; fallbackWeight: number | null; isCurrent: boolean }) {
  const s = ex.sets[setIndex]
  const { updateSet, completeSet, toggleFlag } = useStore.getState()
  const repsId = `reps-${exIndex}-${setIndex}`
  const [open, setOpen] = useState(false)
  const [invalidWeight, setInvalidWeight] = useState(false)
  const done = s.completed
  const hasDetail = s.flags.length > 0 || (s.cleanReps !== null && s.reps !== null && s.cleanReps !== s.reps) || !!s.note
  return (
    <div className={cx('rounded-[12px] p-2 transition-colors', isCurrent && 'bg-signal-soft')} aria-current={isCurrent ? 'step' : undefined}>
      <div className={setColumns}>
        <button
          type="button"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          aria-label={L(`Détails de la série ${setIndex + 1}`, `Set ${setIndex + 1} details`)}
          className={cx('pressable flex h-11 flex-col items-center justify-center rounded-[9px] text-[14px] font-semibold tnum hover:bg-surface-3', isCurrent ? 'text-signal-text' : 'text-text-2')}
        >
          {setIndex + 1}{setIndex >= prescribedSets(ex) && <span className="text-[9px] text-warn">{L('En plus', 'Extra')}</span>}
          <ChevronDown size={11} className={cx('text-muted transition-transform', (open || hasDetail) && 'text-signal-text', open && 'rotate-180')} aria-hidden />
        </button>
        <div className="min-w-0">
          {ex.unit === 'PDC' && !takesLest(ex) ? (
            <span className="flex h-11 items-center justify-center rounded-[10px] text-[14px] font-semibold text-text-2">{bodyweightLabel()}</span>
          ) : ex.unit === 'PDC' ? (
            <NumField label={L(`Lest série ${setIndex + 1}`, `Set ${setIndex + 1} added load`)} unit="kg" decimal value={s.weight} placeholder="0" onCommit={(n) => updateSet(exIndex, setIndex, { weight: n })} onInvalidChange={setInvalidWeight} disabled={done} />
          ) : (
            <NumField label={L(`Charge série ${setIndex + 1}`, `Set ${setIndex + 1} load`)} unit={loadUnitLabel(ex.unit)} decimal value={s.weight} placeholder={fallbackWeight !== null ? fmtNum(fallbackWeight) : '—'} onCommit={(n) => updateSet(exIndex, setIndex, { weight: n })} onInvalidChange={setInvalidWeight} disabled={done} />
          )}
        </div>
        <div className="min-w-0">
          <NumField
            id={repsId}
            label={L(`Répétitions série ${setIndex + 1}`, `Set ${setIndex + 1} reps`)}
            value={s.reps}
            placeholder={prevReps !== null ? String(prevReps) : `${ex.target.minReps}–${ex.target.maxReps}`}
            onCommit={(n) => updateSet(exIndex, setIndex, { reps: n === null ? null : Math.round(n) })}
            disabled={done}
          />
        </div>
        <div className="min-w-0">
          <select
            aria-label={L(`Répétitions en réserve, série ${setIndex + 1}`, `Reps in reserve, set ${setIndex + 1}`)}
            value={recordedRir(s) ?? ''}
            onChange={(e) => updateSet(exIndex, setIndex, { rir: e.target.value === '' ? null : Number(e.target.value) })}
            className="h-11 w-full appearance-none rounded-[10px] border border-line-strong bg-surface text-center text-[16px] font-semibold text-text tnum focus:border-signal focus:outline-none"
          >
            <option value="">—</option>
            {[0, 1, 2, 3, 4].map((r) => <option key={r} value={r}>{r === 4 ? '4+' : r}</option>)}
          </select>
        </div>
        <button
          type="button"
          aria-pressed={done}
          aria-label={done ? L(`Annuler la série ${setIndex + 1}`, `Undo set ${setIndex + 1}`) : L(`Valider la série ${setIndex + 1}`, `Log set ${setIndex + 1}`)}
          disabled={!done && invalidWeight}
          onClick={() => {
            if (!done && invalidWeight) return
            // Missing reps: open the field under the thumb rather than a toast at the top.
            const reps = s.reps ?? prevReps
            if (!done && !(reps && reps > 0)) { document.getElementById(repsId)?.focus(); return }
            unlockAudio()
            completeSet(exIndex, setIndex, { weight: fallbackWeight, reps: prevReps })
          }}
          className={cx('pressable flex h-11 w-11 items-center justify-center rounded-[10px] border disabled:pointer-events-none disabled:opacity-40', done ? 'border-transparent bg-signal-soft text-signal-text' : isCurrent ? 'border-signal bg-surface text-signal-text' : 'border-line-strong text-text-2 hover:border-muted hover:text-text')}
        >
          <Check size={20} strokeWidth={done ? 3 : 2.2} aria-hidden />
        </button>
      </div>
      {invalidWeight && <p role="alert" className="mt-2 text-[12px] leading-4 text-bad">{L('Corrige la charge avant de valider cette série.', 'Correct the load before logging this set.')}</p>}
      {open && (
        <div className="mt-2 space-y-2.5 px-1 pb-1.5">
          <div className="flex flex-wrap gap-1.5">
            {FLAGS.map((f) => {
              const on = s.flags.includes(f.id)
              return (
                <button key={f.id} type="button" aria-pressed={on} onClick={() => toggleFlag(exIndex, setIndex, f.id)} className={cx('pressable min-h-11 rounded-full border px-3 text-[13px] font-semibold', on ? (f.id === 'pain' ? 'border-bad-mark bg-bad-mark/10 text-bad' : 'border-text bg-text text-bg') : 'border-line-strong text-text-2')}>
                  {f.label}
                </button>
              )
            })}
          </div>
          <div className="flex items-center gap-3">
            <span className="text-[13px] text-text-2">{L('Répét. propres', 'Clean reps')}</span>
            <div className="flex items-center gap-1">
              <IconButton label={L('Une répétition propre de moins', 'One fewer clean rep')} onClick={() => updateSet(exIndex, setIndex, { cleanReps: Math.max(0, (s.cleanReps ?? s.reps ?? 0) - 1) })}><span className="text-[18px]">−</span></IconButton>
              <span className="w-8 text-center text-[16px] font-semibold tnum">{s.cleanReps ?? s.reps ?? '—'}</span>
              <IconButton label={L('Une répétition propre de plus', 'One more clean rep')} onClick={() => updateSet(exIndex, setIndex, { cleanReps: Math.min(s.reps ?? 99, (s.cleanReps ?? s.reps ?? 0) + 1) })}><span className="text-[18px]">+</span></IconButton>
            </div>
          </div>
          <input className={cx(inputClass, 'h-11')} aria-label={L(`Note de la série ${setIndex + 1}`, `Set ${setIndex + 1} note`)} placeholder={L('Note (ex. : dernière répétition aidée)', 'Note (e.g. last rep assisted)')} value={s.note} onChange={(e) => updateSet(exIndex, setIndex, { note: e.target.value })} />
        </div>
      )}
    </div>
  )
}

// ───────────────────────── Summary ─────────────────────────

export function SessionSummary() {
  const lastFinish = useStore((s) => s.lastFinish)
  const state = useStore((s) => s.state)
  const { applyChanges, revertChange, bringDeloadForward, cancelEarlyDeload } = useStore.getState()
  const w = lastFinish?.workout ?? state.workouts.find((x) => x.id === state.lastCompletedWorkoutId) ?? null
  const [weekOpen, setWeekOpen] = useState(false)
  useEffect(() => {
    if (lastFinish?.trainedOnRestDay && mondayOf(lastFinish.workout.date) >= mondayOf(todayISO())) setWeekOpen(true)
  }, [lastFinish])
  const closeWeek = () => {
    const finish = useStore.getState().lastFinish
    if (finish && finish.workout.id === w?.id) useStore.setState({ lastFinish: { ...finish, trainedOnRestDay: false } })
    setWeekOpen(false)
  }
  if (!w) {
    return (
      <Screen>
        <Header art="trophy" title={L('Bilan', 'Summary')} backTo="" />
        <Empty art="trophy" title={L('Ton premier bilan t’attend', 'No workout summary yet')}
          action={<Button variant="primary" icon={<Play size={18} aria-hidden />} onClick={() => navigate('seance')}>{state.activeWorkout ? L('Revenir à ma séance', 'Return to my workout') : L('Voir ma séance', 'View my workout')}</Button>}
        >{L('Termine une séance pour retrouver tes séries, tes performances et les ajustements proposés.', 'Finish a workout to see your sets, performance and suggested adjustments.')}</Empty>
      </Screen>
    )
  }
  // The changes live with the session and their state is read on the sheets: still there once the app was closed.
  const changes = w.changes ?? []
  const stateOf = (c: AutoChange) => changeState(state.templates, c, w, state.workouts)
  const waiting = changes.filter((c) => stateOf(c) === 'open')
  const records = w.exercises.filter((e) => e.comparison?.isRecord)
  const minutes = sessionDurationMin(w)
  const volume = w.exercises.reduce((a, e) => a + (e.comparison?.volume ?? 0), 0)
  const today = todayISO()
  const early = !!lastFinish?.generalDrop && !state.manualDeload && !contextAt(today).deload
  // An early deload still ahead, or running: it can be called off here.
  const advanced = state.manualDeload && today <= state.manualDeload.end ? state.manualDeload : null
  // Effort beyond the plan: worth a word when it is a habit of the session, or when it kept a load from going up.
  const effort = sessionEffort(w)
  const pushedOften = effort.pushed >= 2 && effort.pushed * 3 >= effort.logged
  const held = w.exercises.filter(heldByEffort)
  // What the loads cannot settle: pain that comes back, and exercises that stopped progressing.
  const notes = sessionNotes(state.workouts, w)
  const watch = [
    ...(state.prefs.autoLoad ? [] : (lastFinish?.alerts ?? [])),
    ...(notes.pain.length
      ? [L(
          `Douleur signalée : ${notes.pain.join(', ')}. La charge n’y monte pas tant qu’elle est là.${notes.painAgain.length ? ` Deuxième séance de suite sur ${notes.painAgain.join(', ')} : ouvre les options (···) pour remplacer l’exercice, et fais-toi examiner si elle persiste.` : ' Si elle revient à la prochaine séance, ouvre les options (···) pour remplacer l’exercice.'}`,
          `Pain flagged: ${notes.pain.join(', ')}. The load does not go up there while it hurts.${notes.painAgain.length ? ` Second workout in a row on ${notes.painAgain.join(', ')}: open the options (···) to replace the exercise, and have it checked if it lasts.` : ' If it comes back next workout, open the options (···) to replace the exercise.'}`,
        )]
      : []),
    ...(notes.plateau.length
      ? [L(
          `Pas de progrès depuis ${PLATEAU_SESSIONS} séances : ${notes.plateau.join(', ')}. Bon moment pour faire le point : sommeil, calories, technique, ou une variante de l’exercice.`,
          `No progress for ${PLATEAU_SESSIONS} workouts: ${notes.plateau.join(', ')}. A good time to take stock: sleep, calories, technique, or a variation of the exercise.`,
        )]
      : []),
  ]

  return (
    <Screen>
      <Header art="trophy" eyebrow={`${L(`Séance n°${w.sessionNumber}`, `Workout #${w.sessionNumber}`)} · ${capitalize(fmtDate(w.date, { weekday: true }))} · ${gymName(state, w.gymId)}`} title={L('Séance terminée', 'Workout complete')} backTo="" />
      <div className="grid grid-cols-3 gap-2.5">
        <Figure label={L('Durée', 'Duration')} value={minutes === null ? '—' : minutes < 1 ? '< 1 min' : `${minutes} min`} />
        <Figure label={L('Séries', 'Sets')} value={String(sessionSetCount(w))} />
        <Figure label="Volume" value={`${fmtNum(volume / 1000, 1)} t`} />
      </div>

      <EffortReport exercises={w.exercises} />

      {records.length > 0 && (
        <Section art="trophy" title={L('Records', 'Personal bests')}>
          <div className="flex flex-wrap gap-2">
            {records.map((e) => <span key={e.exerciseId} className="inline-flex items-center gap-2 text-[14px] font-medium"><RecordTag />{e.name}</span>)}
          </div>
        </Section>
      )}

      {changes.length > 0 && (
        <Section
          art="settings"
          title={state.prefs.autoLoad ? L('Programme ajusté', 'Program adjusted') : L('Ajustements proposés', 'Suggested adjustments')}
          action={waiting.length > 1 ? <Button size="sm" variant="ink" icon={<Check size={16} aria-hidden />} onClick={() => applyChanges(waiting.map((c) => c.id))}>{L('Tout appliquer', 'Apply all')}</Button> : undefined}
        >
          <p className="mb-3 text-[13px] leading-[1.45] text-text-2">
            {state.prefs.autoLoad ? L('Tes prochaines séances partent de ces charges. Annule un changement si la séance ne te ressemblait pas.', 'Your next workouts start with these loads. Undo a change if this workout wasn’t typical for you.') : L('Calculé d’après tes séries. Applique ce qui te convient.', 'Calculated from your sets. Apply what suits you.')}
          </p>
          <Card className="divide-y divide-line">
            {changes.map((c) => <ChangeRow key={c.id} c={c} unit={unitOf(w, c)} state={stateOf(c)} onApply={() => applyChanges([c.id])} onRevert={() => revertChange(c.id)} />)}
          </Card>
        </Section>
      )}

      {(pushedOften || held.length > 0) && (
        <Section art="stopwatch" title="Effort">
          <Card className="p-4">
            <p className="flex gap-2 text-[14px] leading-[1.45]">
              <TriangleAlert size={17} className="mt-0.5 shrink-0 text-warn" aria-hidden />
              <span>
                {pushedOften && L(
                  `${effort.pushed} séries sur ${sessionSetCount(w)} poussées plus loin que l’effort prévu${effort.planned ? ` (${effort.planned} répétitions en réserve)` : ''}. `,
                  `${effort.pushed} of ${sessionSetCount(w)} sets pushed past the planned effort${effort.planned ? ` (${effort.planned} reps in reserve)` : ''}. `,
                )}
                {w.deload
                  ? L('Pendant la semaine allégée, garde cette marge pour récupérer.', 'During the deload week, keep those reps in reserve to recover.')
                  : L('La charge n’augmente que si les répétitions prévues sont réalisées avec la réserve demandée.', 'The load only increases when you complete the target rep range with the planned reps in reserve.')}
                {held.length > 0 && L(` Charge maintenue cette fois : ${held.map((e) => e.name).join(', ')}.`, ` Load unchanged this time: ${held.map((e) => e.name).join(', ')}.`)}
              </span>
            </p>
          </Card>
        </Section>
      )}

      {early && (
        <Section art="pause" title={L('Récupération', 'Recovery')}>
          <Card className="p-4">
            <p className="flex gap-2 text-[14px] leading-[1.45]"><TriangleAlert size={17} className="mt-0.5 shrink-0 text-warn" aria-hidden />{L('Plusieurs exercices sont en nette baisse deux séances de suite : c’est le signal pour avancer la semaine allégée.', 'Several exercises clearly dropped over two consecutive workouts: bring the deload week forward.')}</p>
            <Button variant="primary" full className="mt-3" icon={<HeartPulse size={18} aria-hidden />} onClick={() => { bringDeloadForward(); useStore.getState().notify(L('Semaine allégée avancée : 7 jours dès demain.', 'Deload week moved forward: 7 days starting tomorrow.'), 'good') }}>{L('Semaine allégée dès demain (7 jours)', 'Start a deload week tomorrow (7 days)')}</Button>
          </Card>
        </Section>
      )}

      {advanced && (
        <Section art="pause" title={L('Récupération', 'Recovery')}>
          <Card className="flex items-center gap-3 p-4">
            <p className="min-w-0 flex-1 text-[14px] leading-[1.45]">{L(`Semaine allégée avancée : du ${fmtDate(advanced.start, { long: true })} au ${fmtDate(advanced.end, { long: true })}.`, `Deload week moved forward: ${fmtDate(advanced.start, { long: true })} to ${fmtDate(advanced.end, { long: true })}.`)}</p>
            <Button size="sm" variant="ghost" icon={<Undo2 size={14} aria-hidden />} onClick={() => { cancelEarlyDeload(); useStore.getState().notify(L('Semaine allégée avancée annulée : le programme reprend son calendrier.', 'Early deload week cancelled: the program returns to its original schedule.')) }}>{L('Annuler', 'Cancel')}</Button>
          </Card>
        </Section>
      )}

      {watch.length > 0 && (
        <Section icon={<TriangleAlert />} title={L('À surveiller', 'To watch')}>
          <Card className="space-y-2 p-4">
            {watch.map((a) => <p key={a} className="text-[14px] leading-[1.45]">{a}</p>)}
          </Card>
        </Section>
      )}

      <Section art="dumbbell" title={L('Exercices', 'Exercises')}>
        <WorkoutExercises w={w} />
      </Section>

      <div className="mt-8 grid gap-2">
        <Button variant="primary" size="lg" full icon={<House size={18} aria-hidden />} onClick={() => navigate('')}>{L('Retour à l’accueil', 'Back to home')}</Button>
      </div>
      {weekOpen && <WeekScheduleSheet weekDate={w.date} afterRestWorkout onClose={closeWeek} />}
    </Screen>
  )
}

/** Unit of the exercise a change is about, as the session logged it. */
const unitOf = (w: Workout, c: AutoChange): Unit => w.exercises.find((e) => e.exerciseId === c.exerciseId)?.unit ?? 'kg'

/** A change a session made to the plan: undone while the sheet still holds it, applied while it still holds what the change started from. */
function ChangeRow({ c, unit, state, onApply, onRevert }: { c: AutoChange; unit: Unit; state: 'applied' | 'open' | 'gone'; onApply: () => void; onRevert: () => void }) {
  const icon = c.kind === 'up' ? <ArrowUp size={15} aria-hidden /> : c.kind === 'down' || c.kind === 'sets' ? <ArrowDown size={15} aria-hidden /> : <Check size={15} aria-hidden />
  // Its sentence was written when the session ended: in another language since, the figures speak instead.
  const text = c.lang && c.lang !== lang() ? changeLabel(c, unit) : c.text
  return (
    <div className="flex items-center gap-3 px-4 py-3">
      <span className={cx('flex h-7 w-7 shrink-0 items-center justify-center rounded-full', c.kind === 'up' ? 'bg-good-mark/12 text-good' : c.kind === 'baseline' ? 'bg-surface-2 text-text-2' : 'bg-warn-mark/12 text-warn')}>{icon}</span>
      <div className="min-w-0 flex-1">
        <p className="text-[15px] font-medium">{c.name}</p>
        <p className={cx('text-[13px] text-text-2', state !== 'applied' && 'text-muted')}>{text}</p>
        {state === 'gone' && <p className="text-[12px] text-muted">{L('Plus d’actualité : fiche modifiée ou exercice refait depuis.', 'No longer current: the program was edited or this exercise was completed again.')}</p>}
      </div>
      {state === 'applied' ? (
        <Button size="sm" variant="ghost" icon={<Undo2 size={14} aria-hidden />} onClick={onRevert}>{L('Annuler', 'Undo')}</Button>
      ) : state === 'open' ? (
        <Button size="sm" variant="primary" icon={<Check size={16} aria-hidden />} onClick={onApply}>{L('Appliquer', 'Apply')}</Button>
      ) : null}
    </div>
  )
}

function Figure({ label, value }: { label: string; value: string }) {
  return (
    <div className="card p-3">
      <p className="text-[12px] font-medium text-text-2">{label}</p>
      <p className="mt-1.5 text-[22px] leading-none font-semibold tracking-[-0.02em] tnum">{value}</p>
    </div>
  )
}

const OUTCOME_ICON = {
  up: <ArrowUp size={13} className="mt-[2px] shrink-0 text-good" aria-hidden />,
  down: <ArrowDown size={13} className="mt-[2px] shrink-0 text-warn" aria-hidden />,
  baseline: <Check size={13} className="mt-[2px] shrink-0 text-text-2" aria-hidden />,
  kept: <Equal size={13} className="mt-[2px] shrink-0 text-muted" aria-hidden />,
  info: <Info size={13} className="mt-[2px] shrink-0 text-muted" aria-hidden />,
}

export function WorkoutExercises({ w }: { w: Workout }) {
  const [demo, setDemo] = useState<string | null>(null)
  const state = useStore((s) => s.state)
  // What each exercise did to its load: the session's change, or why the load stays and what takes it up.
  const outcomes = useMemo(() => {
    const changes = changesOf(state, w)
    const seen = [...workoutsBefore(state.workouts, w), w]
    return w.exercises.map((e) => loadOutcome(e, changes, knownLoads(seen, e.exerciseId, isGymBound(e) ? gymOf(w) : undefined, e)))
  }, [state, w])
  return (
    <>
      <Card className="divide-y divide-line">
        {w.exercises.map((e, i) => (
          <div key={`${e.exerciseId}-${i}`} className={cx('px-4 py-3.5', e.skipped && 'opacity-60')}>
            <button type="button" onClick={() => setDemo(e.exerciseId)} className="pressable flex min-h-11 w-full items-center gap-2 text-left">
              <span className="flex min-w-0 flex-1 flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                <span className="text-[15px] leading-5 font-medium">{e.name}</span>
                <span className="text-[14px] font-semibold tnum">{e.skipped ? '—' : setsSummary(e.sets, e.unit)}</span>
              </span>
              <ChevronRight size={16} className="shrink-0 text-muted" aria-hidden />
            </button>
            {!e.skipped && (
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                <StatusTag c={e.comparison} />
                {e.comparison?.isRecord && <RecordTag />}
                {e.comparison?.detail && <span className="text-[12px] text-muted">{e.comparison.detail}</span>}
              </div>
            )}
            {outcomes[i] && <p className="mt-1.5 flex gap-1.5 text-[12px] leading-[1.45] text-text-2">{OUTCOME_ICON[outcomes[i]!.kind]}<span>{outcomes[i]!.text}</span></p>}
            {e.skipped && <p className="mt-1 text-[12px] text-muted">{L('Non réalisé', 'Not done')}</p>}
            {e.notes && <p className="mt-1 text-[12px] text-muted">{e.notes}</p>}
          </div>
        ))}
      </Card>
      {demo && <ExerciseSheet exerciseId={demo} open onClose={() => setDemo(null)} />}
    </>
  )
}

export function WorkoutDetail({ id }: { id: string }) {
  const state = useStore((s) => s.state)
  const { deleteWorkout, reopenWorkout, applyChanges, revertChange, notify } = useStore.getState()
  const [confirm, setConfirm] = useState(false)
  const [fix, setFix] = useState(false)
  const w = state.workouts.find((x) => x.id === id)
  if (!w) {
    return (
      <Screen>
        <Header art="plate" title={L('Séance', 'Workout')} backTo="progres/seances" />
        <Empty art="calendar" title={L('Séance introuvable', 'Workout not found')}
          action={<Button variant="outline" icon={<List size={18} aria-hidden />} onClick={() => navigate('progres/seances')}>{L('Revenir à l’historique', 'Back to history')}</Button>}
        >{L('Cette séance n’est plus disponible sur cet appareil. Retrouve les séances conservées dans ton historique.', 'This workout is no longer available on this device. Find your saved workouts in your history.')}</Empty>
      </Screen>
    )
  }
  const minutes = sessionDurationMin(w)
  const ctx = contextAt(w.date)
  // What the session changed in the plan, and where each change stands on the sheets today.
  const changes = w.changes ?? []
  const stateOf = (c: AutoChange) => changeState(state.templates, c, w, state.workouts)
  // What a deletion would undo (a session logged before changes were kept has its load changes worked out again).
  const inPlace = changesOf(state, w).filter((c) => stateOf(c) === 'applied')
  // Only the last session finished can be put back in progress: later sessions were compared with it.
  const isLast = lastFinished(state.workouts)?.id === w.id
  // Its correction may already be under way: the session in progress is then this one, reopened.
  const correcting = !!state.activeWorkout?.reopened && state.activeWorkout.id === w.id
  return (
    <Screen>
      <Header art="trophy" eyebrow={`${L(`Séance n°${w.sessionNumber}`, `Workout #${w.sessionNumber}`)} · ${capitalize(fmtDate(w.date, { weekday: true, year: true }))}`} title={TYPE_META[w.type].label} backTo="progres/seances" sub={`${TYPE_META[w.type].fr} · ${plural(sessionSetCount(w), L('série', 'set'), L('séries', 'sets'))}${minutes ? ` · ${minutes} min` : ''}${ctx.period ? ` · ${ctx.title}` : ''}`} />
      {w.notes && <Card className="mb-4 p-4 text-[14px] leading-[1.5] text-text-2">{w.notes}</Card>}
      <WorkoutExercises w={w} />
      {changes.length > 0 && (
        <Section art="settings" title={L('Programme ajusté après cette séance', 'Program adjusted after this workout')}>
          <Card className="divide-y divide-line">
            {changes.map((c) => <ChangeRow key={c.id} c={c} unit={unitOf(w, c)} state={stateOf(c)} onApply={() => applyChanges([c.id])} onRevert={() => revertChange(c.id)} />)}
          </Card>
        </Section>
      )}
      <div className="mt-8 grid gap-2">
        {isLast && (correcting ? (
          <Button variant="outline" size="lg" full icon={<Pencil size={16} aria-hidden />} onClick={() => navigate('seance')}>{L('Reprendre la correction', 'Resume the correction')}</Button>
        ) : (
          <Button variant="outline" size="lg" full icon={<Pencil size={16} aria-hidden />} disabled={!!state.activeWorkout} onClick={() => setFix(true)}>{L('Corriger la séance', 'Edit this workout')}</Button>
        ))}
        <Button variant="danger" size="lg" full icon={<Trash size={16} aria-hidden />} onClick={() => setConfirm(true)}>{L('Supprimer la séance', 'Delete workout')}</Button>
      </div>
      {isLast && state.activeWorkout && !correcting && <p className="mt-2 text-[12px] leading-[1.45] text-muted">{L('Une séance est en cours : termine-la avant de corriger celle-ci.', 'A workout is in progress: finish it before editing this one.')}</p>}
      <Sheet
        open={fix}
        onClose={() => setFix(false)}
        icon={<Pencil />}
        title={L('Corriger cette séance ?', 'Edit this workout?')}
        footer={
          <div className="flex gap-2">
            <Button variant="outline" size="lg" className="flex-1" icon={<X size={18} aria-hidden />} closeSheet onClick={() => setFix(false)}>{L('Annuler', 'Cancel')}</Button>
            <Button variant="primary" size="lg" className="flex-1" icon={<Pencil size={18} aria-hidden />} closeSheet onClick={() => { setFix(false); if (reopenWorkout(w.id)) { notify(L('Séance rouverte : corrige, puis termine-la.', 'Workout reopened: edit it, then finish it.')); navigate('seance', { replace: true }) } }}>{L('Corriger', 'Correct')}</Button>
          </div>
        }
      >
        <p className="text-[15px] text-text-2">
          {L('Elle s’ouvre avec ses séries : corrige ce qu’il faut, puis termine-la à nouveau. Tant que tu n’as pas terminé, rien ne change.', 'It opens with its sets: fix what needs fixing, then finish it again. Until you finish, nothing changes.')}
          {inPlace.length > 0 && L(` Ses ajustements (${inPlace.map((c) => c.name).join(', ')}) sont recalculés à la fin.`, ` Its adjustments (${inPlace.map((c) => c.name).join(', ')}) are worked out again at the end.`)}
        </p>
      </Sheet>
      <Sheet
        open={confirm}
        onClose={() => setConfirm(false)}
        icon={<Trash />}
        title={L('Supprimer cette séance ?', 'Delete this workout?')}
        footer={
          <div className="flex gap-2">
            <Button variant="outline" size="lg" className="flex-1" icon={<X size={18} aria-hidden />} closeSheet onClick={() => setConfirm(false)}>{L('Annuler', 'Cancel')}</Button>
            <Button variant="danger" size="lg" className="flex-1" icon={<Trash size={18} aria-hidden />} closeSheet onClick={() => { deleteWorkout(w.id); navigate('progres/seances', { replace: true }) }}>{L('Supprimer', 'Delete')}</Button>
          </div>
        }
      >
        <p className="text-[15px] text-text-2">
          {L('Elle disparaît de l’historique et des graphiques. Pense à exporter une sauvegarde avant.', 'It disappears from your history and charts. Consider exporting a backup first.')}
          {inPlace.length > 0 && L(` Ses ajustements encore en place sont annulés : ${inPlace.map((c) => c.name).join(', ')}.`, ` Its adjustments still in place are undone: ${inPlace.map((c) => c.name).join(', ')}.`)}
        </p>
      </Sheet>
    </Screen>
  )
}

export { DemoFrames }
