import { useState } from 'react'
import { BookOpen, Check, ChevronRight, Dumbbell, ExternalLink, Plus, Repeat2, RotateCcw, Timer, Trash, TriangleAlert } from 'lucide-react'
import { dayName } from '../lib/date'
import { fmtNum, parseNumber, plural, unitLabel } from '../lib/format'
import { L } from '../lib/i18n'
import { LIBRARY, MUSCLES } from '../lib/library'
import { daysFactor, defaultExerciseOrder, doableAt, EXTRA_TYPES, keepsPlan, PROGRAM_SOURCE, programDaysFor, rotationFor, scaledSession, SESSION_MUSCLE_CAP, sessionMinutes, sessionSlots, sharePhrase, takesLest, templateSets, trainingDays, TYPE_META, WEEK_DAYS, weekShape } from '../lib/program'
import { caveats, PRINCIPLES, sourceCounts, SOURCES, VERDICT_FREQUENCY } from '../lib/research'
import { navigate } from '../lib/router'
import { useStore } from '../lib/store'
import { plannedVolume } from '../lib/training'
import type { TemplateExercise, WorkoutType } from '../lib/types'
import { RangeBars } from '../components/charts'
import { LevelTag, RefList } from '../components/Evidence'
import { ExerciseAlternatives, type ExerciseReplacementTarget } from '../components/ExerciseAlternatives'
import { alternativesFor } from '../lib/exerciseAlternatives'
import { ProgramProgress } from '../components/ProgramProgress'
import { MeasurementPicker } from '../components/MeasurementPicker'
import { SortableExerciseList } from '../components/SortableExerciseList'
import { SportArt, workoutArt } from '../components/SportArt'
import { Button, Card, cx, Disclosure, Empty, Field, Header, inputClass, Screen, Section, SectionHeading, Sheet, SheetAction, Tag } from '../components/ui'

export function ProgramContent() {
  const state = useStore((s) => s.state)
  const setSchedule = useStore((s) => s.setSchedule)
  // The week as it is trained: Spartan Workout's program for that many days (3, 4 or 5).
  const weekly = trainingDays(state).length
  const program = programDaysFor(weekly)
  const rotation = rotationFor(weekly)
  const keepVolume = state.prefs.keepWeeklyVolume !== false
  const planned = plannedVolume(state.templates, weekly, keepVolume)
  const week = weekShape(templateSets(state.templates), weekly, keepVolume)
  const weekPct = Math.round(week.share * 100)
  const rhythm = weekly === program
    ? L(`le programme ${program} jours`, `the ${program}-day program`)
    : weekly > program
      ? L(`le programme ${program} jours, dont la rotation revient plus vite`, `the ${program}-day program, its rotation coming round faster`)
      : week.factor > 1 && keepsPlan(week.share)
        ? L(`le programme ${program} jours, avec le même volume par semaine`, `the ${program}-day program, with the same weekly volume`)
        : L(`le programme ${program} jours, environ ${weekPct} % de son volume`, `the ${program}-day program, about ${weekPct}% of its volume`)
  return (
    <>
      <p className="mb-5 text-[15px] leading-[1.45] text-text-2">
        {L(
          `${rotation.map((t) => TYPE_META[t].label).join(' · ')} — ${plural(weekly, 'séance', 'séances')} par semaine, ${rhythm}.`,
          `${rotation.map((t) => TYPE_META[t].label).join(' · ')} — ${plural(weekly, 'workout', 'workouts')} a week, ${rhythm}.`,
        )}
      </p>
      <p className="-mt-3 mb-5 text-[12px] leading-[1.45] text-muted">
        {L(
          `Séances du programme prise de masse en salle de ${PROGRAM_SOURCE.name} (spartan-workout.com), choisi selon le nombre de jours : 3, 4 ou 5. Charges, effort, blocs et semaines allégées restent ceux de Lift.`,
          `Workouts from ${PROGRAM_SOURCE.name}'s gym mass-gain program (spartan-workout.com), chosen by the number of days: 3, 4 or 5. Loads, effort, blocks and deloads stay Lift's.`,
        )}
      </p>

      <ProgramProgress paused={state.programPause.active} />

      <Section art="dumbbell" title={L('Séances', 'Workouts')}>
        <Card className="divide-y divide-line">
          {rotation.map((t) => {
            const tpl = state.templates[t]
            const sets = scaledSession(sessionSlots(tpl.exercises), week.factor).reduce((a, n) => a + n, 0)
            return (
              <button key={t} type="button" onClick={() => navigate(`calendrier/programme/${t}`)} className="pressable flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-surface-2">
                <SportArt kind={workoutArt[t]} size="title" />
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] font-medium">{TYPE_META[t].label}{TYPE_META[t].fr !== TYPE_META[t].label && <> <span className="font-normal text-text-2">· {TYPE_META[t].fr}</span></>}</span>
                  <span className="block text-[13px] text-muted">{plural(tpl.exercises.length, L('exercice', 'exercise'), L('exercices', 'exercises'))} · {L(`${sets} séries`, `${sets} sets`)} · ~{sessionMinutes(t, sets)} min</span>
                </span>
                <ChevronRight size={16} className="text-muted" aria-hidden />
              </button>
            )
          })}
        </Card>
        {week.factor > 1 && (
          <p className="mt-2 text-[12px] leading-[1.45] text-muted">
            {L(
              `${plural(weekly, 'séance', 'séances')} par semaine : chaque séance prend plus de séries (×${fmtNum(week.factor, 2)} sur l’ensemble, au plus ${SESSION_MUSCLE_CAP} par muscle) et la semaine tient ${sharePhrase(week.share)}. Les fiches gardent la base du programme à ${program} séances. Réglable dans Plus → Réglages → Séances et matériel.`,
              `${plural(weekly, 'workout', 'workouts')} a week: each workout takes more sets (×${fmtNum(week.factor, 2)} overall, ${SESSION_MUSCLE_CAP} per muscle at most) and the week holds ${sharePhrase(week.share)}. The workout templates keep the program’s base at ${program} workouts. Change it in More → Settings → Workouts and equipment.`,
            )}
          </p>
        )}
      </Section>

      <Section art={workoutArt.FULL} title={L('Séance en plus', 'Extra workout')}>
        <Card className="divide-y divide-line">
          {EXTRA_TYPES.map((t) => {
            const tpl = state.templates[t]
            const sets = tpl.exercises.reduce((a, e) => a + e.target.sets, 0)
            return (
              <button key={t} type="button" onClick={() => navigate(`calendrier/programme/${t}`)} className="pressable flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-surface-2">
                <SportArt kind={workoutArt[t]} size="title" />
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] font-medium">{TYPE_META[t].label}</span>
                  <span className="block text-[13px] text-muted">{plural(tpl.exercises.length, L('exercice', 'exercise'), L('exercices', 'exercises'))} · {L(`${sets} séries`, `${sets} sets`)} · ~{sessionMinutes(t, sets)} min</span>
                </span>
                <ChevronRight size={16} className="text-muted" aria-hidden />
              </button>
            )
          })}
        </Card>
        <p className="mt-2 text-[12px] leading-[1.45] text-muted">
          {L('Le full body du programme 1 séance. Il se choisit au début d’une séance et ne fait pas avancer la rotation.', 'The full body of the one-workout program. Pick it when you start a workout: it does not move the rotation on.')}
        </p>
      </Section>

      <div className="mt-6 divide-y divide-line border-y border-line">
        <Disclosure bordered={false} icon={<SportArt kind="calendar" size="title" />} title={L('Semaine type', 'Typical week')}>
          <Card className="divide-y divide-line">
            {[1, 2, 3, 4, 5, 6, 0].map((d) => (
              <div key={d} className="grid items-center gap-2 px-4 py-3 min-[380px]:grid-cols-[6rem_minmax(0,1fr)]">
                <span className="min-w-0 text-[15px] capitalize">{dayName(d)}</span>
                <select
                  aria-label={L(`Séance du ${dayName(d)}`, `${dayName(d)} workout`)}
                  value={state.schedule[d] ?? ''}
                  onChange={(e) => setSchedule(d, (e.target.value || null) as WorkoutType | null)}
                  className={inputClass}
                >
                  <option value="">{L('Repos', 'Rest')}</option>
                  {rotation.map((t) => <option key={t} value={t}>{typeName(t)}</option>)}
                </select>
              </div>
            ))}
          </Card>
          <p className="mt-2 text-[12px] leading-[1.45] text-muted">
            {weekly !== program
              ? L(`Ce tableau fixe tes jours. Avec ${plural(weekly, 'séance', 'séances')} par semaine pour un programme de ${program}, la rotation continue d’une semaine à l’autre : la séance du jour est celle qu’affiche l’accueil.`, `This table sets your days. With ${plural(weekly, 'workout', 'workouts')} a week for a ${program}-workout program, the rotation carries on from one week to the next: the workout of the day is the one shown on the home screen.`)
              : L(`Changer le nombre de jours change de programme (3, 4 ou 5 séances). La rotation se décale si tu manques un jour.`, `Changing the number of days changes the program (3, 4 or 5 workouts). The rotation shifts if you miss a day.`)}
          </p>
        </Disclosure>

        <Disclosure bordered={false} icon={<SportArt kind="chart" size="title" />} title={L('Séries par muscle et par semaine', 'Sets per muscle per week')}>
          <p className="mb-4 text-[13px] leading-[1.45] text-text-2">{L(`Volume prévu par le programme pour ${plural(weekly, 'séance', 'séances')} par semaine, en moyenne sur la rotation (comptage fractionnaire). Zone visée : 10–20.`, `Volume planned by the program for ${plural(weekly, 'workout', 'workouts')} a week, on average over the rotation (fractional counting). Target zone: 10–20.`)}</p>
          <Card className="p-4">
            <RangeBars rows={MUSCLES.map((m) => ({ key: m.id, label: m.label, value: planned[m.id] }))} />
          </Card>
        </Disclosure>

        <Disclosure bordered={false} icon={<SportArt kind="settings" size="title" />} title={L('Progression et ajustements', 'Progression and adjustments')}>
          <Card className="divide-y divide-line text-[14px] leading-[1.45]">
            <RuleRow title={L('Augmenter les répétitions puis la charge', 'Increase reps, then load')} text={L('Toutes les séries au haut de la fourchette, avec les répétitions en réserve prévues, technique propre : +2,5 % environ (plus petit incrément), puis retour au bas de la fourchette.', 'Every set at the top of the rep range, with the planned reps in reserve, with clean technique: about +2.5% (smallest increment), then back to the bottom of the range.') + (week.factor > 1 ? L(' Avec moins de séances que le programme, ce sont les séries de la fiche qui comptent : celles ajoutées en séance viennent après, avec moins de reps.', ' With fewer workouts than the program, the template’s sets are the ones that count: those added in the workout come after, with fewer reps.') : '')} />
            <RuleRow title={L('Effort au fil des semaines', 'Effort across the weeks')} text={L('Répétitions en réserve : S1 3 · S2 2 · S3–S4 1–2 (polyarticulaire) et 0–1 (isolation) · S5 0–1, dernière série d’isolation à l’échec technique.', 'Reps in reserve: W1 3 · W2 2 · W3–W4 1–2 (compound) and 0–1 (isolation) · W5 0–1, last isolation set to technical failure.')} />
            <RuleRow title={L('Nombre de séries', 'Number of sets')} text={L('À partir du bloc 2 : +1 série sur les muscles prioritaires en S3 si les performances montent. Plafond indicatif : 20 séries par muscle.', 'From block 2: +1 set on priority muscles in W3 if performance is going up. Rough ceiling: 20 sets per muscle.')} />
            <RuleRow title={L('Charges automatiques', 'Automatic loads')} text={L('Après chaque séance, la charge monte quand toutes les séries touchent le haut de la fourchette et baisse quand elles restent sous le bas. Une série poussée plus loin que l’effort prévu compte pour moins de reps. Pendant la séance, les séries suivantes s’ajustent si tu es très au-dessus ou au-dessous. Machines : par salle, avec les charges que la tienne a vraiment. Poids du corps (dips, tractions) : +2,5 kg de lest en haut de la fourchette.', 'After each workout, the load goes up when every set hits the top of the range and goes down when they stay below the bottom. A set pushed past the planned effort counts for fewer reps. During the workout, the next sets adjust if you are well above or below. Machines: per gym, with the loads yours really has. Bodyweight (dips, pull-ups): +2.5 kg of added load at the top of the range.')} />
            <RuleRow title={L('Signal d’alerte', 'Warning sign')} text={L('Une baisse compte à partir d’une rep par série en moyenne : en dessous, c’est la variation normale d’une séance à l’autre. Deux baisses de suite sur un exercice : 1 série de moins jusqu’à la fin du bloc. Baisse générale : l’app propose d’avancer la semaine allégée. La comparaison tient quand une charge ou le nombre de séries change. Douleur qui revient ou 4 séances sans progrès : signalé en fin de séance.', 'A drop counts from one rep per set on average: below that, it is the normal variation from one workout to the next. Two drops in a row on an exercise: 1 set fewer until the end of the block. General drop: the app suggests bringing the deload forward. The comparison holds when a load or the number of sets changes. Pain that comes back or 4 workouts without progress: flagged at the end of the workout.')} />
            <RuleRow title={L('Exercice dans deux séances', 'Exercise in two workouts')} text={L('Même fourchette de reps : une seule charge, qui suit dans les deux séances. Fourchettes différentes (lourd dans l’une, plus léger dans l’autre) : chaque version garde sa charge et se compare à elle-même.', 'Same rep range: one load, which follows in both workouts. Different ranges (heavy in one, lighter in the other): each version keeps its own load and is compared with itself.')} />
            <RuleRow title={L('Semaine allégée', 'Deload')} text={L('Mêmes exercices, moitié des séries, charges −10 %, 3–4 reps en réserve.', 'Same exercises, half the sets, loads −10%, 3–4 reps in reserve.')} />
            <RuleRow title={L('Corriger une séance ou un ajustement', 'Correct a workout or adjustment')} text={L('Un ajustement s’annule ou s’applique depuis la séance qui l’a fait (Progrès → Séances), tant que la fiche n’a pas changé et que l’exercice n’a pas été refait. La dernière séance terminée peut être rouverte pour corriger une série : tout est recalculé. Une semaine allégée avancée s’annule depuis l’accueil.', 'An adjustment can be undone or applied from the workout that made it (Progress → Workouts), as long as the template has not changed and the exercise has not been done again. The last finished workout can be reopened to fix a set: everything is worked out again. An early deload can be cancelled from the home screen.')} />
          </Card>
        </Disclosure>
      </div>

      <Button variant="outline" className="mt-4" icon={<BookOpen size={18} aria-hidden />} onClick={() => navigate('plus/preuves')}>
        {L('Sources scientifiques', 'Scientific sources')}<ChevronRight size={16} aria-hidden />
      </Button>
    </>
  )
}

/** « Upper · Haut du corps »; the label alone when the description reads the same (Push · Push in English). */
function typeName(t: WorkoutType): string {
  const m = TYPE_META[t]
  return m.fr === m.label ? m.label : `${m.label} · ${m.fr}`
}

function RuleRow({ title, text }: { title: string; text: string }) {
  return (
    <div className="px-4 py-3">
      <p className="font-semibold">{title}</p>
      <p className="mt-0.5 text-text-2">{text}</p>
    </div>
  )
}

export function SourcesScreen() {
  const { reported, added, guidance } = sourceCounts()
  return (
    <Screen>
      <Header art="evidence"
        backTo="plus"
        title={L('Sources scientifiques', 'Scientific sources')}
        sub={L('Les études derrière les recommandations de Lift, leurs conclusions et leurs limites.', 'The research behind Lift’s recommendations, its findings and limitations.')}
      />
      <Card className="p-4">
        <SectionHeading icon={<SportArt kind="calendar" size="title" />}>{VERDICT_FREQUENCY.title}</SectionHeading>
        <p className="mt-3 text-[14px] leading-[1.55] text-text-2">{VERDICT_FREQUENCY.answer}</p>
        <Disclosure bordered={false} className="mt-2" icon={<SportArt kind="evidence" size="title" />} title={L('Pourquoi ce rythme de séances ?', 'Why this training schedule?')}>
          <p className="text-[14px] leading-[1.55] text-text-2">{VERDICT_FREQUENCY.keep}</p>
          <RefList refs={VERDICT_FREQUENCY.refs} compact />
        </Disclosure>
      </Card>

      <Section art="dumbbell" title={L('Principes d’entraînement', 'Training principles')}>
        <Card className="divide-y divide-line">
          {PRINCIPLES.map((p) => (
            <Disclosure key={p.id} bordered={false} className="px-4" title={
              <span className="block min-w-0">
                <span className="block text-[15px] leading-[1.35] font-semibold">{p.title}</span>
                <span className="mt-1.5 block"><LevelTag level={p.level} /></span>
              </span>
            }>
              <p className="text-[14px] font-medium leading-[1.5]">{p.rule}</p>
              <p className="mt-2 text-[14px] leading-[1.5] text-text-2">{p.detail}</p>
              <RefList refs={p.refs} compact />
            </Disclosure>
          ))}
        </Card>
      </Section>

      <div className="mt-6 divide-y divide-line border-y border-line">
        <Disclosure bordered={false} icon={<TriangleAlert size={18} aria-hidden />} title={L('Limites de ces recommandations', 'Limits of these recommendations')}>
          <ul className="space-y-2 text-[13px] leading-[1.5] text-text-2">
            {caveats().map((c) => <li key={c} className="flex gap-2"><span className="text-muted">—</span>{c}</li>)}
          </ul>
        </Disclosure>

        <Disclosure bordered={false} icon={<SportArt kind="evidence" size="title" />} title={L(`Études et recommandations (${Object.keys(SOURCES).length})`, `Studies and guidelines (${Object.keys(SOURCES).length})`)}>
          <p className="mb-4 text-[13px] leading-[1.5] text-text-2">{L(
            `${reported} publications vérifiées dans le rapport de recherche${added ? `, ${added} ajoutée${added > 1 ? 's' : ''} depuis` : ''}${guidance ? `, et ${guidance} recommandation${guidance > 1 ? 's' : ''} de santé` : ''}. Méta-analyses et essais randomisés en priorité.`,
            `${reported} publications checked in the research report${added ? `, ${added} added since` : ''}${guidance ? `, and ${guidance} piece${guidance > 1 ? 's' : ''} of health guidance` : ''}. Meta-analyses and randomized trials first.`,
          )}</p>
          <Card className="divide-y divide-line">
            {Object.values(SOURCES).sort((a, b) => a.authors.localeCompare(b.authors)).map((s) => (
              <a key={s.url} href={s.url} target="_blank" rel="noopener noreferrer" className="pressable block px-4 py-3 hover:bg-surface-2">
                <div className="flex items-start justify-between gap-3">
                  <p className="text-[14px] leading-[1.4] font-medium">{s.title}</p>
                  <ExternalLink size={14} className="mt-1 shrink-0 text-muted" aria-hidden />
                </div>
                <p className="mt-1 text-[13px] text-text-2">{s.authors} ({s.year}) · {s.journal}</p>
                <p className="mt-0.5 text-[12px] text-muted">{s.kind} · {s.id}{s.added ? L(' · ajoutée après le rapport', ' · added after the report') : ''}</p>
              </a>
            ))}
          </Card>
        </Disclosure>
      </div>
    </Screen>
  )
}

// ───────────────────────── Template editor ─────────────────────────

export function TemplateEditor({ type }: { type: WorkoutType }) {
  const tpl = useStore((s) => s.state.templates[type])
  const setup = useStore((s) => s.state.settings.setup)
  const { reorderTemplateExercise, resetTemplateOrder, removeTemplateExercise, addTemplateExercise } = useStore.getState()
  // At home, only what the equipment allows; at the gym, everything.
  const addable = Object.values(LIBRARY).filter((x) => !setup || doableAt(x.id, setup))
  const [edit, setEdit] = useState<number | null>(null)
  const [adding, setAdding] = useState(false)
  // The plan's live values: set from the training days on every change of the state.
  const factor = daysFactor()
  if (!tpl) return <Screen><Empty art="calendar" title={L('Séance introuvable', 'Workout not found')} action={<Button icon={<BookOpen size={18} aria-hidden />} onClick={() => navigate('calendrier/programme')}>{L('Voir le programme', 'View program')}</Button>}>{L('Reviens au programme pour choisir une fiche disponible.', 'Return to the program to choose an available workout.')}</Empty></Screen>
  const inSession = scaledSession(sessionSlots(tpl.exercises), factor)
  const canResetOrder = defaultExerciseOrder(type, tpl.exercises, setup).some((index, position) => index !== position)
  const meta = TYPE_META[type]
  return (
    <Screen>
      <Header art={workoutArt[type]}
        backTo="calendrier/programme"
        eyebrow={meta.fr !== meta.label ? meta.fr : undefined}
        title={meta.label}
        sub={L('Choisis un exercice pour modifier ses objectifs. Lift adapte ensuite l’effort et les séries à la période du programme.', 'Choose an exercise to edit its targets. Lift then adapts effort and sets to the program stage.')}
      />
      {factor > 1 && (
        <p className="-mt-2 mb-4 text-[13px] leading-[1.45] text-text-2">
          {L(
            `${plural(WEEK_DAYS, 'séance', 'séances')} par semaine : la séance prend plus de séries que la fiche (×${fmtNum(factor, 2)} sur l’ensemble), indiquées entre parenthèses.`,
            `${plural(WEEK_DAYS, 'workout', 'workouts')} a week: the workout takes more sets than the template (×${fmtNum(factor, 2)} overall), shown in brackets.`,
          )}
        </p>
      )}
      {tpl.exercises.length ? (
        <>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
            <p className="text-[13px] leading-5 text-text-2">{L('Glisse la poignée pour changer l’ordre.', 'Drag the handle to change the order.')}</p>
            <Button variant="outline" size="sm" icon={<RotateCcw size={16} aria-hidden />} disabled={!canResetOrder}
              aria-label={L('Rétablir l’ordre par défaut', 'Restore default order')}
              onClick={() => {
                resetTemplateOrder(type)
                useStore.getState().notify(L('Ordre rétabli. Exercices et réglages conservés.', 'Order restored. Exercises and settings kept.'))
              }}>
              {L('Ordre par défaut', 'Default order')}
            </Button>
          </div>
          <SortableExerciseList key={type} exercises={tpl.exercises} inSession={inSession} onEdit={setEdit} onMove={(from, to) => reorderTemplateExercise(type, from, to)} />
        </>
      ) : <Empty art={workoutArt[type]} title={L('Compose ta séance', 'Build your workout')}>{L('Ajoute un exercice pour préparer cette fiche.', 'Add an exercise to prepare this workout.')}</Empty>}
      <Button variant="outline" size="lg" full className="mt-3" icon={<Plus size={18} aria-hidden />} onClick={() => setAdding(true)}>{L('Ajouter un exercice', 'Add exercise')}</Button>

      {edit !== null && tpl.exercises[edit] && (
        <EditSheet
          ex={tpl.exercises[edit]}
          replacement={{ kind: 'template', type, index: edit }}
          onClose={() => setEdit(null)}
          onRemove={() => { removeTemplateExercise(type, edit); setEdit(null) }}
          onSave={(patch) => { useStore.getState().editTemplateExercise(type, edit, patch); setEdit(null) }}
        />
      )}
      <Sheet open={adding} onClose={() => setAdding(false)} icon={<Plus size={18} aria-hidden />} title={L('Ajouter un exercice', 'Add exercise')} tall>
        <div className="divide-y divide-line">
          {addable.map((x) => (
            <button key={x.id} type="button" aria-label={L(`Ajouter ${x.name}`, `Add ${x.name}`)} onClick={() => { addTemplateExercise(type, x.id); setAdding(false) }} className="pressable flex w-full items-center justify-between gap-3 px-1 py-3 text-left hover:bg-surface-2">
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-medium">{x.name}</span>
                <span className="block text-[13px] text-muted">{x.muscle}</span>
              </span>
              <span className="flex shrink-0 items-center gap-2"><LevelTag level={x.evidence.level} /><Plus size={18} className="text-signal-text" aria-hidden /></span>
            </button>
          ))}
        </div>
      </Sheet>
    </Screen>
  )
}

function EditSheet({ ex, replacement, onClose, onSave, onRemove }: { ex: TemplateExercise; replacement: ExerciseReplacementTarget; onClose: () => void; onSave: (p: Partial<TemplateExercise>) => void; onRemove: () => void }) {
  const [initial] = useState({
    weight: ex.target.weight === null ? '' : L(String(ex.target.weight).replace('.', ','), String(ex.target.weight)),
    sets: String(ex.target.sets),
    minReps: String(ex.target.minReps),
    maxReps: String(ex.target.maxReps),
    rest: String(ex.target.restSeconds),
    rir: ex.target.rir ?? '',
    technique: ex.technique ?? '',
  })
  const [v, setV] = useState(initial)
  const dirty = JSON.stringify(v) !== JSON.stringify(initial)
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setV((x) => ({ ...x, [k]: e.target.value }))
  const sets = parseNumber(v.sets)
  const minReps = parseNumber(v.minReps)
  const maxReps = parseNumber(v.maxReps)
  const weight = parseNumber(v.weight)
  const restSeconds = parseNumber(v.rest)
  const positiveInteger = (n: number | null): n is number => n !== null && Number.isInteger(n) && n > 0
  const integerError = L('Saisis un nombre entier supérieur à zéro.', 'Enter a whole number greater than zero.')
  const errors = {
    weight: v.weight.trim() && (weight === null || weight < 0) ? L('Saisis une charge égale ou supérieure à zéro.', 'Enter a load of zero or more.') : undefined,
    rest: restSeconds === null || !Number.isInteger(restSeconds) || restSeconds < 15 ? L('Saisis au moins 15 secondes, sans décimale.', 'Enter at least 15 seconds, without decimals.') : undefined,
    sets: positiveInteger(sets) ? undefined : integerError,
    minReps: positiveInteger(minReps) ? undefined : integerError,
    maxReps: !positiveInteger(maxReps) ? integerError : positiveInteger(minReps) && maxReps < minReps
      ? L('Le maximum doit être au moins égal au minimum.', 'The maximum must be at least the minimum.') : undefined,
  }
  const valid = !Object.values(errors).some(Boolean)
  const save = () => {
    if (!valid) return
    onSave({
      target: {
        weight: ex.unit === 'PDC' ? (takesLest(ex) ? weight || null : null) : weight,
        sets: sets!,
        minReps: minReps!,
        maxReps: maxReps!,
        restSeconds: restSeconds!,
        rir: v.rir || undefined,
      },
      technique: v.technique || undefined,
      nextTarget: undefined,
    })
  }
  return (
    <Sheet open dirty={dirty} onClose={onClose} icon={<Dumbbell size={18} aria-hidden />} title={ex.name} footer={<SheetAction>{(_close, confirmDiscard) => <div className="flex gap-2"><Button variant="danger" size="lg" closeSheet={confirmDiscard} onClick={onRemove} aria-label={L('Retirer l’exercice', 'Remove exercise')}><Trash size={16} /></Button><Button variant="primary" size="lg" className="flex-1" icon={<Check size={18} aria-hidden />} disabled={!valid} closeSheet={() => valid} onClick={save}>{L('Enregistrer', 'Save')}</Button></div>}</SheetAction>}>
      {alternativesFor(ex.exerciseId).length > 0 && <Disclosure className="mb-4" icon={<Repeat2 size={18} aria-hidden />} title={L('Alternatives à cet exercice', 'Exercise alternatives')}>
        <SheetAction>{(_close, confirmDiscard) => <ExerciseAlternatives exerciseId={ex.exerciseId} replacement={replacement} beforeReplace={confirmDiscard} onReplaced={onClose} />}</SheetAction>
      </Disclosure>}
      <div className="grid grid-cols-2 gap-3">
        {ex.unit !== 'PDC' && <Field label={L(`Charge (${ex.unit})`, `Load (${unitLabel(ex.unit)})`)} error={errors.weight} className="col-span-2"><MeasurementPicker icon={<Dumbbell />} label={L('Charge', 'Load')} unit={unitLabel(ex.unit)} value={v.weight} onChange={weight => setV(current => ({ ...current, weight }))} min={0} max={500} step={0.1} defaultValue={20} invalid={!!errors.weight} placeholder={L('À définir', 'Not set')} /></Field>}
        {takesLest(ex) && <Field label={L('Lest (kg)', 'Added load (kg)')} hint={L('Ajouté au poids du corps : ceinture, haltère, disque.', 'Added to your body weight: belt, dumbbell, plate.')} error={errors.weight} className="col-span-2"><MeasurementPicker icon={<Dumbbell />} label={L('Lest', 'Added load')} unit="kg" value={v.weight} onChange={weight => setV(current => ({ ...current, weight }))} min={0} max={150} step={0.1} defaultValue={0} invalid={!!errors.weight} placeholder={L('Aucun', 'None')} /></Field>}
        <Field label={L('Séries', 'Sets')} error={errors.sets}><input className={inputClass} inputMode="numeric" value={v.sets} onChange={set('sets')} /></Field>
        <Field label={L('Réserve visée', 'Target reps in reserve')} hint={L('Répétitions encore possibles à la fin de la série.', 'Reps you could still do at the end of the set.')}><input className={inputClass} value={v.rir} onChange={set('rir')} placeholder="1–2" /></Field>
        <Field label={L('Répétitions min.', 'Min reps')} error={errors.minReps}><input className={inputClass} inputMode="numeric" value={v.minReps} onChange={set('minReps')} /></Field>
        <Field label={L('Répétitions max.', 'Max reps')} error={errors.maxReps}><input className={inputClass} inputMode="numeric" value={v.maxReps} onChange={set('maxReps')} /></Field>
        <Field label={L('Repos (s)', 'Rest (s)')} error={errors.rest} className="col-span-2"><MeasurementPicker icon={<Timer />} label={L('Repos', 'Rest')} unit="s" value={v.rest} onChange={rest => setV(current => ({ ...current, rest }))} min={15} max={900} step={15} defaultValue={120} invalid={!!errors.rest} /></Field>
        <Field label={L('Réglage machine / note', 'Machine setting / note')} className="col-span-2"><textarea className={cx(inputClass, 'h-20 resize-none py-2.5')} value={v.technique} onChange={set('technique')} placeholder={L('Ex. : siège 4, pieds repère 4–5', 'E.g. seat 4, feet on mark 4–5')} /></Field>
      </div>
      {ex.note && <p className="mt-3 text-[13px] text-muted">{L(`Programme : ${ex.note}`, `Program: ${ex.note}`)}</p>}
      <div className="mt-3 flex flex-wrap gap-2">{ex.focus ? <Tag tone="outline">{L('Zone prioritaire : +1 série dès le bloc 2', 'Priority area: +1 set from block 2')}</Tag> : ex.volumeTag === 'priority' && <Tag tone="outline">{L('Muscle prioritaire : +1 série dès le bloc 2', 'Priority muscle: +1 set from block 2')}</Tag>}{ex.volumeTag === 'calves' && <Tag tone="outline">{L('Mollets : +1 série dès le bloc 3', 'Calves: +1 set from block 3')}</Tag>}</div>
    </Sheet>
  )
}
