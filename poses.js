// The positions the 3D figure moves into. Units are centimetres, for a person about 170 cm tall.
// x is the way the person faces, y is up, z is their right. The floor is y = 0.
// hip: centre of the pelvis. pel, lo, hi, head: [lean forward, lean right, turn right] in degrees for the
//   pelvis, lower spine, upper spine and head. 90 forward is face down, -90 is lying on the back.
// L, R: legs [ankle, way the knee points, way the toes point]. A, B: left and right arm
//   [wrist, way the elbow points, way the fingers point, way the back of the hand faces].
// A leg or arm can be a function of the joints solved before it: L, R, spine, then B, A.
// cam: [turn, height] in degrees. 0 looks at the person's right side, 90 at their front.
// feel: where the stretch is felt, coloured on the body. from: the starting position.
const pt = (p, x = 0, y = 0, z = 0) => [p[0] + x, p[1] + y, p[2] + z];
const between = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const X = [1, 0, 0], UP = [0, 1, 0], DOWN = [0, -1, 0], BACK = [-1, 0, 0];
const FEET = { L: [[0, 8, -10], X, [1, 0, -.15]], R: [[0, 8, 10], X, [1, 0, .15]] };
const HANG = { A: [[3, 88, -23], [-1, 0, -.3], [.1, -1, 0], [0, 0, -1]], B: [[3, 88, 23], [-1, 0, .3], [.1, -1, 0], [0, 0, 1]] };
const FOURS = { L: [[-64, 5, -10], [.4, -1, 0], BACK], R: [[-64, 5, 10], [.4, -1, 0], BACK], A: [[23, 5, -17], [-1, 0, -.2], X], B: [[23, 5, 17], [-1, 0, .2], X] };

const STARTS = {
  stand: { hip: [0, 89, 0], pel: [0, 0, 0], ...FEET, ...HANG },
  fours: { hip: [-24, 48, 0], pel: [87, 0, 0], head: [70, 0, 0], ...FOURS },
  sit: { hip: [-24, 12, 0], pel: [0, 0, 0], L: [[56, 9, -8], UP, [.1, 1, 0]], R: [[56, 9, 8], UP, [.1, 1, 0]], A: [[-26, 9, -25], BACK, X], B: [[-26, 9, 25], BACK, X] },
  back: { hip: [0, 12, 0], pel: [-90, 0, 0], L: [[44, 8, -10], UP, X], R: [[44, 8, 10], UP, X], A: [[0, 5, -27], [0, 0, -1], X], B: [[0, 5, 27], [0, 0, 1], X] },
  front: { hip: [0, 11, 0], pel: [90, 0, 0], head: [80, 0, 0], L: [[-81, 6, -9], DOWN, BACK], R: [[-81, 6, 9], DOWN, BACK], A: [[62, 4, -16], [0, 0, -1], X], B: [[62, 4, 16], [0, 0, 1], X] },
  chair: { hip: [0, 56, 0], pel: [0, 0, 0], L: [[40, 8, -11], [.6, 1, 0], X], R: [[40, 8, 11], [.6, 1, 0], X], A: [[24, 66, -13], [-1, 0, -.5], X], B: [[24, 66, 13], [-1, 0, .5], X] },
};

const POSES = {
  reach: { from: 'stand', cam: [66, 8], feel: ['sideL', 'sideR', 'shoL', 'shoR'], hip: [0, 89, 0], pel: [0, 0, 0], ...FEET,
    A: [[3, 193, -4], [.2, 0, -1], [0, .75, 1], UP], B: [[3, 193, 4], [.2, 0, 1], [0, .75, -1], UP] },
  side: { from: 'stand', cam: [78, 8], feel: ['sideR'], hip: [0, 88, 5], pel: [0, -4, 0], lo: [0, -16, 0], hi: [0, -36, 0], head: [0, -40, 0], ...FEET,
    B: j => [pt(j.Rs, 3, 38, -35), [0, .6, 1], [0, .5, -1], UP], A: j => [pt(j.Lk, 3, 21, -9), [-.4, 0, -1], DOWN, [0, 0, -1]] },
  neck: { from: 'stand', crop: 1, cam: [74, 6], feel: ['neckR'], hip: [0, 89, 0], pel: [0, 0, 0], head: [0, -34, 0], ...FEET, B: HANG.B,
    A: j => [pt(j.head, 0, 12, -5), [0, .1, -1], [0, -.25, 1], UP] },
  cross: { from: 'stand', crop: 1, cam: [58, 12], feel: ['shoR'], hip: [0, 89, 0], pel: [0, 0, 0], ...FEET,
    B: j => [pt(j.Rs, 29, -1, -43), [.3, -1, .4], [.5, 0, -.85], X], A: j => [pt(j.Be, 9, 9, -1), [.4, -1, -.5], [-.1, 1, .3], X] },
  triceps: { from: 'stand', crop: 1, cam: [-52, 16], feel: ['armR'], hip: [0, 89, 0], pel: [0, 0, 0], head: [6, 0, 0], ...FEET,
    B: j => [pt(j.neck, -13, 9, 4), [-.1, 1, .25], [-.1, -1, -.1], BACK], A: j => [pt(j.Be, -3, 3, -6), [-.2, .7, -1], [-.1, -.1, 1], UP] },
  chest: { from: 'stand', cam: [28, 8], feel: ['chest', 'shoL', 'shoR'], hip: [2, 89, 0], pel: [2, 0, 0], hi: [-12, 0, 0], head: [-10, 0, 0], ...FEET,
    A: [[-35, 101, -4], [-.1, -.3, -1], [-.5, -1, .5], BACK], B: [[-35, 101, 4], [-.1, -.3, 1], [-.5, -1, -.5], BACK] },
  wrist: { from: 'stand', crop: 1, cam: [22, 12], feel: ['foreR'], hip: [0, 89, 0], pel: [0, 0, 0], hi: [0, 0, 14], ...FEET,
    B: j => [pt(j.Rs, 47, -4, -18), DOWN, [.12, 1, 0], BACK], A: j => [pt(j.Bh, 2, 14, -10), [.1, -1, -.5], [.3, .1, 1], X] },
  fold: { from: 'stand', cam: [18, 8], feel: ['hamL', 'hamR', 'calfL', 'calfR'], hip: [-10, 87, 0], pel: [82, 0, 0], lo: [108, 0, 0], hi: [146, 0, 0], head: [164, 0, 0], ...FEET,
    A: [[26, 21, -15], [-1, 0, -.4], DOWN, [0, 0, -1]], B: [[26, 21, 15], [-1, 0, .4], DOWN, [0, 0, 1]] },
  quad: { from: 'stand', wall: 58, cam: [42, 12], feel: ['quadR'], hip: [0, 89, 0], pel: [0, 0, 0], L: [[0, 8, -6], X, X], R: [[-20, 80, 10], [.1, -1, 0], [-.35, 1, 0]],
    B: j => [pt(j.Ra, -5, 7, 3), [-1, 0, .3], [-.2, -1, 0], BACK], A: [[49, 133, -17], [0, -1, -.4], [.15, 1, 0], BACK] },
  calf: { from: 'stand', wall: 56, cam: [-22, 8], feel: ['calfR'], hip: [-6, 80, 0], pel: [16, 0, 0], L: [[24, 8, -10], X, X], R: [[-44, 8, 10], X, X],
    A: [[48, 128, -17], [0, -1, -.4], [.15, 1, 0], BACK], B: [[48, 128, 17], [0, -1, .4], [.15, 1, 0], BACK] },
  dog: { from: 'fours', cam: [14, 8], feel: ['hamL', 'hamR', 'calfL', 'calfR'], hip: [0, 79, 0], pel: [128, 0, 0], hi: [134, 0, 0], head: [146, 0, 0], L: [[-33, 9, -10], X, [1, -.05, 0]], R: [[-33, 9, 10], X, [1, -.05, 0]],
    A: [[74, 5, -18], [0, .2, -1], X], B: [[74, 5, 18], [0, .2, 1], X] },
  lunge: { from: 'fours', cam: [24, 10], feel: ['hipR'], hip: [2, 45, 0], pel: [-4, 0, 0], L: [[44, 8, -10], [.6, 1, 0], X], R: [[-56, 5, 10], [.3, -1, 0], BACK],
    A: j => [pt(j.Lk, -7, 9, -5), [-.6, 0, -1], X], B: j => [pt(j.Lk, -8, 10, 5), [-.6, 0, 1], [1, 0, -.4]] },
  halfsplit: { from: 'fours', cam: [18, 10], feel: ['hamR', 'calfR'], hip: [-8, 48, 0], pel: [50, 0, 0], lo: [62, 0, 0], hi: [80, 0, 0], head: [72, 0, 0], R: [[62, 9, 10], UP, [.1, 1, 0]], L: [[-48, 5, -10], [.4, -1, 0], BACK],
    A: [[40, 16, -22], [-1, 0, -.3], [.3, -1, 0], [0, 0, -1]], B: [[40, 16, 24], [-1, 0, .3], [.3, -1, 0], [0, 0, 1]] },
  child: { from: 'fours', cam: [26, 16], feel: ['back', 'gluL', 'gluR'], hip: [-21, 28, 0], pel: [74, 0, 0], lo: [80, 0, 0], hi: [106, 0, 0], head: [112, 0, 0], L: [[-24, 5, -9], [1, -.25, -.45], BACK], R: [[-24, 5, 9], [1, -.25, .45], BACK],
    A: [[74, 4, -18], [0, .3, -1], X], B: [[74, 4, 18], [0, .3, 1], X] },
  catcow: { from: 'fours', cam: [16, 8], feel: ['back'], hip: [-24, 48, 0], pel: [52, 0, 0], lo: [58, 0, 0], hi: [116, 0, 0], head: [160, 0, 0], ...FOURS,
    alt: { hip: [-24, 48, 0], pel: [112, 0, 0], lo: [108, 0, 0], hi: [64, 0, 0], head: [28, 0, 0], ...FOURS } },
  sphinx: { from: 'front', cam: [28, 10], feel: ['belly', 'lowback'], hip: [0, 11, 0], pel: [84, 0, 0], lo: [70, 0, 0], hi: [34, 0, 0], head: [8, 0, 0], L: STARTS.front.L, R: STARTS.front.R,
    A: [[62, 4, -17], [-.5, -1, 0], X], B: [[62, 4, 17], [-.5, -1, 0], X] },
  seatfold: { from: 'sit', cam: [24, 10], feel: ['hamL', 'hamR', 'lowback'], hip: [-24, 12, 0], pel: [38, 0, 0], lo: [50, 0, 0], hi: [74, 0, 0], head: [76, 0, 0], L: STARTS.sit.L, R: STARTS.sit.R,
    A: j => [pt(j.La, -9, 13, -5), [0, .2, -1], [1, -.1, 0]], B: j => [pt(j.Ra, -9, 13, 5), [0, .2, 1], [1, -.1, 0]] },
  butterfly: { from: 'sit', cam: [62, 18], feel: ['innL', 'innR'], hip: [-10, 12, 0], pel: [6, 0, 0], L: [[24, 7, -5], [.25, 0, -1], [1, .1, 0]], R: [[24, 7, 5], [.25, 0, 1], [1, .1, 0]],
    A: [[25, 18, -8], [-.3, .1, -1], [1, -.5, .5]], B: [[25, 18, 8], [-.3, .1, 1], [1, -.5, -.5]] },
  twist: { from: 'sit', cam: [34, 14], feel: ['back', 'gluR'], hip: [-20, 12, 0], pel: [0, 0, 0], lo: [0, 0, 14], hi: [0, 0, 44], head: [0, 0, 84], R: [[20, 8, 10], UP, X], L: [[61, 9, -9], UP, [.1, 1, 0]],
    B: [[-46, 9, 22], [-1, 0, .3], [-1, 0, .3]], A: j => [pt(j.Rk, 4, -3, 11), [1, .2, -.2], [-.2, -1, .2], [0, 0, 1]] },
  pigeon: { from: 'fours', cam: [64, 26], feel: ['gluR'], hip: [0, 17, 0], pel: [22, 0, 0], lo: [28, 0, 0], hi: [22, 0, 0], head: [14, 0, 0], R: [[34, 7, -14], [.5, -.1, 1], [.3, 0, -1]], L: [[-80, 6, -10], DOWN, BACK],
    A: [[45, 9, -27], [-1, 0, -.4], X], B: [[45, 9, 30], [-1, 0, .4], X] },
  figure4: { from: 'back', cam: [126, 30], feel: ['gluR'], hip: [0, 12, 0], pel: [-88, 0, 0], hi: [-82, 0, 0], head: [-72, 0, 0], L: [[20, 57, -9], [-1, .5, 0], [0, 1, 0]],
    R: j => [pt(j.Lk, 6, 7, 4), [-.1, .1, 1], [-.1, .5, -1]],
    A: j => [pt(between(j.Lp, j.Lk, .55), 9, 0, -7), [0, .4, -1], [.2, .3, 1], X], B: j => [pt(between(j.Lp, j.Lk, .55), 9, 0, 8), [0, .4, 1], [.2, .3, -1], X] },
  knees: { from: 'back', cam: [22, 14], feel: ['lowback', 'gluL', 'gluR'], hip: [0, 13, 0], pel: [-84, 0, 0], hi: [-88, 0, 0], head: [-86, 0, 0], L: [[8, 38, -9], [-1, .55, -.1], [.8, .8, 0]], R: [[8, 38, 9], [-1, .55, .1], [.8, .8, 0]],
    A: j => [pt(between(j.Lk, j.La, .3), 0, 9, -4), [0, .2, -1], [.5, .1, 1], UP], B: j => [pt(between(j.Rk, j.Ra, .3), 0, 9, 4), [0, .2, 1], [.5, .1, -1], UP] },
  lietwist: { from: 'back', cam: [72, 44], feel: ['back', 'sideL', 'gluL'], hip: [0, 15, 0], pel: [-90, 0, 78], lo: [-90, 0, 48], hi: [-90, 0, 6], head: [-90, 0, -50], R: [[38, 6, 34], [-.4, 0, 1], [1, 0, .5]], L: [[38, 19, 36], [-.4, 0, 1], [1, 0, .5]],
    A: [[-50, 5, -68], [-1, 0, 0], [0, 0, -1]], B: [[-50, 5, 68], [-1, 0, 0], [0, 0, 1]] },
  happy: { from: 'back', cam: [82, 42], feel: ['innL', 'innR', 'gluL', 'gluR'], hip: [0, 13, 0], pel: [-84, 0, 0], hi: [-86, 0, 0], head: [-86, 0, 0], L: [[-18, 60, -24], [-1, -.3, -.8], [-1, .1, -.3]], R: [[-18, 60, 24], [-1, -.3, .8], [-1, .1, .3]],
    A: j => [pt(j.La, -5, 1, -7), [.2, .1, -1], [.4, 1, .3], [0, 0, -1]], B: j => [pt(j.Ra, -5, 1, 7), [.2, .1, 1], [.4, 1, -.3], [0, 0, 1]] },
  bridge: { from: 'back', cam: [18, 8], feel: ['hipL', 'hipR', 'gluL', 'gluR'], hip: [2, 45, 0], pel: [-116, 0, 0], lo: [-124, 0, 0], hi: [-146, 0, 0], head: [-92, 0, 0], L: [[40, 8, -10], [.5, 1, 0], X], R: [[40, 8, 10], [.5, 1, 0], X],
    A: [[14, 4, -26], [0, 0, -1], X], B: [[14, 4, 26], [0, 0, 1], X] },
  legsup: { from: 'back', wall: 18, cam: [16, 16], feel: ['hamL', 'hamR'], hip: [2, 12, 0], pel: [-90, 0, 0], L: [[8, 93, -9], [-1, 0, 0], [-1, .25, 0]], R: [[8, 93, 9], [-1, 0, 0], [-1, .25, 0]],
    A: [[-22, 4, -44], [-.4, 0, -1], [1, 0, -.4]], B: [[-22, 4, 44], [-.4, 0, 1], [1, 0, .4]] },
  chairfold: { from: 'chair', chair: 1, cam: [26, 10], feel: ['back'], hip: [0, 56, 0], pel: [48, 0, 0], lo: [60, 0, 0], hi: [100, 0, 0], head: [134, 0, 0], L: [[40, 8, -17], [.6, 1, -.1], X], R: [[40, 8, 17], [.6, 1, .1], X],
    A: [[55, 19, -9], [-1, 0, -.2], DOWN, [0, 0, -1]], B: [[55, 19, 9], [-1, 0, .2], DOWN, [0, 0, 1]] },
  chairfour: { from: 'chair', chair: 1, cam: [48, 14], feel: ['gluR'], hip: [0, 56, 0], pel: [18, 0, 0], hi: [26, 0, 0], head: [22, 0, 0], L: [[40, 8, -11], [.6, 1, 0], X],
    R: j => [pt(j.Lk, -3, 13, 0), [.7, -.1, 1], [.2, .1, -1]], A: j => [pt(j.Ra, -7, 7, 2), [-.3, 0, -1], [1, -.2, .2]], B: j => [pt(j.Rk, -9, 8, 0), [-.5, 0, 1], [1, -.2, .1]] },
  rest: { from: 'back', cam: [38, 26], feel: [], hip: [0, 12, 0], pel: [-90, 0, 0], L: [[81, 8, -16], UP, [.25, 1, -.5]], R: [[81, 8, 16], UP, [.25, 1, .5]],
    A: [[-6, 5, -38], [-.4, 0, -1], [1, 0, -.3]], B: [[-6, 5, 38], [-.4, 0, 1], [1, 0, .3]] },
};
