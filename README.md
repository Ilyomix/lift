# Lift

A hypertrophy training app for iPhone and iPad, with Spartan Workout's sessions and a research-based engine, free on the App Store, and a web app you can install on any phone.

**App Store: https://apps.apple.com/app/id6818697874** · **Web app: https://ilyomix.github.io/lift/**

## What it is

You tell Lift where you train, on which days, a few body measurements and the look you want by a given date. It lays out the whole plan (recomposition, a cut if needed, then a stabilization ending on that date, in blocks separated by deloads). Then it guides each session set by set, times your rests and adjusts your loads from what you actually lift.

- **On the App Store** for iPhone and iPad (iOS 16.2 or later), free, with no ads and no in-app purchases: [Lift — Strength Training](https://apps.apple.com/app/id6818697874). The iOS app keeps the session and the rest timer on the lock screen and in the Dynamic Island (Live Activities), and its end-of-rest notifications offer +30 s and Resume.
- **Installable PWA**: open https://ilyomix.github.io/lift/ in Safari, then Share → Add to Home Screen. It then runs full screen and offline, and can receive notifications. A backup exported from the web app imports into the iOS app.
- **Bilingual**: French and English. It follows the phone's language, and you can switch in Settings.
- **Private**: no account, everything is stored on the device.

## Features

- **Onboarding**: language; gym or home training (home equipment: dumbbells, bench, pull-up bar, bands; body weight is always available); training days; body (sex, age, height, weight, optional waist); then either a look, up to three optional priority zones and a goal date, or maintenance mode with no date, with a preview of the plan. You can also start by importing a backup.
- **Program**: the sessions of [Spartan Workout](https://www.spartan-workout.com/program)'s gym mass-gain program, in the version for your number of training days: 3 days (push / pull / legs), 4 days or 5 days (sessions by muscle group), plus its one-session full body as an extra workout that does not move the rotation. The rotation runs continuously over your training days. With one or two days, the 3-day sessions take more sets so that the week keeps what it can (the “Longer sessions” setting, on by default; off keeps the program's sessions); with six or seven, the 5-day rotation comes round faster. Lift's own engine stays on top: automatic loads, effort by week of the block, deloads, priority sets, calendar and nutrition. Exercise alternatives combine Lift's own with the site's swaps for the same muscle. At home, each gym exercise of the program is replaced by the best version your equipment allows; you can switch between gym and home in Settings, and your gym sessions come back as they were. Sessions are editable.
- **Guided sessions**: the day's prescription for each exercise (sets, rep range, RIR (reps in reserve), rest, load), your last performance, clean reps, failure / technique / pain flags, supersets and exercise swaps. Machine loads and history are kept per gym; free weights are shared.
- **Machine taken**: one tap on the exercise card offers three ways on. Do it later in the workout (the next exercise comes up and this one returns once the others are done), replace it for this workout only (the hip thrust, for instance, has a Smith machine version, a barbell glute bridge on the floor, a dumbbell version, a single-leg version and the glute-focused back extension), or move it to the next workout, whatever its type. A moved exercise joins the end of that workout with the same prescription, so the week keeps its sets. Its load still follows its own sheet, and it waits a week at most. Restoring it, or discarding the workout it was moved from, cancels the move. The preview of the next workout lists it and can leave it out.
- **Automatic loads**: double progression after each session. When every set reaches the top of the range, the load goes one step above the load really lifted; when every set falls under it, the load goes down. A step is about 2.5 % of the load and at least the equipment's smallest jump: barbells and plate-loaded machines move by 2.5 kg under 100 kg (1.25 kg plates) and by 5 kg above. A set pushed past the planned effort (logged RIR, or a failure) counts for fewer reps, so effort alone never raises a load. On a machine whose loads fall off the standard 2.5 kg steps, the loads already used on it are proposed again. Dips, pull-ups, chin-ups and back extensions take added load: 2.5 kg more at the top of the range. A trial session sets the starting load. Within a session, the next sets follow the one just done. Sessions are compared on the sets they share, and on the estimated level when a load changed. A drop counts from one rep per set on average (less is the normal variation from one session to the next): two such drops in a row remove a set until the end of the block, and a general drop offers an early deload, which can be cancelled. An exercise that two sessions have in the same rep range and at the same load moves in both at once (sheets that already differ each keep their own load until they meet); with two different ranges, each is compared within its own. Pain that comes back and four sessions without progress are flagged at the end of the session. Each exercise of a finished workout says what it did to its load: the new load, or how many sets reached the top of the range and the load that comes next. Every change can be undone or applied later from the session that made it, and the last finished session can be reopened to fix a set: its verdicts and its changes are worked out again. The dated RIR prescription takes precedence over template effort. Bonus sets remain in the history and volume totals, but cannot validate a heavier load. Changes of machine context, rest, rep range, program or preceding muscle work create a contextual comparison instead of a fatigue alert. Backdated workouts never read future performances.
- **Rest timer**: seven-segment dial, sound and vibration, screen kept awake, and a notification that arrives even with the phone locked (a push notification in the web app, a local notification and a Live Activity in the iOS app).
- **Calendar**: blocks, deloads, phases and holidays up to the goal date. A missed session shifts the rotation instead of being skipped. Pauses (holiday, illness, injury…) end with return-to-training rules. Reminders for sessions, weigh-ins, waist, photos, deloads and phases export as an `.ics` file for the phone's calendar.
- **Visual goal**: four looks, from athletic to shredded, each defined by a body-fat range. Lift estimates body fat and a target-weight range assuming current lean mass is maintained; prospective muscle gains never shorten the calendar. Recent weight is required. The cut length accounts for its energy-capped conservative pace and non-cutting breaks. Visual outcomes are not guaranteed. It then checks that the cut fits before your goal date (or proposes a later date) and gives up to three priority zones an extra set: the screen lists the exercises that take it and the date it starts (week 3 of block 2 if performance is rising, week 1 of every cut block). Before the cut starts, a new waist measurement that changes its length by three weeks or more prompts you to update the goal.
- **Nutrition**: protein follows your 7-day average weight. Calorie advice uses recent, distinct-day weigh-ins (at least six over fourteen days for a trend) and waits after adjustments; absent nutrition entries are not interpreted as fasting. The visual calendar assumes no future lean-mass gain, uses the conservative loss pace, and counts diet breaks and holidays separately. Both the weight projection and calorie advice share an approximate 500 kcal/day deficit budget (7,700 kcal/kg is a modelling assumption, not a physiological guarantee). Ordinary 150 kcal reductions are clipped to the remaining estimated budget and to the calorie floor; at that floor the app asks for a review rather than more restriction or compensatory exercise. The sized first step still asks whether the preceding weeks were representative. Body weight never changes training loads.
- **Progress**: estimated 1RM per exercise, 7-day average weight against the plan's path, body measurements, hard sets per muscle per week against the 10–20 band, and before/after photos.
- **AI coach** (optional): send a session or whole-program brief to the AI assistant of your choice, then paste its reply back. The program brief gives each sheet load with its step, the week's effort target, and for each recent exercise the day's target, the sets with their reps in reserve and flags, alternatives and moved exercises, and the app's load decision. The JSON plan update is previewed before it applies.
- **Exercise sheets**: a 3D demonstration with the target muscles and front and back views, technique cues, the evidence behind the exercise, alternatives, and a YouTube search or your own video. The encyclopedia (More → Training) lists all 101 exercises, searchable and filtered by muscle and equipment.
- **Backups**: JSON export and import, photos included. Golgoth backups import as they are. Data from the older Golgoth Tracker can be moved onto the program with loads and history kept. A backup of the earlier research program moves onto the Spartan sessions on import, loads and history kept, its former sheets archived.

## Evidence base

The rules come from a research report dated 26 September 2026. It cites 31 publications, all checked; studies the report could not verify are left out. Six more, checked since, support three rules the report does not cover: weeks of fewer than five sessions, the margin of the fatigue signal, and the size of a cut's full calorie step. One piece of general health guidance backs the floor of the calorie advice, a guard rather than a finding. They are all listed in the app and in [`src/lib/research.ts`](src/lib/research.ts), each rule tagged with its level of evidence.

| Topic | Rule in Lift | Evidence |
|---|---|---|
| Volume | 10–20 hard sets per muscle per week, counted fractionally (direct set 1, indirect 0.5), as a benchmark: the Spartan sessions go above it for chest, back and arms at 4 and 5 days and below it for calves and hamstrings, as the program screen shows | Strong |
| Frequency, split | Spartan Workout's split for 3, 4 or 5 days (each muscle once or twice a week); at equal volume, frequency and split change little | Strong |
| Fewer than 3 days | The 3-day sessions with sets ×1.5, at most about 11 per muscle per session | Moderate |
| Effort | RIR 1–2 on compound lifts, 0–1 on isolation; within a block, week 1 at RIR 3, week 2 at RIR 2, last week 0–1 | Strong |
| Reps | 6–12 on compound lifts, 10–20 on isolation | Strong |
| Rest | At least 90 s; 2–3 min on compound lifts | Moderate |
| Machines | As good as free weights for muscle growth | Strong |
| Range of motion | Full range, with emphasis on the stretched position | Moderate |
| Progression | Double progression, no complex periodization | Strong |
| Fatigue signal | Two drops in a row of one rep per set or more: one set fewer until the end of the block | Expert opinion; the margin is measured |
| Deloads | One lighter week every ~6 weeks: half the sets, loads −10 %, RIR 3–4 | Expert opinion |
| Breaks | One to three weeks off cost little | Moderate |
| Cut | −0.5 to −0.7 % of body weight per week, deficit ≤ 500 kcal/day | Moderate |
| Protein | ≥ 1.6 g/kg/day (Lift aims for about 2 g/kg, a little more during the cut) | Strong |
| Creatine | 5 g/day | Moderate |

Five sessions a week are not optimal in themselves: at equal volume, training a muscle once, twice or three times a week gives similar growth. The sessions come from Spartan Workout's program, which has a version for 3, 4 and 5 days; Lift takes the one for your days. With one or two training days, Lift keeps the 3-day rotation and moves the sets of the missing sessions into the others (about 75–100 minutes a session). One limit: past about 11 sets for a muscle in one session no extra gain can be detected (a preprint, not yet peer-reviewed), so added sets stop there. Two days hold about 76 % of the 3-day week's volume. Loads still go up on the sets of the session sheet, not on the added ones. Supersets of opposing exercises shorten a session by about a third for similar growth (from only three long-term studies), at a higher perceived effort.

The fatigue signal has a margin. At a fixed load, the reps of a set move by 0.7 to 1.1 from one week to the next with no change of level (24 trained lifters on the bench press), and a change in one person is likely real only beyond 1.5 to 2 times that. So a drop counts from one rep per set on average, and from two reps in all. This applies the two figures rather than quoting a result: the study measured single sets to failure on one exercise, and the threshold assumes that part of the variation is specific to each set. Simulated on the app's own code over blocks of five sessions, with three sets or more and half of the variation shared by the sets of a day: a lifter whose level does not move gets a false alert on an exercise in about 1 to 6 % of blocks instead of about 30 %, at the cost of sensitivity to small declines (a loss of one rep per set at every session is caught in about half the blocks, one and a half in about four out of five, two almost always). If all the sets of a day always moved together, the margin would change nothing.

**The plan** is built backwards from the goal date, which can be 8 weeks to 5 years away:

- **Stabilization**: about 2.5 weeks, ending on the goal date.
- **Cut**: just before it, as long as your look needs, capped by the time available.
- **Recomposition**: fills the time from the start.

**Maintenance mode** has no goal date: blocks of about five weeks and their deloads follow each other with no end, the Christmas weeks at maintenance, with no cut and no stabilization, and calories aim for a stable weight. The calendar is laid out to the end of next year's holidays and grows each year without moving the blocks already planned. Onboarding and Settings → Goal switch between the two; the goal date is kept for when you come back to it.

Blocks last about five weeks, each followed by a deload week; the last block of a phase hands over to the next phase instead. The Christmas weeks become maintenance, and in a long cut the middle deload doubles as a diet break. After a break, the return scales with its length:

- **1–2 weeks off**: two sessions at −5 to −10 % load.
- **2–3 weeks off**: one week run like week 1.
- **More than 3 weeks off**: two restart weeks.

**Estimates**: body fat comes from waist and height (relative fat mass, Woolcott & Bergman 2018). At onboarding without a waist measurement, it comes from BMI, age and sex instead (Deurenberg 1991). Starting calories come from Mifflin–St Jeor (1990). Your weight trend and waist then correct these estimates.

**Limits**: muscle-length trials mostly involve beginners over 8–12 weeks, and the meta-analyses mostly include young men. Deload frequency, the diet break and the return thresholds are expert opinion. Lift is not medical advice.

## Audit safeguards

The first load/machine-context audit is covered by synthetic regression fixtures. At upgrade, derived comparison messages are recalculated once; unsupported legacy automatic one-set reductions are removed. Raw repetitions, weights, notes, dates, photos and chosen load targets are preserved. Optional sets require confirmation, the session clearly displays today's RIR, and the post-session report distinguishes recorded effort from missing values. New user-facing messages use the existing `L(fr, en)` mechanism and stored app-generated text follows language switches without translating personal notes.

The 10–20 weekly-set band is a programming reference, not a mandatory minimum for every person or muscle. Workout sheets remain editable. The fixed starting split and volume are not claimed to be individually optimal.

## Privacy

- Sessions, measurements, photos and settings stay on the device, in IndexedDB. There is no account and no analytics.
- The iOS app collects no data (its App Store privacy label is “Data Not Collected”): its notifications and Live Activities are local, and a video you pin to an exercise opens in YouTube or the browser when you select it.
- The web app has one exception, when lock-screen notifications are on. For each rest, the push subscription and the notification text are sent to the [push server](push/README.md), which keeps a cache entry for one hour at most. A video you pin there loads from YouTube's privacy-enhanced domain (youtube-nocookie.com).
- Backups and coach briefs leave the phone only when you export or share them.

## Development

```bash
git clone https://github.com/Ilyomix/lift.git && cd lift
npm install
npm run dev         # http://localhost:5173/lift/
npm test            # logic tests (node:test + tsx, no DOM)
npm run typecheck   # tsc --noEmit
npm run build       # typecheck, then the PWA build in dist/
npm run preview     # serves dist/ at http://localhost:4173/lift/
```

- **Node 22**, as in CI.
- **Base path**: `/lift/` by default; set `LIFT_BASE` to build for another path, e.g. `LIFT_BASE=/ npm run build`.
- **Service worker**: offline mode and push notifications need it, and the dev server doesn't run it. Test those with `npm run build && npm run preview`.
- **iOS and Android**: Capacitor projects in `ios/` and `android/`, with a native Live Activity on iOS and an ongoing notification on Android. `npm run native:ios` builds the web bundle, syncs it and opens Xcode; see [native workout tracking](docs/native-activities.md).
- **Translations**: every string is written inline, French first, e.g. `L('Repos terminé', 'Rest over')`, so neither language can miss one.
- **Stack**: Vite 8 · React 19 · TypeScript · Tailwind CSS 4 · Zustand · idb-keyval (IndexedDB) · vite-plugin-pwa (Workbox) · Three.js · Capacitor 8 · Swift (ActivityKit, WidgetKit, App Intents) · Lucide · NumberFlow.

| Path | Contents |
|---|---|
| `src/lib/program.ts` | Program, plan generator, calendar engine, home versions of the exercises |
| `src/lib/research.ts` | Sources and evidence levels |
| `src/lib/training.ts` | Load decisions, comparisons, volume per muscle |
| `src/lib/stats.ts` | Weight trend, protein and calorie targets |
| `src/lib/visual.ts` | Visual goal: body fat, target weight, cut length, priority zones |
| `src/lib/onboarding.ts` | First run → complete initial state |
| `src/screens/`, `src/components/` | Interface |
| `tests/` | Logic tests |
| `public/push-sw.js` | Push handler, imported by the Workbox service worker |
| `push/` | Push server (Vercel) |
| `scripts/icons.py` | App icon generator (Pillow) |
| `scripts/og.html`, `scripts/og.py` | Link-preview image (`public/og.png`, 1200 × 630), rendered with Playwright |

## Deployment

Every push to `main` (or a manual run) triggers [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml): Node 22, `npm ci`, `npm test`, `npm run build`, then `dist/` is published to GitHub Pages. A failing test stops the deploy.

- In the repository settings, Pages → Source must be **GitHub Actions**.
- The site is served at https://ilyomix.github.io/lift/, so the base path `/lift/` matches the repository name.
- Installed apps offer each new version through an in-app update prompt.

## Push server

The end-of-rest notification with the phone locked comes from a small Vercel server in [`push/`](push/README.md) (Node 22, `web-push`). It runs at https://golgoth-push.vercel.app, an internal address that kept its original name. The server's VAPID keys are set as Vercel environment variables (`VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`) and never appear in the repository.

The client side is [`src/lib/push.ts`](src/lib/push.ts) and [`public/push-sw.js`](public/push-sw.js). On iPhone, notifications need the app installed on the Home Screen. Endpoints and deployment are covered in [`push/README.md`](push/README.md).

## Credits

- Anatomical exercise model: [MakeHuman / MPFB](https://github.com/makehumancommunity/mpfb2), CC0-1.0. Reproducible source and region mapping: [exercise athlete](docs/assets/exercise-athlete.md).
- Geologica font: SIL Open Font License (`src/assets/fonts/Geologica-LICENSE.txt`).
- DSEG7 font: SIL Open Font License, © keshikan (`src/assets/fonts/DSEG-LICENSE.txt`).

Author: [Ilyomix](https://github.com/Ilyomix).
