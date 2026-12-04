/*
 * The doodle trail's sketches: small line drawings on a 48 × 48 grid, drawn stroke by
 * stroke in order. Stroke only, no fills, round caps (a zero-length stroke draws a dot).
 * Each is a thing from a Tamil wedding or from the studio's craft.
 */

export const SKETCHES = {
  /** The studio's camera: body, lens, flash. */
  camera: [
    'M8 17 h8 l3 -4 h10 l3 4 h8 a3 3 0 0 1 3 3 v16 a3 3 0 0 1 -3 3 H8 a3 3 0 0 1 -3 -3 V20 a3 3 0 0 1 3 -3 z',
    'M31.5 28 a7.5 7.5 0 1 1 -15 0 a7.5 7.5 0 1 1 15 0',
    'M27 28 a3 3 0 1 1 -6 0',
    'M37 21.5 h2',
  ],
  /** A wall calendar with one date ringed: the muhurtham. */
  calendar: [
    'M9 12 h30 a2 2 0 0 1 2 2 v24 a2 2 0 0 1 -2 2 H9 a2 2 0 0 1 -2 -2 V14 a2 2 0 0 1 2 -2 z',
    'M7 19 h34',
    'M16 8 v7 M32 8 v7',
    'M14 26 h0.01 M20 26 h0.01 M34 26 h0.01 M14 33 h0.01 M20 33 h0.01 M26 33 h0.01 M34 33 h0.01',
    'M31 26 c0 -3 -6 -3 -6.5 0 c-0.3 3 5.5 3.5 6.5 0.5 c0.4 -1.6 -0.5 -2.5 -2 -3',
  ],
  /** A string of jasmine buds. */
  jasmine: [
    'M4 13 C 15 31, 33 31, 44 13',
    'M13.5 22 a2.6 2.6 0 1 1 -5.2 0 a2.6 2.6 0 1 1 5.2 0 M22.5 27 a2.6 2.6 0 1 1 -5.2 0 a2.6 2.6 0 1 1 5.2 0',
    'M30.7 27 a2.6 2.6 0 1 1 -5.2 0 a2.6 2.6 0 1 1 5.2 0 M39.7 22 a2.6 2.6 0 1 1 -5.2 0 a2.6 2.6 0 1 1 5.2 0',
    'M24 29.5 v6 M22 38 c0 -2 4 -2 4 0 c0 2.4 -2 4 -2 4 c0 0 -2 -1.6 -2 -4 z',
  ],
  /** A map pin: the districts. */
  pin: [
    'M24 42 C 18 35, 11 27, 11 19 a13 13 0 0 1 26 0 c0 8 -7 16 -13 23 z',
    'M28.5 19 a4.5 4.5 0 1 1 -9 0 a4.5 4.5 0 1 1 9 0',
    'M14 44 q10 -3 20 0',
  ],
  /** A kuthu vilakku, lit. */
  lamp: [
    'M24 5 c3.5 4 3.5 7.5 0 10 c-3.5 -2.5 -3.5 -6 0 -10 z',
    'M11 18 q13 9 26 0',
    'M24 22.5 v13 M21 27 h6 M21.5 31 h5',
    'M15 42 c2 -4 5 -6.5 9 -6.5 s7 2.5 9 6.5 z',
  ],
  /** A four-point sparkle and a small one. */
  sparkle: [
    'M22 8 C 23 19, 27 23, 38 24 C 27 25, 23 29, 22 40 C 21 29, 17 25, 6 24 C 17 23, 21 19, 22 8 z',
    'M39 7 v7 M35.5 10.5 h7',
  ],
  /** An open album with a photo on its left page. */
  album: [
    'M24 13 q-8 -4 -17 -1 v27 q9 -3 17 1 z',
    'M24 13 q8 -4 17 -1 v27 q-9 -3 -17 1',
    'M11 18 h9 v8 h-9 z',
    'M28 20 h9 M28 24 h7 M28 28 h9',
  ],
  /** A strip of film. */
  film: [
    'M5 15 h38 v18 H5 z',
    'M9 18.5 h2 M15 18.5 h2 M21 18.5 h2 M27 18.5 h2 M33 18.5 h2 M39 18.5 h0.5 M9 29.5 h2 M15 29.5 h2 M21 29.5 h2 M27 29.5 h2 M33 29.5 h2 M39 29.5 h0.5',
    'M17 22 v4 M30 22 v4',
    'M21 25.5 l2.5 -2.5 l2 2 l1.5 -1.5',
  ],
  /** The thali's thread, its knot and the pendant. */
  knot: [
    'M4 28 C 12 21, 17 31, 21 25 c2 -3.5 6.5 -3.5 6 0 c-0.5 3.5 -7 2.5 -4.5 -1.5 c2.5 -3 7 0.5 9.5 1.5 C 36 30, 40 22, 44 25',
    'M24.5 27.5 v4',
    'M24.5 32 c-3 0 -4.5 2.5 -3.5 5 c1 2 3.5 3.5 3.5 3.5 s2.5 -1.5 3.5 -3.5 c1 -2.5 -0.5 -5 -3.5 -5 z',
  ],
  /** A heart. */
  heart: [
    'M24 40 C 11 31, 6 23, 10 15.5 c3.5 -6 11 -5.5 14 1 c3 -6.5 10.5 -7 14 -1 c4 7.5 -1 15.5 -14 24.5 z',
    'M37 8 l2 -2 M40 12 h3',
  ],
  /** A palm-leaf manuscript with its tie. */
  scroll: [
    'M7 18 h34 a4 4 0 0 1 0 8 H7 a4 4 0 0 1 0 -8 z',
    'M12 21 h14 M12 23.5 h22',
    'M24 26 q1.5 8 -5 13 M24 26 q3 7 8 10',
  ],
  /** Two wedding rings, linked, with a stone. */
  rings: [
    'M27 29 a9 9 0 1 1 -18 0 a9 9 0 1 1 18 0',
    'M39 29 a9 9 0 1 1 -18 0 a9 9 0 1 1 18 0',
    'M15 15 l3 -4 l3 4 l-3 3.5 z',
  ],
  /** A mandapam: plinth, four pillars, roof and kalasam. */
  mandapam: [
    'M6 41 h36 M9 37 h30',
    'M12 37 V19 M20 37 V19 M28 37 V19 M36 37 V19',
    'M9 19 h30 L24 8 z',
    'M24 8 v-3 M22.5 5 h3',
  ],
  /** A framed photograph: hills and a sun. */
  frame: [
    'M9 9 h30 v30 H9 z',
    'M13 13 h22 v22 H13 z',
    'M13 31 l6.5 -7 l5 5 l3 -3 l7.5 7',
    'M31 19 h0.01',
  ],
  /** A pulli kolam: nine dots and the line round them. */
  kolam: [
    'M16 16 h0.01 M24 16 h0.01 M32 16 h0.01 M16 24 h0.01 M24 24 h0.01 M32 24 h0.01 M16 32 h0.01 M24 32 h0.01 M32 32 h0.01',
    'M24 9 L39 24 L24 39 L9 24 z',
    'M20 12 C 12 12, 12 20, 20 20 C 28 20, 28 28, 20 28 C 12 28, 12 36, 20 36 M28 12 C 36 12, 36 20, 28 20 C 20 20, 20 28, 28 28 C 36 28, 36 36, 28 36',
  ],
  /** Filter coffee in a tumbler and davara, steaming. */
  coffee: [
    'M17.5 16 h13 l-2 20 h-9 z',
    'M9 34 q15 10 30 0',
    'M21 12 c-2 -2.5 2 -3.5 0 -6.5 M27 12 c-2 -2.5 2 -3.5 0 -6.5',
  ],
  /** A flower garland with its tassel. */
  garland: [
    'M6 9 C 9 33, 39 33, 42 9',
    'M12.6 21 a2.8 2.8 0 1 1 -5.6 0 a2.8 2.8 0 1 1 5.6 0 M18.8 27.5 a2.8 2.8 0 1 1 -5.6 0 a2.8 2.8 0 1 1 5.6 0',
    'M34.8 27.5 a2.8 2.8 0 1 1 -5.6 0 a2.8 2.8 0 1 1 5.6 0 M41 21 a2.8 2.8 0 1 1 -5.6 0 a2.8 2.8 0 1 1 5.6 0',
    'M24 30.5 v5 M21.5 36 l2.5 6 l2.5 -6',
  ],
  /** A banana leaf, served. */
  leaf: [
    'M5 35 C 13 15, 33 8, 44 10 C 40 23, 26 36, 5 35 z',
    'M5 35 C 19 27, 31 19, 44 10',
    'M15 29 l1 -6 M23 24 l1.5 -7 M31 18.5 l1.5 -6',
  ],
  /** A speech bubble: questions. */
  chat: [
    'M9 11 h30 a4 4 0 0 1 4 4 v13 a4 4 0 0 1 -4 4 H21 l-8 7 v-7 H9 a4 4 0 0 1 -4 -4 V15 a4 4 0 0 1 4 -4 z',
    'M16 21.5 h0.01 M24 21.5 h0.01 M32 21.5 h0.01',
  ],
  /** An envelope with a wax seal. */
  envelope: [
    'M6 14 h36 v23 H6 z',
    'M6 14 l18 13 l18 -13',
    'M27 29 a3 3 0 1 1 -6 0 a3 3 0 1 1 6 0',
  ],
  /** A lotus on the water. */
  lotus: [
    'M24 37 C 18 30, 18 20, 24 11 C 30 20, 30 30, 24 37 z',
    'M24 37 C 15 35, 9 27, 9 19 C 17 21, 22 28, 24 37 M24 37 C 33 35, 39 27, 39 19 C 31 21, 26 28, 24 37',
    'M7 42 q8.5 -3 17 0 t17 0',
  ],
  /** A paper plane and its looping flight. */
  plane: [
    'M10 25 L42 9 L33 39 L25 29 z',
    'M25 29 L42 9 M25 29 l-1 8 l4.5 -5',
    'M4 38 c4 -6 9 2 5 4 c-3 1.5 -3 -5 3 -8',
  ],
} as const

export type SketchKey = keyof typeof SKETCHES
