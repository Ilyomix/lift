import { Group, Vector3, type Mesh } from 'three'
import { placeBetween } from './exerciseModelEquipment'
import type { Point } from './exerciseModelRig'
import type { ExerciseContext, ExerciseMotion } from './exerciseModelTypes'

export const ARM_EXERCISES = new Set([
  'triceps-overhead-rope', 'triceps-rope', 'ez-curl', 'preacher-curl',
  'seated-db-curl', 'incline-db-curl', 'db-overhead-extension', 'band-overhead-extension',
  'band-pushdown', 'db-skull-crusher', 'db-curl', 'band-curl', 'barbell-curl', 'hammer-curl',
  'skull-crusher', 'concentration-curl',
])
const sides = [-1, 1]
const footRotation: Point[] = [[0, 0, 0], [0, 0, 0]]
const pair = (fn: (side: number, index: number) => Point) => sides.map(fn)

/** Elbows remain on a fixed arc centre; shoulder motion never impersonates a curl. */
export function createArmExercise(id: string, context: ExerciseContext): ExerciseMotion | null {
  const motion = buildArmExercise(id, context)
  if (motion) context.body.calibrateTwistFromPose(() => motion.update(0))
  return motion
}

function buildArmExercise(id: string, { body, equipment: e }: ExerciseContext): ExerciseMotion | null {
  if (!ARM_EXERCISES.has(id)) return null
  if (id === 'concentration-curl') return concentrationCurl({ body, equipment: e })
  const curl = ['ez-curl', 'barbell-curl', 'preacher-curl', 'seated-db-curl', 'incline-db-curl', 'db-curl', 'hammer-curl', 'band-curl'].includes(id)
  // The straight bar follows the EZ bar's arc; the hammer curl the dumbbell curl's.
  const barCurl = id === 'ez-curl' || id === 'barbell-curl'
  const hammer = id === 'hammer-curl'
  const seated = ['preacher-curl', 'seated-db-curl', 'incline-db-curl'].includes(id)
  const incline = id === 'incline-db-curl'
  const preacher = id === 'preacher-curl'
  const dumbbellCurl = ['seated-db-curl', 'incline-db-curl', 'db-curl', 'hammer-curl'].includes(id)
  // The EZ-bar skull crusher shares the dumbbell version's elbow arc; the bar joins the hands.
  const skull = id === 'db-skull-crusher' || id === 'skull-crusher'
  const overhead = id.includes('overhead')
  const cableOverhead = id === 'triceps-overhead-rope'
  const band = id.startsWith('band-')
  const rope = id === 'triceps-rope' || id === 'triceps-overhead-rope'
  const lean = skull ? -Math.PI / 2 : incline ? -0.55 : cableOverhead ? .30 : band && overhead ? .12 : overhead ? .04 : 0
  const overheadUpperAngle = cableOverhead ? .45 : band ? .25 : .15
  const hips: Point = [0, skull ? 0.13 : seated ? 0.695 : cableOverhead ? .94 : band && overhead ? .95 : .9828, 0]
  const feet = skull
    ? pair(side => [side * 0.17, 0.077, 0.57])
    : pair(side => [side * 0.19, 0.077, seated ? 0.43 : cableOverhead ? (side < 0 ? -.27 : .28) : band && overhead ? (side < 0 ? -.24 : .18) : .015])
  const knees = skull ? pair(side => [side * 0.17, 0.48, 0.25]) : pair((side, i) => [side * 0.18, 0.49, seated ? .43 : cableOverhead ? feet[i][2] * .5 + .05 : .04])
  // The exported athlete is 1.82 m; shoulders are measured from its bind pose.
  const shoulders = pair(side => [side * 0.19224,
    hips[1] + 0.47496 * Math.cos(lean) - 0.01389 * Math.sin(lean),
    hips[2] + 0.47496 * Math.sin(lean) + 0.01389 * Math.cos(lean)])
  const elbows = shoulders.map((shoulder, i): Point => {
    const length = body.measures.arms[i][0]
    // A hanging dumbbell needs room outside the thigh and the bench edge.
    // Mild shoulder abduction keeps the full weight clear throughout the curl.
    const x = sides[i] * (dumbbellCurl || preacher ? .30 : id === 'band-curl' ? .26 : !curl && !overhead && !skull ? .25 : skull ? .225 : id === 'db-overhead-extension' ? .15 : .215)
    const span = Math.sqrt(length * length - (x - shoulder[0]) ** 2)
    if (skull) return [x, shoulder[1] + span, shoulder[2]]
    // Raised upper arms remain slightly in front of the torso. The old
    // negative-Z pole forced the elbows behind the ears throughout the rep.
    if (overhead) return [x, shoulder[1] + span * Math.cos(overheadUpperAngle), shoulder[2] + span * Math.sin(overheadUpperAngle)]
    if (preacher) return [x, shoulder[1] - span * Math.cos(0.8), shoulder[2] + span * Math.sin(0.8)]
    if (barCurl) return [x, shoulder[1] - span * Math.cos(.20), shoulder[2] + span * Math.sin(.20)]
    if (!curl) return [x, shoulder[1] - span * Math.cos(.22), shoulder[2] + span * Math.sin(.22)]
    return [x, shoulder[1] - span, shoulder[2]]
  })

  if (seated) {
    e.block([0, 0.515, 0.03], [0.38, 0.07, 0.36])
    e.bar([0, 0.045, 0.02], [0, 0.48, 0.02], 0.035)
    e.bar([-0.28, 0.04, -0.16], [0.28, 0.04, -0.16], 0.03)
    e.bar([-0.28, 0.04, 0.28], [0.28, 0.04, 0.28], 0.03)
    if (!preacher) {
      const backCenter: Point = [0, hips[1] + 0.25 * Math.cos(lean), (incline ? -0.19 : -0.13) + 0.25 * Math.sin(lean)]
      e.block(backCenter, [0.32, 0.59, 0.07], lean)
      e.bar([0, 0.08, backCenter[2]], [0, backCenter[1], backCenter[2]], 0.026)
    } else {
      // Split pads centred under the elbows leave the armpits/torso clear;
      // pivots and levers sit outside the animated forearms.
      for (const side of sides) {
        e.block([side * .30, 1.012, .032], [.16, .05, .24], .80)
        e.bar([side * .40, .05, .22], [side * .40, .94, .12], .026)
        e.bar([side * .40, .94, .12], [side * .30, .99, .01], .022)
      }
      e.bar([-.43, .035, -.16], [.43, .035, -.16], .03)
      e.block([0, 0.49, 0.58], [0.24, 0.64, 0.18], 0, e.rubber)
    }
  }
  if (skull) e.block([0, -0.011, -0.05], [0.73, 0.022, 2.02], 0, e.rubber)

  const dumbbells = ['seated-db-curl', 'incline-db-curl', 'db-curl', 'hammer-curl', 'db-skull-crusher'].includes(id)
    ? [e.dumbbell(), e.dumbbell()] : []
  const singleDumbbell = id === 'db-overhead-extension' ? e.dumbbell() : undefined
  const bar = barCurl || preacher || id === 'skull-crusher' ? new Group() : undefined
  if (bar) {
    e.root.add(bar)
    if (id === 'ez-curl') {
      const profile: Point[] = [[-.57, 0, 0], [-.39, 0, 0], [-.27, .035, .035], [-.14, 0, 0], [.14, 0, 0], [.27, .035, .035], [.39, 0, 0], [.57, 0, 0]]
      for (let i = 1; i < profile.length; i++) bar.add(e.bar(profile[i - 1], profile[i], 0.014))
      for (const side of sides) bar.add(e.plate([side * 0.48, 0, 0], 0.11, 0.05))
    } else if (id === 'barbell-curl' || id === 'skull-crusher') {
      bar.add(e.bar([-.62, 0, 0], [.62, 0, 0], 0.014))
      for (const side of sides) bar.add(e.plate([side * 0.50, 0, 0], 0.11, 0.05))
    } else bar.add(e.bar([-.40, 0, 0], [.40, 0, 0], 0.017, e.grip))
  }
  const pivots: Point[] = preacher ? elbows.map((elbow, i) => [sides[i] * .40, elbow[1], elbow[2]]) : []
  const levers: Mesh[] = pivots.map(pivot => e.bar(pivot, [pivot[0], .7, .45], .022))
  for (const at of pivots) {
    e.bar(at, [at[0], .15, .34], .022)
    const pivot = e.plate(at, .045, .07)
    pivot.material = e.metal
  }

  const handles = band || rope ? [e.handle(), e.handle()] : []
  let anchor: Point | undefined
  const ropes: Mesh[] = []
  const bandBase = (i: number): Point => anchor ?? [sides[i] * .24, .025, .03]
  let cable: Mesh | undefined
  if (rope) {
    anchor = overhead ? [0, .33, -.685] : [0, 2.12, .81]
    e.tower([0, 0, overhead ? -.90 : anchor[2]], overhead ? 1.58 : 2.18)
    if (overhead) {
      e.bar([0, .28, -.90], [0, .28, -.72], .025)
      e.pulley([0, .28, -.72])
    }
    cable = e.cable(anchor, [0, 1.2, 0.25])
    ropes.push(e.cable([0, 1.2, 0.25], [-0.15, 1.1, 0.3]), e.cable([0, 1.2, 0.25], [0.15, 1.1, 0.3]))
  } else if (band) {
    if (id === 'band-pushdown') {
      anchor = [0, 2.10, 0.8]
      e.bar([0, 0.025, .83], [0, 2.18, .83], 0.025)
      e.bar([-.18, 2.10, .8], [.18, 2.10, .8], 0.02)
    } else if (overhead) {
      // A low fixed anchor keeps both free strands straight behind the body.
      // Routing them over a floating shoulder guide produced a false kink.
      anchor = [0, .20, -.80]
      e.block([0, .025, -.85], [.36, .05, .24], 0, e.metal)
      e.bar([-.08, .05, -.85], [-.08, .20, -.80], .02)
      e.bar([.08, .05, -.85], [.08, .20, -.80], .02)
      e.bar([-.08, .20, -.80], [.08, .20, -.80], .02)
    }
    for (let i = 0; i < 2; i++) {
      const base = bandBase(i)
      ropes.push(e.cable(base, [sides[i] * .18, 1, .12]))
    }
  }

  return {
    camera: skull ? [2.8, 2.0, 1.7] : incline ? [3.3, 1.55, 3.0] : cableOverhead ? [3.8, 1.9, 2.6] : [2.65, 1.70, 3.8],
    target: skull ? [0, 0.25, -0.12] : [0, overhead || rope || id === 'band-pushdown' ? 1.04 : seated ? 0.81 : 0.91, 0.03],
    height: skull ? 1.72 : overhead || rope || id === 'band-pushdown' ? 2.35 : seated ? 1.85 : 2.04,
    update(t) {
      const overheadAngle = overheadUpperAngle - 2.15 + 1.95 * t
      const targets = elbows.map((elbow, i): Point => {
        const wristX = skull ? sides[i] * (bar ? .20 : .235) : overhead ? sides[i] * (singleDumbbell ? .045 : .18) : curl ? sides[i] * (dumbbellCurl ? .37 : preacher ? .30 : id === 'band-curl' ? .32 : id === 'ez-curl' ? .245 : id === 'barbell-curl' ? .26 : .22) : sides[i] * (.18 + .13 * t)
        const length = Math.sqrt(Math.max(0.01, body.measures.arms[i][1] ** 2 - (wristX - elbow[0]) ** 2))
        // Lying, the forearms stop at the rig's slight lockout bend. Driven
        // straight, the hands outran the arm and the forearms rolled at the top.
        const angle = curl ? (preacher ? .78 + 1.78 * t : barCurl ? .34 + 1.84 * t : .13 + 2.05 * t) : overhead ? overheadAngle : skull ? -1.42 + 1.30 * t : 1.48 - 1.12 * t
        return [wristX, elbow[1] + (curl || !overhead && !skull ? -1 : 1) * length * Math.cos(angle), elbow[2] + length * Math.sin(angle)]
      })
      // Two open palms support the upper head. A slight tilt near extension
      // limits wrist dorsiflexion while the dumbbell stays almost upright.
      const supportTilt = overheadAngle - 1.10 + Math.PI / 2
      const tiltBlend = .16
      const tiltProgress = Math.max(0, Math.min(1, (supportTilt + tiltBlend) / (2 * tiltBlend)))
      // Join the flat support to its final linear tilt with matching velocity
      // and acceleration. The former hard max kicked the wrists mid-rep.
      const supportAngle = -Math.PI / 2 + (supportTilt >= tiltBlend ? supportTilt : tiltBlend * tiltProgress ** 3 * (2 - tiltProgress))
      const supportAlong = new Vector3(0, Math.cos(supportAngle), Math.sin(supportAngle))
      const supportNormal = new Vector3(0, -supportAlong.z, supportAlong.y)
      const gripAxes: Point[] = curl && !hammer
        ? pair(side => [side * Math.sin(.18 + 1.39 * t), 0, Math.cos(.18 + 1.39 * t)])
        : singleDumbbell ? pair(side => [-side, 0, 0]) : targets.map((target, i): Point => {
          // A neutral grip rotates with elbow flexion. Projecting a fixed
          // vertical axis becomes singular near extension and rolls the hands
          // sideways; the sagittal tangent stays perpendicular and continuous.
          const along = new Vector3(...target).sub(new Vector3(...elbows[i])).normalize()
          return [0, overhead || skull ? -along.z : along.z, overhead || skull ? along.y : -along.y]
        })
      if (bar || id === 'band-curl') for (let i = 0; i < 2; i++) gripAxes[i] = [sides[i], 0, 0]
      // Use the same orthogonal palm frame for the weight and the fingers.
      for (let i = 0; i < 2; i++) {
        const along = singleDumbbell ? supportAlong : new Vector3(...targets[i]).sub(new Vector3(...elbows[i])).normalize()
        const axis = new Vector3(...gripAxes[i])
        axis.addScaledVector(along, -axis.dot(along))
        if (axis.lengthSq() < 1e-6) axis.set(1, 0, 0)
        gripAxes[i] = axis.normalize().toArray() as Point
      }
      const result = body.pose(hips, lean, knees, feet, targets, elbows, {
        footRotations: footRotation, grip: !singleDumbbell, openHands: !!singleDumbbell, gripAxes,
        gripDirections: singleDumbbell ? pair(() => supportAlong.toArray() as Point) : undefined,
      })
      for (let i = 0; i < dumbbells.length; i++) {
        dumbbells[i].position.copy(result.hands[i])
        dumbbells[i].quaternion.setFromUnitVectors(new Vector3(1, 0, 0), new Vector3(...gripAxes[i]).normalize())
      }
      if (singleDumbbell) {
        singleDumbbell.position.copy(result.hands[0]).add(result.hands[1]).multiplyScalar(.5).addScaledVector(supportNormal, -.043)
        singleDumbbell.quaternion.setFromUnitVectors(new Vector3(1, 0, 0), supportNormal)
      }
      if (bar) {
        bar.position.copy(result.hands[0]).add(result.hands[1]).multiplyScalar(.5)
        if (id === 'ez-curl') {
          const gripBend = .035 * Math.min(1, Math.max(0, (Math.abs(result.hands[0].x) - .14) / .13))
          bar.position.add(new Vector3(0, -gripBend, -gripBend))
        }
        if (preacher) for (let i = 0; i < levers.length; i++) placeBetween(levers[i], pivots[i], [pivots[i][0], bar.position.y, bar.position.z])
      }
      for (let i = 0; i < handles.length; i++) {
        handles[i].position.copy(result.hands[i])
        handles[i].quaternion.setFromUnitVectors(new Vector3(0, 1, 0), new Vector3(...gripAxes[i]).normalize())
      }
      if (rope && anchor && cable) {
        const join = result.hands[0].clone().add(result.hands[1]).multiplyScalar(.5)
        join.add(overhead ? new Vector3(0, -.10, -.09) : new Vector3(0, .16, .075))
        placeBetween(cable, anchor, join)
        ropes.forEach((strand, i) => placeBetween(strand, join, result.hands[i]))
      } else if (band) {
        ropes.forEach((strand, i) => {
          const base = bandBase(i)
          placeBetween(strand, base, result.hands[i])
        })
      }
    },
  }
}

/** Seated at the end of a bench, legs apart, trunk forward: the working elbow (+X) rests
 * against the inside of the thigh and stays there while the forearm curls the dumbbell
 * toward the shoulder. The other hand rests on its knee. */
function concentrationCurl({ body, equipment: e }: ExerciseContext): ExerciseMotion {
  e.bench([0, .515, -.42], 0, 1.0)
  const dumbbell = e.dumbbell()
  const hips: Point = [0, .695, 0], lean = .78
  const shoulder = new Vector3(.19224, hips[1] + .47496 * Math.cos(lean) - .01389 * Math.sin(lean), hips[2] + .47496 * Math.sin(lean) + .01389 * Math.cos(lean))
  const [upperArm, forearm] = body.measures.arms[1]
  const down = new Vector3(-.10, -1, .16).normalize()
  const elbow = shoulder.clone().addScaledVector(down, upperArm)
  // The forearm turns in the plane of the upper arm and the direction ahead of it.
  const ahead = new Vector3(-.30, 0, 1).addScaledVector(down, -new Vector3(-.30, 0, 1).dot(down)).normalize()
  const hinge = down.clone().cross(ahead).normalize()
  const knees = pair(side => [side * .36, .62, .40])
  const feet = pair(side => [side * .36, .078, .48])
  const restingHand: Point = [-.27, .64, .33]
  return {
    camera: [2.65, 1.55, 3.8], target: [0, .72, .2], height: 1.9,
    update(t) {
      // Stops short of the face: the full arc brought the dumbbell into the head.
      const angle = .16 + 2.00 * t
      const wrist = elbow.clone().addScaledVector(down, forearm * Math.cos(angle)).addScaledVector(ahead, forearm * Math.sin(angle))
      const result = body.pose(hips, lean, knees, feet, [restingHand, wrist.toArray() as Point], [[-.65, .95, .05], elbow.toArray() as Point], {
        footRotations: footRotation, grip: true, flatHandSides: [true, false],
        flatDirections: [[-.25, -.35, 1], [0, 0, 1]], gripAxes: [[1, 0, 0], hinge.toArray() as Point],
      })
      dumbbell.position.copy(result.hands[1])
      dumbbell.quaternion.setFromUnitVectors(new Vector3(1, 0, 0), hinge)
    },
  }
}
