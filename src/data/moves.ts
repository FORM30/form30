/* Rörelserna för de 23 övningarna. Måtten och axlarna beskrivs i src/logic/figure.ts. */
import {
  add, armOf, armTo, body, curve, dir, legOf, legTo, mix, toe, unit,
  type Body, type Figure, type Limb, type Move, type V,
} from '../logic/figure';

type Pair<T> = [T, T];
const both = <T>(make: (i: 0 | 1, sign: 1 | -1) => T): Pair<T> => [make(0, 1), make(1, -1)];
const figure = (b: Body, arms: Pair<Limb<V>>, legs: Pair<Limb<V>>, toes: Pair<V>): Figure => ({ ...b, arms, legs, toes });

const TAU = Math.PI * 2;
const clamp = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (a: number, b: number, x: number) => {
  const u = clamp((x - a) / (b - a));
  return u * u * (3 - 2 * u);
};
/** 0 → 1 → 0 under ett varv. */
const wave = (t: number) => (1 - Math.cos(TAU * t)) / 2;
const lerp = (a: number, b: number, u: number) => a + (b - a) * u;

const FORWARD: V = [1, 0, 0];
const BACK: V = [-1, 0, 0];
const DOWN: V = [0, -1, 0];
const UP: V = [0, 1, 0];
/** Fotledens höjd när hela foten står i golvet. */
const ANKLE = 4;
const HAND = 3;
/** Bålens höjd när kroppen ligger på golvet. */
const FLOOR_BODY = 7;
const FLAT = dir(100);

/* ---------- Stående ---------- */

/** Springande armar: s är 1 när armen är framme och -1 när den är bak. */
const runArm = (root: V, s: number) => armOf(root, dir(180 - 45 * s), dir(100 - 45 * s));

function jack(t: number): Figure {
  const u = wave(t);
  const spread = lerp(1, 23, u) * (Math.PI / 180);
  const raise = lerp(12, 172, u) * (Math.PI / 180);
  const lift = 5 * Math.sin(TAU * t) ** 2;
  const b = body([0, ANKLE + lift + 54 * Math.cos(spread), 0], UP);
  const legs = both((i, s) => legOf(b.hips[i], [0, -Math.cos(spread), s * Math.sin(spread)]));
  return figure(b,
    both((i, s) => armOf(b.shoulders[i], [0, -Math.cos(raise), s * Math.sin(raise)])),
    legs, both((i, s) => toe(legs[i][2], [0.8, -0.2, 0.35 * s])));
}

function highKnees(t: number): Figure {
  const swing = Math.sin(TAU * t);
  const b = body([0, 57.5 + 3 * (1 - Math.abs(swing)), 0], dir(4));
  const legs = both((i, s) => {
    const u = Math.max(0, s * swing);
    return legOf(b.hips[i], dir(180 - 92 * u), dir(180 + 12 * u));
  });
  return figure(b, both((i, s) => runArm(b.shoulders[i], -s * swing)), legs,
    both((i, s) => toe(legs[i][2], dir(100 + 25 * Math.max(0, s * swing)))));
}

/** Knäböj med djup 0–1. Fötterna står still. */
function squatBody(depth: number, lift = 0): { b: Body; legs: Pair<Limb<V>> } {
  const b = body([lerp(0, -19, depth), lerp(57.8, 29, depth) + lift, 0], dir(lerp(1, 40, depth)));
  const legs = both((i, s) => legTo(b.hips[i], [0, ANKLE + lift, 7 * s], [1, 0, 0.15 * s]));
  return { b, legs };
}

const squatTo = (deepest: number) => (t: number): Figure => {
  const u = wave(t);
  const { b, legs } = squatBody(deepest * u);
  const arm = dir(lerp(178, 88, u));
  return figure(b, both((i) => armOf(b.shoulders[i], arm)), legs, both((i) => toe(legs[i][2], FLAT)));
};
const squat = squatTo(1);

function squatJump(t: number): Figure {
  const v = (1 + Math.cos(TAU * t)) / 2;
  const depth = clamp((v - 0.42) / 0.58);
  const air = clamp((0.42 - v) / 0.42);
  const rise = Math.sin((air * Math.PI) / 2);
  const point = smooth(0, 0.35, air);
  // Tårna lämnar golvet sist: fotleden lyfts innan foten gör det.
  const { b, legs } = squatBody(depth, 5 * point + 13 * rise);
  const swing = lerp(232, 6, smooth(0, 0.9, 1 - v));
  return figure(b, both((i) => armOf(b.shoulders[i], dir(swing), dir(swing - 14 * depth))), legs,
    both((i) => toe(legs[i][2], dir(lerp(100, 162, point)))));
}

const sumoTo = (lowest: number) => (t: number): Figure => {
  const b = body([0, lerp(52, lowest, wave(t)), 0], UP);
  const legs = both((i, s) => legTo(b.hips[i], [0, ANKLE, 29 * s], [0.45, 0, s]));
  return figure(b,
    both((i, s) => armTo(b.shoulders[i], add(b.chest, [13, -9, 1.5 * s]), [0, -0.7, s])),
    legs, both((i, s) => toe(legs[i][2], [0.75, -0.15, 0.65 * s])));
};
const sumo = sumoTo(29);

/** Fot som står på tå: tårna ligger kvar i golvet när hälen lyfts. */
const heelUp = (toeX: number, z: number, angle: number): { ankle: V; toe: V } => {
  const tip: V = [toeX, ANKLE + 9 * dir(100)[1], z];
  return { ankle: add(tip, dir(angle), -9), toe: tip };
};

/** Utfall där ena foten flyttas längden step. Negativ längd är bakåt. lowest är höftens lägsta höjd. */
function lunge(step: number, lowest = 31.5): (t: number) => Figure {
  return (t) => {
    const u = curve([0, 0.12, 0.45, 0.6, 0.97], [0, 0, 1, 1, 0], t);
    const slide = smooth(0, 0.62, u);
    const drop = smooth(0.35, 1, u);
    const lift = 7 * Math.sin(Math.PI * slide);
    const forward = step > 0;
    // Främre foten är platt. Bakre foten står på tå.
    const front: V = forward ? [step * slide, ANKLE + lift, 6] : [0, ANKLE, 6];
    const backBase = forward ? 0 : step * slide;
    const heel = lerp(100, 150, smooth(0.25, 0.9, u));
    const rear = heelUp(backBase + 8.9, -6, heel);
    const rearLift = forward ? 0 : lift;
    const rearAnkle = add(rear.ankle, UP, rearLift);
    const middle = (front[0] + rearAnkle[0]) / 2 + 1.5 * drop;
    const reachY = Math.sqrt(Math.max(0, 53.9 ** 2 - (front[0] - middle) ** 2));
    const top = Math.min(57.8, ANKLE + reachY);
    const b = body([middle, lerp(top, lowest, drop), 0], dir(3));
    const legs: Pair<Limb<V>> = [legTo(b.hips[0], front, FORWARD), legTo(b.hips[1], rearAnkle, FORWARD)];
    return figure(b,
      both((i, s) => armTo(b.shoulders[i], add(b.hips[i], [3, 4, 3 * s]), [-0.7, 0, s])),
      legs, [toe(front, FLAT), add(rear.toe, UP, rearLift)]);
  };
}

/** Samma ställning med höger och vänster ombytta. */
const flip = ([x, y, z]: V): V => [x, y, -z];
const flipLimb = (l: Limb<V>): Limb<V> => [flip(l[0]), flip(l[1]), flip(l[2])];
const mirror = (f: Figure): Figure => ({
  head: flip(f.head), chest: flip(f.chest), pelvis: flip(f.pelvis),
  shoulders: [flip(f.shoulders[1]), flip(f.shoulders[0])], hips: [flip(f.hips[1]), flip(f.hips[0])],
  arms: [flipLimb(f.arms[1]), flipLimb(f.arms[0])], legs: [flipLimb(f.legs[1]), flipLimb(f.legs[0])],
  toes: [flip(f.toes[1]), flip(f.toes[0])],
});
/** Varannan repetition på varje ben. */
const bothLegs = (move: (t: number) => Figure) => (t: number): Figure => (t < 0.5 ? move(t * 2) : mirror(move(t * 2 - 1)));

function lungeJump(t: number): Figure {
  const half = t < 0.5 ? t * 2 : t * 2 - 1;
  const change = smooth(0.3, 0.7, half);
  const p = t < 0.5 ? 1 - 2 * change : 2 * change - 1;
  const push = smooth(0.08, 0.32, half) * (1 - smooth(0.68, 0.92, half));
  const air = half > 0.3 && half < 0.7 ? Math.sin((Math.PI * (half - 0.3)) / 0.4) : 0;
  const b = body([1, lerp(31.5, 50, push) + 13 * air, 0], dir(3));
  const feet = both((_, s) => {
    const x = s * p;
    const tip = lerp(100, 150, smooth(0.2, 1, -x));
    const ankle: V = [27 * x, 0, 6 * s];
    ankle[1] = ANKLE + 9 * (Math.cos((100 * Math.PI) / 180) - Math.cos((tip * Math.PI) / 180)) + 15 * air;
    return { ankle, tip: lerp(tip, 140, air) };
  });
  const legs = both((i) => legTo(b.hips[i], feet[i].ankle, FORWARD));
  return figure(b, both((i, s) => runArm(b.shoulders[i], -s * p * 0.9)), legs, both((i) => toe(legs[i][2], dir(feet[i].tip))));
}

function march(t: number): Figure {
  const swing = Math.sin(TAU * t);
  const b = body([0, 57.7, 0], dir(1));
  const legs = both((i, s) => {
    const u = Math.max(0, s * swing);
    return legOf(b.hips[i], dir(180 - 62 * u), dir(180 + 22 * u));
  });
  return figure(b, both((i, s) => runArm(b.shoulders[i], -0.7 * s * swing)), legs,
    both((i, s) => toe(legs[i][2], dir(100 + 25 * Math.max(0, s * swing)))));
}

const standingLegs = (b: Body): Pair<Limb<V>> => both((i, s) => legTo(b.hips[i], [0, ANKLE, 7 * s], FORWARD));

function armCircles(t: number): Figure {
  const b = body([0, 57.7, 0], UP);
  const legs = standingLegs(b);
  const [x, y] = [Math.sin(TAU * t), Math.cos(TAU * t)];
  return figure(b, both((i, s) => armOf(b.shoulders[i], [0.75 * x, 0.75 * y, 0.8 * s])), legs, both((i) => toe(legs[i][2], FLAT)));
}

function trunkTwist(t: number): Figure {
  const angle = 0.95 * Math.sin(TAU * t);
  const across: V = [Math.sin(angle), 0, Math.cos(angle)];
  const front: V = [Math.cos(angle), 0, -Math.sin(angle)];
  const b = body([0, 57.7, 0], UP, [0, 0, 1], across);
  const legs = standingLegs(b);
  return figure(b, both((i, s) =>
    armTo(b.shoulders[i], add(add(add(b.chest, front, 15), across, 3 * s), DOWN, 5), add(across, DOWN, 0.2 * s).map((v) => v * s) as V)),
  legs, both((i) => toe(legs[i][2], FLAT)));
}

/* ---------- Planka och armstöd ---------- */

const TOE_STAND = dir(165);
const PLANK_ANKLE = 11;

/** Rak kropp från axlar till fotleder. x räknas från fotleden. */
function plankBody(shoulderHeight: number, ankle: V = [0, PLANK_ANKLE, 0]): Body {
  const height = shoulderHeight - ankle[1];
  const angle = 90 - Math.asin(height / 89.9) * (180 / Math.PI);
  return body(add(ankle, dir(angle), 53.9), dir(angle));
}
const STRAIGHT_ARM = HAND + 37.9;
const HIGH = plankBody(STRAIGHT_ARM);
const HAND_X = HIGH.chest[0];

const plankLegs = (b: Body, z = 6): Pair<Limb<V>> => both((i, s) => legTo(b.hips[i], [0, PLANK_ANKLE, z * s], FORWARD));

function climber(t: number): Figure {
  // Höften en aning högre än i planka, så att knät får plats under kroppen.
  const chest = HIGH.chest;
  const hipY = 32.5;
  const lean = 90 - Math.asin((chest[1] - hipY) / 36) * (180 / Math.PI);
  const b = body(add(chest, dir(lean), -36), dir(lean));
  const back = 270 - Math.asin((hipY - PLANK_ANKLE) / 53.9) * (180 / Math.PI);
  const legs = both((i) => {
    const u = curve([0, 0.4, 0.5, 0.9], [0, 1, 1, 0], t + (i ? 0.5 : 0));
    const thigh = lerp(back, 104, u);
    const shin = back + 44 * Math.sin(Math.PI * Math.min(1, u * 1.02)) - 6 * u;
    return legOf(b.hips[i], dir(thigh), dir(shin));
  });
  return figure(b, both((i, s) => armTo(b.shoulders[i], [HAND_X, HAND, 9 * s], BACK)), legs,
    both((i) => toe(legs[i][2], TOE_STAND)));
}

function plankJack(t: number): Figure {
  const u = wave(t);
  const lift = 5 * Math.sin(TAU * t) ** 2;
  const z = lerp(6, 27, u);
  const b = HIGH;
  const legs = both((i, s) => {
    const y = PLANK_ANKLE + lift;
    const side = z * s - b.hips[i][2];
    const x = b.hips[i][0] - Math.sqrt(53.9 ** 2 - (b.hips[i][1] - y) ** 2 - side ** 2);
    return legTo(b.hips[i], [x, y, z * s], DOWN);
  });
  return figure(b, both((i, s) => armTo(b.shoulders[i], [HAND_X, HAND, 9 * s], BACK)), legs,
    both((i) => toe(legs[i][2], TOE_STAND)));
}

const pushUp = (width: number, handX: number, pole: (s: number) => V) => (t: number): Figure => {
  const b = plankBody(lerp(STRAIGHT_ARM - 1, 15, wave(t)));
  return figure(b, both((i, s) => armTo(b.shoulders[i], [handX, HAND, width * s], pole(s))), plankLegs(b),
    both((_, s) => toe([0, PLANK_ANKLE, 6 * s], TOE_STAND)));
};

function shoulderTap(t: number): Figure {
  const b = HIGH;
  const arms = both((i, s) => {
    const phase = i ? t - 0.5 : t;
    const tap = phase >= 0 && phase < 0.5 ? smooth(0, 0.2, phase) * (1 - smooth(0.3, 0.5, phase)) : 0;
    const floor: V = [HAND_X, HAND, 9 * s];
    const other = add(b.chest, [2, -5, -8 * s]);
    return armTo(b.shoulders[i], mix(floor, other, tap), [0.2, -1, 0.5 * s]);
  });
  return figure(b, arms, plankLegs(b, 11), both((_, s) => toe([0, PLANK_ANKLE, 11 * s], TOE_STAND)));
}

function bearCrawl(t: number): Figure {
  // Motsatt hand och fot flyttas samtidigt. Kroppen ses från sidan medan golvet passerar.
  const b = body([-18, 33, 0], dir(80));
  const step = (phase: number): { x: number; lift: number } => {
    const p = ((phase % 1) + 1) % 1;
    return p < 0.5
      ? { x: lerp(-8, 8, smooth(0, 0.5, p)), lift: 7 * Math.sin(TAU * p) }
      : { x: lerp(8, -8, (p - 0.5) * 2), lift: 0 };
  };
  const legs = both((i, s) => {
    const { x, lift } = step(t + (i ? 0 : 0.5));
    return legTo(b.hips[i], [-37 + x, PLANK_ANKLE + lift, 8 * s], [1, -0.3, 0.2 * s]);
  });
  return figure(b, both((i, s) => {
    const { x, lift } = step(t + (i ? 0.5 : 0));
    return armTo(b.shoulders[i], [18 + x, HAND + lift, 9 * s], BACK);
  }), legs, both((i) => toe(legs[i][2], TOE_STAND)));
}

function backLift(t: number): Figure {
  const u = curve([0, 0.1, 0.45, 0.62], [0, 0, 1, 1], t);
  const b = body([0, FLOOR_BODY, 0], dir(lerp(90, 68, u)));
  const legs = both((i, s) => legOf(b.hips[i], add(dir(lerp(268, 283, u)), [0, 0, 0.08 * s])));
  const arm = dir(lerp(94, 62, u));
  return figure(b, both((i, s) => armOf(b.shoulders[i], add(arm, [0, 0, 0.18 * s]))), legs,
    both((i) => toe(legs[i][2], dir(lerp(262, 275, u)))));
}

function plank(t: number): Figure {
  const b = plankBody(HAND + 19 + 0.7 * wave(t));
  return figure(b, both((i) => armOf(b.shoulders[i], DOWN, FORWARD)), plankLegs(b),
    both((_, s) => toe([0, PLANK_ANKLE, 6 * s], TOE_STAND)));
}

function sidePlank(t: number): Figure {
  // Kroppen ligger på sidan med bröstet mot kameran. Index 0 är den övre sidan.
  const breath = 0.7 * wave(t);
  const angle = 74.5;
  const up = dir(angle);
  const lat = dir(angle - 90);
  const elbow: V = [0, HAND, 0];
  const tilt = Math.sqrt(19 ** 2 - (19 - breath) ** 2);
  const lower: V = [-tilt * 0.2, HAND + Math.sqrt(19 ** 2 - (tilt * 0.2) ** 2), 0];
  const chest = add(lower, lat, 9);
  const b = body(add(chest, up, -36), up, lat);
  const legs = both((i, s) => legOf(b.hips[i], add([-up[0], -up[1], 0], lat, -0.05 * s)));
  return figure(b,
    [armOf(b.shoulders[0], UP), [b.shoulders[1], elbow, add(elbow, unit([0.35, 0, 1]), 19)]],
    legs, both((i) => toe(legs[i][2], [-0.15, 0, 1])));
}

/* ---------- Burpees ---------- */

interface Key { at: number; hip: [number, number]; lean: number; foot: [number, number]; tip: number }
const key = (at: number, hip: Key['hip'], lean: number, foot: Key['foot'], tip: number): Key => ({ at, hip, lean, foot, tip });

const STAND_X = HAND_X - 27;
const stand = (at: number) => key(at, [STAND_X, 57.8], 1, [STAND_X, ANKLE], 100);
const crouch = (at: number) => key(at, [STAND_X - 11, 25], 66, [STAND_X, ANKLE + 3], 118);
const hop = (at: number) => key(at, [HAND_X - 37, 36], 82, [STAND_X - 32, 19], 150);
const high = (at: number) => key(at, [HIGH.pelvis[0], HIGH.pelvis[1]], 70.6, [0, PLANK_ANKLE], 165);
const LOW = plankBody(15);
const low = (at: number) => key(at, [LOW.pelvis[0], LOW.pelvis[1]], 87.4, [0, PLANK_ANKLE], 165);
/** Upprätt, på väg upp i hoppet och efter landningen. */
const upright = (at: number) => key(at, [STAND_X, 57.5], 2, [STAND_X, ANKLE], 105);
const jump = (at: number) => key(at, [STAND_X, 80], 0, [STAND_X, 26], 162);

/** Tider för armarna: händerna når golvet, lämnar det igen och möts över huvudet. */
interface Reach { down: number; up: number; clap: [number, number] }
/** Händerna står i golvet mellan down och up. Däremellan svingar armarna framåt och upp till en klapp, och samma väg ner. */
function burpeeArms(b: Body, t: number, { down, up, clap: [from, to] }: Reach): Pair<Limb<V>> {
  const floor = smooth(0.4 * down, down, t) * (1 - smooth(up, up + 0.06, t));
  // Armens riktning från axeln: 180 är nedåt, 90 framåt och 0 uppåt.
  const angle = curve([0, down, up + 0.02, from, to], [178, 172, 172, 3, 3], t);
  const gap = curve([0, down, up + 0.02, (up + from) / 2, from, to, (to + 1) / 2], [10, 9, 9, 13, 1.5, 1.5, 13], t);
  return both((i, s) => {
    // Nästan raka i svingen och helt sträckta i klappen.
    const free = add(b.shoulders[i], dir(angle), lerp(37.3, 36, clamp(angle / 90)));
    // Armbågen böjs åt armens baksida: bakåt när armen hänger, nedåt när den pekar framåt.
    return armTo(b.shoulders[i], mix([free[0], free[1], gap * s], [HAND_X, HAND, 9 * s], floor), add(dir(angle + 90), [0, 0, 0.3 * s]));
  });
}

const keyed = (keys: Key[], reach: Reach) => (t: number): Figure => {
  const times = keys.map((k) => k.at);
  const get = (pick: (k: Key) => number) => curve(times, keys.map(pick), t);
  const b = body([get((k) => k.hip[0]), get((k) => k.hip[1]), 0], dir(get((k) => k.lean)));
  const legs = both((i, s) => legTo(b.hips[i], [get((k) => k.foot[0]), get((k) => k.foot[1]), 7 * s], FORWARD));
  const tip = dir(get((k) => k.tip));
  return figure(b, burpeeArms(b, t, reach), legs, both((i) => toe(legs[i][2], tip)));
};

/* ---------- Sittande och liggande ---------- */

/* Liggande på rygg med huvudet åt vänster. */
const kneesUp = (b: Body, x: number): Pair<Limb<V>> => both((i, s) => legTo(b.hips[i], [x, ANKLE, 7 * s], UP));

const bridgeTo = (lift: number) => (t: number): Figure => {
  const lean = -90 - lift * wave(t);
  const chest: V = [-36, FLOOR_BODY, 0];
  const base = body(add(chest, dir(lean), -36), dir(lean));
  // Huvudet och axlarna ligger kvar i golvet när höften lyfts.
  const b: Body = { ...base, head: [-50, FLOOR_BODY + 2, 0] };
  const legs = kneesUp(b, 21);
  return figure(b, both((i, s) => armTo(b.shoulders[i], [1, HAND, 15 * s], [0, 0, s])), legs,
    both((i) => toe(legs[i][2], FLAT)));
};
const bridge = bridgeTo(25);

const behindHead = (b: Body, front: V, across: V): Pair<Limb<V>> => both((i, s) =>
  armTo(b.shoulders[i], add(add(b.head, across, 6 * s), front, -4), add(unit(front), across, 0.9 * s)));

const sitUpTo = (top: number) => (t: number): Figure => {
  const lean = lerp(-90, top, curve([0, 0.08, 0.45, 0.55], [0, 0, 1, 1], t));
  const b = body([0, FLOOR_BODY, 0], dir(lean));
  const legs = kneesUp(b, 30);
  return figure(b, behindHead(b, dir(lean + 90), [0, 0, 1]), legs, both((i) => toe(legs[i][2], FLAT)));
};
const sitUp = sitUpTo(-8);

function legRaise(t: number): Figure {
  const angle = lerp(84, 4, wave(t));
  const b = body([0, FLOOR_BODY, 0], dir(-90));
  const legs = both((i) => legOf(b.hips[i], dir(angle)));
  return figure(b, both((i, s) => armTo(b.shoulders[i], [1, HAND, 14 * s], [0, 0, s])), legs,
    both((i) => toe(legs[i][2], dir(angle - 35))));
}

function bicycle(t: number): Figure {
  const u = wave(t);
  const lean = -47;
  const front = dir(lean + 90);
  const twist = (u - 0.5) * 2 * 0.8;
  // Den axel som ligger längst från det böjda knät vrids framåt.
  const across = unit(add([0, 0, Math.cos(twist)], front, -Math.sin(twist)));
  const base = body([0, FLOOR_BODY, 0], dir(lean), [0, 0, 1], across);
  // Hakan mot bröstet: nacken följer överkroppens böjning.
  const b: Body = { ...base, head: add(base.chest, dir(lean + 38), 14) };
  const legs = both((i) => {
    const bent = i ? 1 - u : u;
    return legOf(b.hips[i], dir(lerp(76, -16, bent)), dir(lerp(80, 98, bent) + 14 * Math.sin(Math.PI * bent)));
  });
  const arms = both((i, s) => {
    // Armbågen söker sig mot det motsatta knät när det dras in.
    const active = smooth(0.4, 1, i ? u : 1 - u);
    const hand = add(add(b.head, across, 6 * s), front, -4);
    const wing = unit(add(front, across, 1.6 * s));
    const toKnee = unit(add(legs[i ? 0 : 1][1], b.shoulders[i], -1));
    return armTo(b.shoulders[i], hand, mix(wing, toKnee, active));
  });
  return figure(b, arms, legs, both((i) => toe(legs[i][2], dir(62))));
}

function dips(t: number): Figure {
  const u = wave(t);
  const b = body([lerp(-5, -2, u), lerp(31, 15, u), 0], dir(-6));
  const legs = both((i, s) => legTo(b.hips[i], [41, 5, 6 * s], UP));
  return figure(b, both((i, s) => armTo(b.shoulders[i], [-15, 30, 10 * s], BACK)), legs,
    both((i) => toe(legs[i][2], dir(35))));
}

/* ---------- Lättare varianter ---------- */

/** Vänster och höger sida i tur och ordning: 0 → 1 → 0 under var sin halva av varvet. */
const turn = (t: number, i: 0 | 1): number => {
  const p = i ? t - 0.5 : t;
  return p > 0 && p < 0.5 ? wave(p * 2) : 0;
};
const footLift = (t: number, i: 0 | 1, height: number): number => {
  const p = i ? t - 0.5 : t;
  return p > 0 && p < 0.5 ? height * Math.sin(TAU * p * 2) ** 2 : 0;
};

function stepJack(t: number): Figure {
  const z = both((i, s) => s * lerp(5.5, 27, turn(t, i)));
  const out = Math.max(Math.abs(z[0]), Math.abs(z[1])) - 5.5;
  const shift = (z[0] + z[1]) / 2;
  const b = body([0, ANKLE + Math.sqrt(53.8 ** 2 - (out / 2 + 0.5) ** 2), shift], UP);
  const raise = lerp(14, 128, wave(t * 2)) * (Math.PI / 180);
  const legs = both((i) => legTo(b.hips[i], [0, ANKLE + footLift(t, i, 4), z[i]], FORWARD));
  return figure(b, both((i, s) => armOf(b.shoulders[i], [0, -Math.cos(raise), s * Math.sin(raise)])), legs,
    both((i, s) => toe(legs[i][2], [0.9, -0.17, 0.3 * s])));
}

function plankStep(t: number): Figure {
  const b = HIGH;
  const legs = both((i, s) => {
    const y = PLANK_ANKLE + footLift(t, i, 4);
    const z = s * lerp(6, 27, turn(t, i));
    const x = b.hips[i][0] - Math.sqrt(53.9 ** 2 - (b.hips[i][1] - y) ** 2 - (z - b.hips[i][2]) ** 2);
    return legTo(b.hips[i], [x, y, z], DOWN);
  });
  return figure(b, both((i, s) => armTo(b.shoulders[i], [HAND_X, HAND, 9 * s], BACK)), legs,
    both((i) => toe(legs[i][2], TOE_STAND)));
}

/** Motsatt arm och ben sträcks ut från händer och knän. */
function birdDog(t: number): Figure {
  const b = body([0, 31.2, 0], dir(76));
  const legs = both((i) => {
    const u = smooth(0, 0.8, turn(t, i ? 0 : 1));
    return legOf(b.hips[i], dir(lerp(180, 258, u)), dir(lerp(270, 260, u)));
  });
  const arms = both((i, s) => {
    const u = smooth(0, 0.8, turn(t, i));
    const angle = lerp(181, 80, u);
    return u ? armOf(b.shoulders[i], dir(angle + 6 * Math.sin(Math.PI * u)), dir(angle)) : armTo(b.shoulders[i], [b.chest[0], HAND, 9 * s], BACK);
  });
  return figure(b, arms, legs, both((i) => toe(legs[i][2], dir(270))));
}

/** Rak kropp från knäna till axlarna. Knäna ligger i x = 0. */
const KNEE = 4.5;
function kneelBody(shoulderHeight: number): { b: Body; legs: Pair<Limb<V>>; toes: Pair<V> } {
  const angle = 90 - Math.asin((shoulderHeight - KNEE) / 63) * (180 / Math.PI);
  const b = body(add([0, KNEE, 0], dir(angle), 27), dir(angle));
  const legs = both((i) => legOf(b.hips[i], dir(angle + 180), dir(292)));
  return { b, legs, toes: both((i) => toe(legs[i][2], dir(300))) };
}
const KNEEL = kneelBody(STRAIGHT_ARM);
const KNEEL_X = KNEEL.b.chest[0];

function kneePushUp(t: number): Figure {
  const { b, legs, toes } = kneelBody(lerp(STRAIGHT_ARM - 1, 15, wave(t)));
  return figure(b, both((i, s) => armTo(b.shoulders[i], [KNEEL_X + 1, HAND, 19 * s], [-0.8, 0.1, s])), legs, toes);
}

function kneePlank(t: number): Figure {
  const { b, legs, toes } = kneelBody(HAND + 19 + 0.7 * wave(t));
  return figure(b, both((i) => armOf(b.shoulders[i], DOWN, FORWARD)), legs, toes);
}

function kneeTap(t: number): Figure {
  const { b, legs, toes } = KNEEL;
  const arms = both((i, s) => {
    const phase = i ? t - 0.5 : t;
    const tap = phase >= 0 && phase < 0.5 ? smooth(0, 0.2, phase) * (1 - smooth(0.3, 0.5, phase)) : 0;
    return armTo(b.shoulders[i], mix([KNEEL_X, HAND, 9 * s], add(b.chest, [2, -5, -8 * s]), tap), [0.2, -1, 0.5 * s]);
  });
  return figure(b, arms, legs, toes);
}

function kneeSidePlank(t: number): Figure {
  const breath = 0.6 * wave(t);
  const up = dir(70.4);
  const lat = dir(-19.6);
  const elbow: V = [0, HAND, 0];
  const tilt = Math.sqrt(19 ** 2 - (19 - breath) ** 2);
  const lower: V = [-tilt * 0.2, HAND + Math.sqrt(19 ** 2 - (tilt * 0.2) ** 2), 0];
  const b = body(add(add(lower, lat, 9), up, -36), up, lat);
  // Underbenen pekar bakåt, bort från kameran.
  const legs = both((i) => legOf(b.hips[i], [-up[0], -up[1], 0], [-0.62, 0, -0.78]));
  return figure(b,
    [armOf(b.shoulders[0], UP), [b.shoulders[1], elbow, add(elbow, unit([0.35, 0, 1]), 19)]],
    legs, both((i) => toe(legs[i][2], [-0.7, 0, -0.7])));
}

/** Burpee där en fot i taget kliver bak och in. Slutar på tå med en klapp över huvudet i stället för ett hopp. */
function stepBurpee(t: number): Figure {
  const times = [0, 0.04, 0.17, 0.31, 0.4, 0.47, 0.56, 0.7, 0.81, 0.88, 0.92];
  const pick = (values: number[]) => curve(times, values, t);
  const x = STAND_X;
  const rise = 5 * smooth(0.79, 0.86, t) * (1 - smooth(0.9, 0.98, t));
  const b = body([
    pick([x, x, x - 11, HAND_X - 36, HIGH.pelvis[0], HIGH.pelvis[0], HAND_X - 36, x - 11, x, x, x]),
    pick([57.8, 57.8, 25, 30, HIGH.pelvis[1], HIGH.pelvis[1], 30, 25, 57.8, 57.8, 57.8]) + rise, 0,
  ], dir(pick([1, 1, 66, 77, 70.6, 70.6, 77, 66, 1, 0, 0])));
  const legs = both((i, s) => {
    const [from, to] = i ? [0.29, 0.39] : [0.19, 0.29];
    const [home, done] = i ? [0.59, 0.69] : [0.49, 0.59];
    const u = smooth(from, to, t) * (1 - smooth(home, done, t));
    const heel = smooth(0.07, 0.17, t) * (1 - smooth(0.7, 0.8, t));
    return legTo(b.hips[i], [lerp(x, 0, u), lerp(ANKLE + 3 * heel, PLANK_ANKLE, u) + 7 * Math.sin(Math.PI * u) + rise, 7 * s], FORWARD);
  });
  return figure(b, burpeeArms(b, t, { down: 0.17, up: 0.7, clap: [0.86, 0.885] }), legs,
    both((i) => {
      const u = clamp((x - legs[i][2][0]) / x);
      return toe(legs[i][2], dir(lerp(lerp(100, 118, smooth(0.07, 0.17, t) * (1 - smooth(0.7, 0.8, t))) + 5 * rise, 165, u)));
    }));
}

function chestLift(t: number): Figure {
  const u = curve([0, 0.1, 0.45, 0.62], [0, 0, 1, 1], t);
  const b = body([0, FLOOR_BODY, 0], dir(lerp(90, 65, u)));
  const legs = both((i, s) => legOf(b.hips[i], add(dir(269), [0, 0, 0.08 * s])));
  return figure(b, both((i, s) => armOf(b.shoulders[i], add(dir(lerp(270, 256, u)), [0, 0, 0.22 * s]))), legs,
    both((i) => toe(legs[i][2], dir(266))));
}

function bentDips(t: number): Figure {
  const u = wave(t);
  const b = body([lerp(-5, -2, u), lerp(31, 19, u), 0], dir(-6));
  const legs = both((i, s) => legTo(b.hips[i], [23, ANKLE, 7 * s], UP));
  return figure(b, both((i, s) => armTo(b.shoulders[i], [-15, 30, 10 * s], BACK)), legs, both((i) => toe(legs[i][2], FLAT)));
}

/** Liggande på rygg med böjda knän. lower anger hur långt varje ben är sänkt. */
const bentLegs = (lower: (i: 0 | 1) => number): Figure => {
  const b = body([0, FLOOR_BODY, 0], dir(-90));
  const legs = both((i) => legOf(b.hips[i], dir(lerp(4, 68, lower(i))), dir(lerp(92, 117, lower(i)))));
  return figure(b, both((i, s) => armTo(b.shoulders[i], [1, HAND, 14 * s], [0, 0, s])), legs,
    both((i) => toe(legs[i][2], dir(lerp(60, 100, lower(i))))));
};

/* ---------- Återhämtning och nedvarvning ---------- */

/** Lugnt fram, håll en stund och lugnt tillbaka. */
const holdWave = (t: number): number => curve([0, 0.08, 0.42, 0.7], [0, 0, 1, 1], t);

function forwardFold(t: number): Figure {
  const u = holdWave(t);
  const b = body([lerp(0, -9, u), lerp(57.8, 54.5, u), 0], dir(lerp(2, 132, u)));
  const legs = standingLegs(b);
  return figure(b, both((i, s) => {
    // Armarna hänger rakt ned och når golvet framför fötterna.
    const drop = Math.max(HAND + 2, b.shoulders[i][1] - 37.5);
    return armTo(b.shoulders[i], [b.shoulders[i][0] + lerp(1, 3, u), drop, 8.5 * s], [-0.4, 0, s]);
  }), legs, both((i) => toe(legs[i][2], FLAT)));
}

/** Från planka till höften högt. Benen vrids runt fötterna och armarna är raka hela vägen. */
function downDog(t: number): Figure {
  const u = holdWave(t);
  const [leg, reachUp] = [53.9, 73.5];
  const from = Math.asin((HIGH.pelvis[1] - PLANK_ANKLE) / leg);
  const baseLine = Math.hypot(HAND_X, PLANK_ANKLE - HAND);
  const to = Math.acos((leg ** 2 + baseLine ** 2 - reachUp ** 2) / (2 * leg * baseLine)) - Math.atan2(PLANK_ANKLE - HAND, HAND_X);
  const angle = lerp(from, to, u);
  const pelvis: V = [leg * Math.cos(angle), PLANK_ANKLE + leg * Math.sin(angle), 0];
  // Bröstkorgen ligger en bållängd från höften och en armlängd från händerna.
  const [torso, arm] = [36, 37.8];
  const [dx, dy] = [HAND_X - pelvis[0], HAND - pelvis[1]];
  const d = Math.min(torso + arm - 0.01, Math.hypot(dx, dy));
  const along = (torso ** 2 - arm ** 2 + d ** 2) / (2 * d);
  const out = Math.sqrt(Math.max(0, torso ** 2 - along ** 2));
  const [ax, ay] = [dx / d, dy / d];
  const b = body(pelvis, unit([ax * along - ay * out, ay * along + ax * out, 0]));
  return figure(b, both((i, s) => armTo(b.shoulders[i], [HAND_X, HAND, 9 * s], BACK)), plankLegs(b),
    both((_, s) => toe([0, PLANK_ANKLE, 6 * s], dir(lerp(165, 148, u)))));
}

/** Bakre knät ligger i golvet och höften skjuts framåt. */
function hipStretch(t: number): Figure {
  const u = holdWave(t);
  const angle = lerp(2, 30, u) * (Math.PI / 180);
  const b = body([27 * Math.sin(angle), KNEE + 27 * Math.cos(angle), 0], dir(lerp(2, -7, u)));
  const knee: V = [0, KNEE, b.hips[1][2]];
  const ankle: V = [-27, KNEE, b.hips[1][2]];
  const legs: Pair<Limb<V>> = [legTo(b.hips[0], [27, ANKLE, 6], FORWARD), [b.hips[1], knee, ankle]];
  return figure(b, both((i, s) => armTo(b.shoulders[i], add(b.hips[i], [3, 4, 3 * s]), [-0.7, 0, s])),
    legs, [toe(legs[0][2], FLAT), toe(ankle, dir(266))]);
}

/** Från händer och knän tills man sitter mot hälarna med raka armar. */
function childPose(t: number): Figure {
  const u = holdWave(t);
  const angle = lerp(0, -60, u) * (Math.PI / 180);
  const b = body([27 * Math.sin(angle), KNEE + 27 * Math.cos(angle), 0], dir(lerp(76, 102, u)));
  const legs = both((i): Limb<V> => {
    const z = b.hips[i][2];
    return [b.hips[i], [0, KNEE, z], [-27, KNEE, z]];
  });
  return figure(b, both((i, s) => armTo(b.shoulders[i], [43, HAND, 10 * s], [0, 0.35, s])), legs,
    both((i) => toe(legs[i][2], dir(266))));
}

/** Liggande på rygg. Benen vrids runt kroppens längdaxel. */
function kneeDrop(t: number): Figure {
  const angle = 1.27 * Math.sin(TAU * t);
  const up: V = [0, Math.cos(angle), -Math.sin(angle)];
  const b = body([0, FLOOR_BODY + 1.5, 0], dir(-90), [0, Math.sin(angle), Math.cos(angle)], [0, 0, 1]);
  const bend = (degrees: number): V => add([Math.sin((degrees * Math.PI) / 180), 0, 0], up, Math.cos((degrees * Math.PI) / 180));
  const legs = both((i) => legOf(b.hips[i], bend(48), bend(142)));
  return figure(b, both((i, s) => armOf(b.shoulders[i], [0.12, -0.08, s])), legs, both((i) => toe(legs[i][2], bend(98))));
}

export const MOVES: Record<string, Move> = {
  krysshopp: { yaw: -90, pitch: 6, even: true, at: jack },
  'hoga-knan': { yaw: -25, pitch: 8, reps: 2, at: highKnees },
  bergsklattrare: { yaw: -22, pitch: 14, reps: 2, at: climber },
  bjorngang: { yaw: -24, pitch: 14, at: bearCrawl },
  plankhopp: { yaw: 48, pitch: 34, at: plankJack },
  'halva-burpees': {
    yaw: -40, pitch: 12,
    at: keyed([stand(0), crouch(0.17), hop(0.24), high(0.32), high(0.42), hop(0.49), crouch(0.57), upright(0.7), jump(0.79), jump(0.83), upright(0.92)],
      { down: 0.17, up: 0.57, clap: [0.79, 0.83] }),
  },
  'hela-burpees': {
    yaw: -40, pitch: 12,
    at: keyed([stand(0), crouch(0.12), hop(0.17), high(0.23), low(0.34), high(0.45), hop(0.5), crouch(0.57), upright(0.7), jump(0.79), jump(0.83), upright(0.92)],
      { down: 0.12, up: 0.57, clap: [0.79, 0.83] }),
  },
  knaboj: { yaw: -28, pitch: 8, at: squat },
  knabojshopp: { yaw: -28, pitch: 8, at: squatJump },
  sumoknaboj: { yaw: -80, pitch: 8, even: true, at: sumo },
  'utfall-framat': { yaw: -24, pitch: 8, reps: 2, at: bothLegs(lunge(54)) },
  bakatutfall: { yaw: -24, pitch: 8, reps: 2, at: bothLegs(lunge(-54)) },
  utfallshopp: { yaw: -24, pitch: 8, reps: 2, at: lungeJump },
  hoftlyft: { yaw: -18, pitch: 12, at: bridge },
  armhavningar: { yaw: -34, pitch: 18, at: pushUp(19, HAND_X + 1, (s) => [-0.8, 0.1, s]) },
  rygglyft: { yaw: -20, pitch: 14, at: backLift },
  tricepsdips: { yaw: -20, pitch: 10, prop: 'bank', at: dips },
  axelklapp: { yaw: -40, pitch: 16, reps: 2, at: shoulderTap },
  planka: { yaw: -22, pitch: 12, hold: true, at: plank },
  sidoplanka: { yaw: -12, pitch: 14, hold: true, even: true, at: sidePlank },
  situps: { yaw: -22, pitch: 12, at: sitUp },
  benlyft: { yaw: -18, pitch: 12, at: legRaise },
  cykelcrunches: { yaw: -14, pitch: 18, reps: 2, at: bicycle },
  // Uppvärmning
  marsch: { yaw: -25, pitch: 8, at: march },
  armcirklar: { yaw: -58, pitch: 8, even: true, at: armCircles },
  balvridning: { yaw: -68, pitch: 14, even: true, at: trunkTwist },
  'lugna-knaboj': { yaw: -28, pitch: 8, at: squat },
  // Återhämtning och nedvarvning
  framatfallning: { yaw: -26, pitch: 8, at: forwardFold },
  hund: { yaw: -22, pitch: 12, at: downDog },
  hoftbojare: { yaw: -24, pitch: 10, at: hipStretch },
  barnets: { yaw: -24, pitch: 14, at: childPose },
  knavridning: { yaw: -74, pitch: 34, reps: 2, even: true, at: kneeDrop },
  // Lättare varianter
  'latt-krysshopp': { yaw: -90, pitch: 6, reps: 2, even: true, at: stepJack },
  'latt-hoga-knan': { yaw: -25, pitch: 8, at: march },
  'latt-bergsklattrare': { yaw: -22, pitch: 14, at: climber },
  'latt-plankhopp': { yaw: 48, pitch: 34, at: plankStep },
  'latt-bjorngang': { yaw: -24, pitch: 14, at: birdDog },
  'latt-halva-burpees': { yaw: -40, pitch: 12, at: stepBurpee },
  'latt-hela-burpees': { yaw: -40, pitch: 12, at: stepBurpee },
  'latt-knaboj': { yaw: -28, pitch: 8, at: squatTo(0.55) },
  'latt-knabojshopp': { yaw: -28, pitch: 8, at: squat },
  'latt-sumoknaboj': { yaw: -80, pitch: 8, even: true, at: sumoTo(41) },
  'latt-utfall-framat': { yaw: -24, pitch: 8, reps: 2, at: bothLegs(lunge(40, 42)) },
  'latt-bakatutfall': { yaw: -24, pitch: 8, reps: 2, at: bothLegs(lunge(-40, 42)) },
  'latt-utfallshopp': { yaw: -24, pitch: 8, reps: 2, at: bothLegs(lunge(-54)) },
  'latt-hoftlyft': { yaw: -18, pitch: 12, at: bridgeTo(14) },
  'latt-armhavningar': { yaw: -34, pitch: 18, at: kneePushUp },
  'latt-rygglyft': { yaw: -20, pitch: 14, at: chestLift },
  'latt-tricepsdips': { yaw: -20, pitch: 10, prop: 'bank', at: bentDips },
  'latt-axelklapp': { yaw: -40, pitch: 16, reps: 2, at: kneeTap },
  'latt-planka': { yaw: -22, pitch: 12, hold: true, at: kneePlank },
  'latt-sidoplanka': { yaw: -12, pitch: 14, hold: true, even: true, at: kneeSidePlank },
  'latt-situps': { yaw: -22, pitch: 12, at: sitUpTo(-60) },
  'latt-benlyft': { yaw: -18, pitch: 12, at: (t) => bentLegs(() => wave(t)) },
  'latt-cykelcrunches': { yaw: -18, pitch: 14, reps: 2, at: (t) => bentLegs((i) => turn(t, i)) },
};
