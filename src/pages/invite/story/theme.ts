import type { Colourway, InviteTheme } from '../../../lib/invite'
import { photoUrl } from '../../../lib/images'
import { svgUrl, themeStyle, type ThemeStyle } from '../themes'
import type { SceneKind } from './scenes'

/*
 * The story invite (layout "story"): an opening ritual (doors, an arch, silk
 * curtains, a gatefold or a sealed envelope) gives way to a scrolling page:
 * invocation and names, scratch-to-reveal date and countdown, the functions on
 * a timeline, the venue, RSVP and a closing blessing. Fourteen designs are drawn
 * for it here (three of them after the reels of Dec 2026: Ivory Gates, Sandal
 * Relief and Landmark, then the painted-scene four: Temple Sunset, Lake Palace,
 * Shore Temple and Temple Night); every other theme borrows its colours and fonts from
 * `themes.ts` and opens from an envelope.
 *
 * `art` holds optional painted assets (generated outside the app and dropped
 * into /public/invite/<theme>/). With none, everything is drawn in SVG and CSS,
 * so a design is complete before its art arrives. Kept free of React.
 */

export type OpenerKind = 'doors' | 'arch' | 'curtains' | 'strings' | 'gates' | 'envelope' | 'chapel' | 'jaali'
export type Bloom = 'lotus' | 'rose' | 'marigold' | 'jasmine' | 'bougainvillea' | 'peony'
export type Finale = 'lanterns' | 'petals' | 'stars' | 'diyas' | 'confetti'
export type GatePattern = 'lotus' | 'peacock' | 'kolam' | 'none'
export type EventCards = 'timeline' | 'arches' | 'jewel' | 'wash'

export interface StoryArt {
  /** Still of the closed opener, 9:16. Doors and gates are cut down the middle from it. */
  opener?: string
  /** Short clip of the opener opening (played on tap instead of the CSS animation), 9:16, muted. */
  openerVideo?: string
  /** Painted floral frame with an empty centre, 9:16; sits behind the names. */
  frame?: string
  /** Painted venue, 4:3. */
  venue?: string
}

export interface StoryTheme {
  id: InviteTheme
  opener: OpenerKind
  /** Page background (any CSS background). */
  bg: string
  /** Paper of the cards on the page. */
  paper: string
  ink: string
  muted: string
  accent: string
  onAccent: string
  line: string
  dark: boolean
  /** The opener's material: [base, shadow, highlight]. */
  shell: [string, string, string]
  /** Brass / zari / gold trim. */
  trim: string
  /** Wax seal or medallion. */
  seal: string
  gate: GatePattern
  blooms: Bloom[]
  /** Petal colours for the blooms: [outer, inner, heart]. */
  petal: [string, string, string]
  leaf: string
  finale: Finale
  fx: string[]
  /** Names. */
  script: string
  /** Headings and small caps. */
  serif: string
  ta: string
  art: StoryArt
  /** The functions on a timeline (default) or as arched cards. */
  eventCards?: EventCards
  /** A photo held still behind the page while the words scroll over it in dark panels. */
  backdrop?: string
  /** More photos of the same place; the backdrop moves on to the next as the guest scrolls. The first is `backdrop`. */
  chapters?: { photo: string; label: { en: string; ta: string } }[]
  /** Embossed paper: the names pressed into the page, the cards raised off it. */
  emboss?: boolean
  /** Names are set at 3.3em; wide display faces need less. */
  nameScale?: number
  /**
   * A sacred emblem over the names that also turns slowly behind the page as the guest scrolls:
   * a stained-glass rose window (church) or an eight-pointed star rosette (mosque).
   */
  crown?: 'rose' | 'star'
  /** Stained-glass colours for the rose window. */
  glass?: string[]
  /** A painted landscape fills the opening page; the names sit in its sky (scenes.tsx). */
  scene?: SceneKind
  /** A deep jewel band behind the ceremonies, with its own text colours; the cards alternate `cards`. */
  band?: { bg: string; ink: string; muted: string; accent: string; line: string; paper: string; cards: [string, string] }
  /** A painted zigzag border over each section: [ground, triangles, dots]. */
  zigzag?: [string, string, string]
  /** Jasmine flowers drift down the page instead of petals. */
  jasmine?: boolean
  /**
   * Watercolour Bloom: painted flowers bloom open behind the names, butterflies
   * cross the page, and the bride and the groom each get a page of their own (bloom.tsx).
   */
  watercolor?: boolean
  /**
   * A birthday design (birthday.tsx): its own opener, hero and single card for one honoree,
   * the age and the hosts; the rest of the page (date, programme, venue, RSVP, wishes) is shared.
   */
  birthday?: BirthdayKind
  /** False when the couple turned the flowers off: no blooms, no jasmine, no falling petals. */
  flowers?: boolean
}

export type BirthdayKind = 'thottil' | 'balloons' | 'neon' | 'manivizha'

/** Painted assets as they arrive: `ASSETS.lotus = { frame: '/invite/lotus/frame.webp' }`. */
const ASSETS: Partial<Record<InviteTheme, StoryArt>> = {}

type Drawn = Omit<StoryTheme, 'id' | 'art'>

const GOLD = '#d4a64a'

const DRAWN: Partial<Record<InviteTheme, Drawn>> = {
  athangudi: {
    opener: 'doors', gate: 'none',
    bg: 'linear-gradient(180deg, #f6ead6 0%, #f1dfc2 100%)', paper: '#fbf3e4',
    ink: '#3b1f12', muted: 'rgba(59,31,18,0.66)', accent: '#a5432a', onAccent: '#fff6e8', line: 'rgba(120,64,30,0.28)', dark: false,
    shell: ['#6b3a1e', '#3b1f12', '#94582f'], trim: '#d9a24a', seal: '#a5432a',
    blooms: ['marigold', 'jasmine'], petal: ['#f29a1f', '#ffc04a', '#b5520d'], leaf: '#4f7a3a',
    finale: 'diyas', fx: ['#f29a1f', '#ffc04a', '#fff6e8'],
    script: 'Great Vibes', serif: 'Cinzel', ta: 'Kavivanar',
  },
  kanjivaram: {
    opener: 'curtains', gate: 'none',
    bg: 'radial-gradient(120% 70% at 50% 0%, #7a1440 0%, #4a0a24 60%, #2c0515 100%)', paper: 'rgba(255,240,226,0.06)',
    ink: '#fbe9d0', muted: 'rgba(251,233,208,0.7)', accent: '#e2b450', onAccent: '#3a0618', line: 'rgba(226,180,80,0.35)', dark: true,
    shell: ['#a3134f', '#5a0d2c', '#d1306f'], trim: '#e2b450', seal: '#e2b450',
    blooms: ['jasmine', 'rose'], petal: ['#fff7ec', '#f6dccb', '#e2b450'], leaf: '#2f6b47',
    finale: 'petals', fx: ['#e2b450', '#fff1d6', '#d1306f'],
    script: 'Pinyon Script', serif: 'Cinzel', ta: 'Noto Serif Tamil',
  },
  lotus: {
    opener: 'gates', gate: 'lotus',
    bg: 'linear-gradient(180deg, #fff6f4 0%, #fbe7ea 100%)', paper: '#fffaf8',
    ink: '#5b1830', muted: 'rgba(91,24,48,0.64)', accent: '#c2476b', onAccent: '#fff', line: 'rgba(194,71,107,0.28)', dark: false,
    shell: ['#f7d3dc', '#e6a9b9', '#fff0f3'], trim: '#c9a052', seal: '#c9a052',
    blooms: ['lotus', 'peony'], petal: ['#f37a9e', '#ffd0dd', '#f2c14e'], leaf: '#4f8a5b',
    finale: 'petals', fx: ['#f37a9e', '#ffd0dd', '#ffffff'],
    script: 'Great Vibes', serif: 'Cormorant Garamond', ta: 'Kavivanar',
  },
  ruby: {
    opener: 'arch', gate: 'none',
    bg: 'linear-gradient(180deg, #fdf3e8 0%, #f6e3cf 100%)', paper: '#fffaf2',
    ink: '#4a0a16', muted: 'rgba(74,10,22,0.64)', accent: '#9e1631', onAccent: '#fff4e6', line: 'rgba(158,22,49,0.25)', dark: false,
    shell: ['#2f6f86', '#1c4a5c', '#4d93ab'], trim: '#e8b86a', seal: '#9e1631',
    blooms: ['bougainvillea', 'rose'], petal: ['#d9327a', '#f27aa9', '#f6e3a0'], leaf: '#3f7a46',
    finale: 'petals', fx: ['#d9327a', '#f27aa9', '#e8b86a'],
    script: 'Pinyon Script', serif: 'Playfair Display', ta: 'Noto Serif Tamil',
  },
  moonlit: {
    opener: 'envelope', gate: 'none',
    bg: 'radial-gradient(120% 80% at 50% 0%, #1d2a5a 0%, #0f1733 55%, #070b1c 100%)', paper: 'rgba(231,226,207,0.05)',
    ink: '#f3efe2', muted: 'rgba(243,239,226,0.68)', accent: '#e7d9a8', onAccent: '#0f1733', line: 'rgba(231,217,168,0.3)', dark: true,
    shell: ['#18234a', '#0b1230', '#2a3a72'], trim: '#c9c3a8', seal: '#e9e4d2',
    blooms: ['jasmine'], petal: ['#fbfaf4', '#ece8da', '#e7c76a'], leaf: '#3d6b55',
    finale: 'stars', fx: ['#ffffff', '#e7d9a8', '#cbd5ff'],
    script: 'Great Vibes', serif: 'Cormorant Garamond', ta: 'Noto Serif Tamil',
  },
  kolam: {
    opener: 'gates', gate: 'kolam',
    bg: 'linear-gradient(180deg, #faf4ea 0%, #f2e6d3 100%)', paper: '#fffbf4',
    ink: '#4a1a10', muted: 'rgba(74,26,16,0.64)', accent: '#a8321f', onAccent: '#fff8ee', line: 'rgba(168,50,31,0.26)', dark: false,
    shell: ['#9a3220', '#6e2015', '#b8452f'], trim: '#f6efe2', seal: '#f6efe2',
    blooms: ['marigold', 'jasmine'], petal: ['#f4a21c', '#ffd25e', '#a8321f'], leaf: '#4c7a3c',
    finale: 'diyas', fx: ['#f4a21c', '#ffffff', '#a8321f'],
    script: 'Great Vibes', serif: 'Marcellus', ta: 'Arima',
  },
  marigold: {
    opener: 'strings', gate: 'none',
    bg: 'linear-gradient(180deg, #fff3d6 0%, #ffe3a8 100%)', paper: '#fffaf0',
    ink: '#5a1a08', muted: 'rgba(90,26,8,0.66)', accent: '#c24a12', onAccent: '#fff8ea', line: 'rgba(194,74,18,0.28)', dark: false,
    shell: ['#f6a21a', '#d9780d', '#ffc94a'], trim: '#c24a12', seal: '#c24a12',
    blooms: ['marigold', 'rose'], petal: ['#f59a12', '#ffcb3d', '#c2410c'], leaf: '#3f7a2e',
    finale: 'petals', fx: ['#f59a12', '#ffcb3d', '#e2363a'],
    script: 'Allura', serif: 'Cinzel', ta: 'Kavivanar',
  },
  peacock: {
    opener: 'gates', gate: 'peacock',
    bg: 'radial-gradient(120% 75% at 50% 0%, #0b4c50 0%, #06363a 55%, #03211f 100%)', paper: 'rgba(214,178,94,0.06)',
    ink: '#f6edd2', muted: 'rgba(246,237,210,0.7)', accent: '#d6b25e', onAccent: '#06363a', line: 'rgba(214,178,94,0.32)', dark: true,
    shell: ['#0c5a5e', '#06363a', '#178a86'], trim: '#d6b25e', seal: '#1f4fa3',
    blooms: ['lotus', 'rose'], petal: ['#f2a7b8', '#ffe2e8', '#d6b25e'], leaf: '#2c7a55',
    finale: 'lanterns', fx: ['#d6b25e', '#5fd1c3', '#ffffff'],
    script: 'Pinyon Script', serif: 'Cinzel', ta: 'Noto Serif Tamil',
  },
  emerald: {
    opener: 'arch', gate: 'none',
    bg: 'linear-gradient(180deg, #e7f4f1 0%, #cfe9e4 100%)', paper: '#f7fcfa',
    ink: '#0d3b3e', muted: 'rgba(13,59,62,0.66)', accent: '#0f6b6f', onAccent: '#f2ead3', line: 'rgba(15,107,111,0.26)', dark: false,
    shell: ['#2a9a98', '#126b6b', '#5cc2bc'], trim: '#c9a85a', seal: '#c9a85a',
    blooms: ['rose', 'jasmine'], petal: ['#ffffff', '#eef2ee', '#e9d79a'], leaf: '#5a8f6a',
    finale: 'lanterns', fx: ['#c9a85a', '#ffffff', '#5cc2bc'],
    script: 'Great Vibes', serif: 'Cormorant Garamond', ta: 'Noto Serif Tamil',
  },
  rangoli: {
    opener: 'envelope', gate: 'none',
    bg: 'linear-gradient(180deg, #fff6e6 0%, #ffe9c7 100%)', paper: '#fffbf3',
    ink: '#3d0d3a', muted: 'rgba(61,13,58,0.64)', accent: '#d4306a', onAccent: '#fff', line: 'rgba(212,48,106,0.25)', dark: false,
    shell: ['#d4306a', '#9c1f4c', '#f05a8e'], trim: '#ffb81c', seal: '#ffb81c',
    blooms: ['marigold', 'peony'], petal: ['#ff7a1a', '#ffd23f', '#d4306a'], leaf: '#2f8a5a',
    finale: 'confetti', fx: ['#ff7a1a', '#ffd23f', '#d4306a', '#2bb3a6', '#7c3aed'],
    script: 'Allura', serif: 'Playfair Display', ta: 'Kavivanar',
  },
  lamp: {
    opener: 'doors', gate: 'none',
    bg: 'radial-gradient(120% 75% at 50% 0%, #4a250c 0%, #2a1406 55%, #150a03 100%)', paper: 'rgba(240,181,69,0.06)',
    ink: '#fbecd0', muted: 'rgba(251,236,208,0.7)', accent: '#f0b545', onAccent: '#2a1406', line: 'rgba(240,181,69,0.32)', dark: true,
    shell: ['#5a3214', '#2e180a', '#7d4a22'], trim: '#e8b04a', seal: '#e8b04a',
    blooms: ['jasmine', 'marigold'], petal: ['#fffaf0', '#f3e7cf', GOLD], leaf: '#4f7a3a',
    finale: 'diyas', fx: ['#f0b545', '#ffd98a', '#ff9a3c'],
    script: 'Pinyon Script', serif: 'Cinzel', ta: 'Noto Serif Tamil',
  },
  // Ivory gates, a quiet page in thin serif; no blooms.
  editorial: {
    opener: 'gates', gate: 'none',
    bg: 'linear-gradient(180deg, #fbf8f1 0%, #f3ede1 100%)', paper: '#fffdf8',
    ink: '#23201b', muted: 'rgba(35,32,27,0.68)', accent: '#7a5a2b', onAccent: '#fffdf8', line: 'rgba(35,32,27,0.2)', dark: false,
    shell: ['#efe8da', '#d9cfbb', '#fbf8f1'], trim: '#a98a55', seal: '#a98a55',
    blooms: [], petal: ['#ffffff', '#f1ece0', '#c9b58a'], leaf: '#8a9a7a',
    finale: 'petals', fx: ['#e9dfc8', '#ffffff', '#c9b58a'],
    script: 'Italiana', serif: 'Cormorant Garamond', ta: 'Noto Serif Tamil',
    eventCards: 'arches', nameScale: 0.82,
  },
  // One colour of paper; everything is pressed into it or raised off it.
  relief: {
    opener: 'envelope', gate: 'none',
    bg: `url("${reliefTile()}") center top / 92px 92px, linear-gradient(180deg, #f3e2d8 0%, #ecd5c8 100%)`, paper: '#f1dfd4',
    ink: '#4a2a22', muted: 'rgba(74,42,34,0.74)', accent: '#8a3b2e', onAccent: '#fff5ee', line: 'rgba(138,59,46,0.22)', dark: false,
    shell: ['#ecd5c8', '#d9bcab', '#f7e9e0'], trim: '#c79a6a', seal: '#8a3b2e',
    blooms: [], petal: ['#f7e9e0', '#ecd5c8', '#c79a6a'], leaf: '#b79a86',
    finale: 'petals', fx: ['#f7e9e0', '#e2c4b4', '#c79a6a'],
    script: 'Marcellus', serif: 'Marcellus', ta: 'Noto Serif Tamil',
    eventCards: 'arches', emboss: true, nameScale: 0.74,
  },
  // A temple photo stays put while the invitation scrolls over it; further down it gives way to the tank, then the hall.
  landmark: {
    opener: 'doors', gate: 'none',
    bg: 'linear-gradient(180deg, #1a120c 0%, #0d0906 100%)', paper: 'rgba(255,255,255,0.07)',
    ink: '#fff6e6', muted: 'rgba(255,246,230,0.8)', accent: '#f2c877', onAccent: '#1a120c', line: 'rgba(242,200,119,0.34)', dark: true,
    shell: ['#5a3214', '#2e180a', '#7d4a22'], trim: '#e8b04a', seal: '#e8b04a',
    blooms: [], petal: ['#fffaf0', '#f3e7cf', GOLD], leaf: '#4f7a3a',
    finale: 'diyas', fx: ['#f0b545', '#ffd98a', '#ff9a3c'],
    script: 'Italiana', serif: 'Cormorant Garamond', ta: 'Noto Serif Tamil',
    eventCards: 'arches', nameScale: 0.82, backdrop: photoUrl('d_madurai', 1080),
    chapters: [
      { photo: photoUrl('d_madurai', 1080), label: { en: 'The gopuram', ta: 'கோபுரம்' } },
      { photo: photoUrl('t_meenakshi_corridor', 1080), label: { en: 'The temple tank', ta: 'கோயில் குளம்' } },
      { photo: photoUrl('t_temple_pillars', 1080), label: { en: 'The pillared hall', ta: 'தூண் மண்டபம்' } },
    ],
  },
  // Church: a stone porch with a rose window over oak doors; it lights up, the doors swing in.
  chapel: {
    opener: 'chapel', gate: 'none',
    bg: 'linear-gradient(180deg, #fbf8f2 0%, #f1ebe0 100%)', paper: '#fffdf9',
    ink: '#1f2433', muted: 'rgba(31,36,51,0.68)', accent: '#7a5a22', onAccent: '#fffdf8', line: 'rgba(122,90,34,0.26)', dark: false,
    shell: ['#6b4426', '#3d2512', '#8e5d36'], trim: '#c9a35a', seal: '#7a1f2b',
    blooms: ['rose', 'jasmine'], petal: ['#ffffff', '#f4efe4', '#e6cf8f'], leaf: '#6f8f6a',
    finale: 'petals', fx: ['#ffffff', '#f4efe4', '#e6cf8f'],
    script: 'Pinyon Script', serif: 'Cormorant Garamond', ta: 'Noto Serif Tamil',
    eventCards: 'arches', crown: 'rose', glass: ['#2b5cc4', '#b8322a', '#e0a526', '#2f8a5a', '#7a3fa0', '#2b5cc4'],
  },
  // Mosque: a carved marble jaali under an onion arch, lit from behind; the screens slide apart under hanging lanterns.
  jaali: {
    opener: 'jaali', gate: 'none',
    bg: `url("${starTile('#e3c47a')}") center top / 64px 64px, radial-gradient(120% 70% at 50% 0%, #1f3057 0%, #121d3a 55%, #0a1126 100%)`, paper: 'rgba(227,196,122,0.07)',
    ink: '#f7f0dd', muted: 'rgba(247,240,221,0.72)', accent: '#e3c47a', onAccent: '#0c1428', line: 'rgba(227,196,122,0.34)', dark: true,
    shell: ['#efe4cf', '#c9b48e', '#fbf5e8'], trim: '#d9b56a', seal: '#d9b56a',
    blooms: [], petal: ['#fffaf0', '#f3e7cf', GOLD], leaf: '#4f7a5a',
    finale: 'lanterns', fx: ['#e3c47a', '#fff1c8', '#ffffff'],
    script: 'Pinyon Script', serif: 'Marcellus', ta: 'Noto Serif Tamil',
    eventCards: 'arches', crown: 'star',
  },
  // The painted-scene designs: a landscape drawn in vector behind the names, a temple
  // zigzag between sections, the ceremonies as jewel cards under gold arches.
  kovil: {
    opener: 'doors', gate: 'none',
    bg: `url("${jaalTile('#7a0f2a', 0.07)}") center top / 56px 56px, linear-gradient(180deg, #fdf3e1 0%, #f8e6c8 100%)`, paper: '#fffaf0',
    ink: '#4a0d1c', muted: 'rgba(74,13,28,0.7)', accent: '#7a0f2a', onAccent: '#fdf3e1', line: 'rgba(122,15,42,0.24)', dark: false,
    shell: ['#7a3b1e', '#43200f', '#a5602f'], trim: '#e0b25a', seal: '#7a0f2a',
    blooms: ['jasmine', 'marigold'], petal: ['#fffdf6', '#f5e6b8', '#f2c14e'], leaf: '#3f6f34',
    finale: 'petals', fx: ['#fffdf6', '#fff4dc', '#f5e6b8'],
    script: 'Pinyon Script', serif: 'Cinzel', ta: 'Noto Serif Tamil',
    eventCards: 'jewel', scene: 'kovil', jasmine: true, zigzag: ['#7a0f2a', '#f6e6cc', '#2f6b47'],
    band: {
      bg: `url("${jaalTile('#e9c46a', 0.16)}") center top / 56px 56px, radial-gradient(120% 80% at 50% 0%, #17604a 0%, #0c3f30 60%, #072a20 100%)`,
      ink: '#fbf1dc', muted: 'rgba(251,241,220,0.78)', accent: '#e9c46a', line: 'rgba(233,196,106,0.42)', paper: 'rgba(255,255,255,0.06)', cards: ['#6d0f24', '#0f4d3a'],
    },
  },
  palace: {
    opener: 'arch', gate: 'none',
    bg: `url("${jaalTile('#6a2440', 0.06)}") center top / 56px 56px, linear-gradient(180deg, #fdf4ec 0%, #f7e2d6 100%)`, paper: '#fffaf6',
    ink: '#3e1628', muted: 'rgba(62,22,40,0.7)', accent: '#6a2440', onAccent: '#fdf4ec', line: 'rgba(106,36,64,0.24)', dark: false,
    shell: ['#efe2cf', '#c9b392', '#fbf3e6'], trim: '#c9a052', seal: '#6a2440',
    blooms: ['lotus', 'jasmine'], petal: ['#f49ab4', '#fbd3de', '#f2c14e'], leaf: '#4a7a50',
    finale: 'petals', fx: ['#fffdf6', '#fbd3de', '#f6e3c8'],
    script: 'Playfair Display', serif: 'Cormorant Garamond', ta: 'Noto Serif Tamil', nameScale: 0.78,
    eventCards: 'jewel', scene: 'palace', jasmine: true, zigzag: ['#6a2440', '#fbeee6', '#c9a052'],
    band: {
      bg: `url("${jaalTile('#e6c37a', 0.15)}") center top / 56px 56px, radial-gradient(120% 80% at 50% 0%, #3b2350 0%, #261638 60%, #170d24 100%)`,
      ink: '#fbf0e6', muted: 'rgba(251,240,230,0.78)', accent: '#e6c37a', line: 'rgba(230,195,122,0.42)', paper: 'rgba(255,255,255,0.06)', cards: ['#6a2440', '#2d3a6b'],
    },
  },
  shore: {
    opener: 'gates', gate: 'kolam',
    bg: `url("${jaalTile('#1f4e63', 0.06)}") center top / 56px 56px, linear-gradient(180deg, #fbf3ea 0%, #f3e4d2 100%)`, paper: '#fffaf3',
    ink: '#1d3440', muted: 'rgba(29,52,64,0.7)', accent: '#1f4e63', onAccent: '#fbf3ea', line: 'rgba(31,78,99,0.24)', dark: false,
    shell: ['#d9c3a5', '#b49a80', '#efe0c8'], trim: '#c79a5a', seal: '#1f4e63',
    blooms: ['jasmine', 'lotus'], petal: ['#fffdf6', '#fbe3d6', '#e0805e'], leaf: '#3f6f44',
    finale: 'petals', fx: ['#fffdf6', '#fbe3d6', '#f6d8b8'],
    script: 'Cinzel', serif: 'Cormorant Garamond', ta: 'Noto Serif Tamil', nameScale: 0.6,
    eventCards: 'jewel', scene: 'shore', jasmine: true, zigzag: ['#1f4e63', '#fbf3ea', '#e0805e'],
    band: {
      bg: `url("${jaalTile('#f2c08a', 0.15)}") center top / 56px 56px, radial-gradient(120% 80% at 50% 0%, #1d5a6c 0%, #123f4e 60%, #0a2a36 100%)`,
      ink: '#fbf3ea', muted: 'rgba(251,243,234,0.78)', accent: '#f2c08a', line: 'rgba(242,192,138,0.42)', paper: 'rgba(255,255,255,0.06)', cards: ['#7a3b2a', '#1f4e63'],
    },
  },
  deepam: {
    opener: 'doors', gate: 'none',
    bg: `url("${jaalTile('#f2c66b', 0.08)}") center top / 56px 56px, linear-gradient(180deg, #121a3c 0%, #0b1028 100%)`, paper: 'rgba(242,198,107,0.07)',
    ink: '#f8eed8', muted: 'rgba(248,238,216,0.76)', accent: '#f2c66b', onAccent: '#121a3c', line: 'rgba(242,198,107,0.34)', dark: true,
    shell: ['#3a2a55', '#1d1436', '#56407a'], trim: '#f2c66b', seal: '#f2c66b',
    blooms: ['jasmine', 'marigold'], petal: ['#fffdf6', '#f5e6b8', '#f2c14e'], leaf: '#2f5a4a',
    finale: 'diyas', fx: ['#ffcf6b', '#ffe9b0', '#fff6e0'],
    script: 'Great Vibes', serif: 'Cinzel', ta: 'Noto Serif Tamil',
    eventCards: 'jewel', scene: 'night', jasmine: true, zigzag: ['#1c2257', '#5a0f2a', '#f2c66b'],
    band: {
      bg: `url("${jaalTile('#f2c66b', 0.16)}") center top / 56px 56px, radial-gradient(120% 80% at 50% 0%, #5a1430 0%, #3a0a1c 60%, #22050f 100%)`,
      ink: '#fbf0e0', muted: 'rgba(251,240,224,0.78)', accent: '#f2c66b', line: 'rgba(242,198,107,0.42)', paper: 'rgba(255,255,255,0.06)', cards: ['#5a0f2a', '#1c2a5a'],
    },
  },
  // ── Birthdays (birthday.tsx). `opener` is only the picker's fallback face; each draws its own. ──
  // First birthday: nursery pastels, a saree thottil and a cot mobile.
  thottil: {
    opener: 'curtains', gate: 'none',
    bg: `url("${dotTile('#b8466a', 0.07)}") center top / 34px 34px, linear-gradient(180deg, #fff6ef 0%, #fdeae8 55%, #efe9f7 100%)`, paper: '#fffaf6',
    ink: '#43344f', muted: 'rgba(67,52,79,0.72)', accent: '#b8466a', onAccent: '#fff8f3', line: 'rgba(184,70,106,0.24)', dark: false,
    shell: ['#f7d6dc', '#e7aebb', '#fff0f2'], trim: '#e8b96a', seal: '#b8466a',
    blooms: ['jasmine', 'rose'], petal: ['#f7c6d0', '#fde6ea', '#fbe3a6'], leaf: '#8fc2a6',
    finale: 'stars', fx: ['#f7c6d0', '#bfe3d6', '#fbe3a6', '#c9d8f5'],
    script: 'Fredoka', serif: 'Fredoka', ta: 'Baloo Thambi 2', nameScale: 0.82,
    birthday: 'thottil',
  },
  // Kids' party: sunny paper, primary balloons, a cake with candles to blow out.
  balloons: {
    opener: 'strings', gate: 'none',
    bg: `url("${dotTile('#ff5a5f', 0.12)}") center top / 34px 34px, linear-gradient(180deg, #fffbe6 0%, #fff1c2 100%)`, paper: '#ffffff',
    ink: '#2b2350', muted: 'rgba(43,35,80,0.72)', accent: '#d6361f', onAccent: '#ffffff', line: 'rgba(43,35,80,0.18)', dark: false,
    shell: ['#3ec1d3', '#2a8f9e', '#7fdbe6'], trim: '#ffc83d', seal: '#d6361f',
    blooms: [], petal: ['#ff5a5f', '#ffc83d', '#3ec1d3'], leaf: '#7bd389',
    finale: 'confetti', fx: ['#ff5a5f', '#ffc83d', '#3ec1d3', '#7bd389', '#8e6cf0'],
    script: 'Lilita One', serif: 'Fredoka', ta: 'Baloo Thambi 2', nameScale: 0.9,
    birthday: 'balloons',
  },
  // Teen or grown-up: a night club ticket, neon tubes and a disco ball.
  neon: {
    opener: 'envelope', gate: 'none',
    bg: `url("${gridTile('#38e8ff')}") center bottom / 48px 48px, radial-gradient(120% 70% at 50% 0%, #2a0f4a 0%, #14082a 55%, #07030f 100%)`, paper: 'rgba(255,255,255,0.06)',
    ink: '#f6efff', muted: 'rgba(246,239,255,0.74)', accent: '#ff6ad9', onAccent: '#14082a', line: 'rgba(56,232,255,0.34)', dark: true,
    shell: ['#2a0f4a', '#14082a', '#4a1f7a'], trim: '#38e8ff', seal: '#ff4fd8',
    blooms: [], petal: ['#ff4fd8', '#38e8ff', '#ffe066'], leaf: '#38e8ff',
    finale: 'stars', fx: ['#ff4fd8', '#38e8ff', '#ffe066', '#ffffff'],
    script: 'Yellowtail', serif: 'Unbounded', ta: 'Catamaran', nameScale: 0.9,
    birthday: 'neon',
  },
  // Elders' milestone: silk, brass lamps, mango leaves and jasmine; the family's blessings.
  manivizha: {
    opener: 'doors', gate: 'none',
    bg: `url("${jaalTile('#8c1c13', 0.06)}") center top / 56px 56px, linear-gradient(180deg, #fdf3e1 0%, #f6e2c0 100%)`, paper: '#fffaf0',
    ink: '#3f0d0a', muted: 'rgba(63,13,10,0.72)', accent: '#8c1c13', onAccent: '#fff6e6', line: 'rgba(140,28,19,0.24)', dark: false,
    shell: ['#8c1c13', '#5a0f0a', '#b8321f'], trim: '#d9a43e', seal: '#d9a43e',
    blooms: ['jasmine', 'marigold'], petal: ['#fffdf6', '#f5e6b8', '#f2c14e'], leaf: '#3f6f34',
    finale: 'diyas', fx: ['#ffcf6b', '#ffe9b0', '#fff6e0'],
    script: 'Yeseva One', serif: 'Cinzel', ta: 'Noto Serif Tamil', nameScale: 0.78,
    eventCards: 'arches', jasmine: true, zigzag: ['#8c1c13', '#fbefd9', '#d9a43e'],
    birthday: 'manivizha',
  },
  bloom: {
    opener: 'envelope', gate: 'none',
    bg: `url("${newsTile()}") center top / 240px 240px, radial-gradient(60% 40% at 12% 18%, rgba(127,179,194,0.16), transparent 70%), radial-gradient(50% 36% at 92% 62%, rgba(240,165,147,0.14), transparent 70%), linear-gradient(180deg, #f7f2e8 0%, #f1e9da 100%)`,
    paper: '#fffdf8',
    ink: '#2b3e44', muted: 'rgba(43,62,68,0.74)', accent: '#7a1f2e', onAccent: '#fbf6ec', line: 'rgba(79,138,156,0.3)', dark: false,
    shell: ['#efe6d6', '#cdbfa6', '#fbf6ec'], trim: '#b08d57', seal: '#7a1f2e',
    blooms: ['rose', 'peony'], petal: ['#f6c6cf', '#fbe3e6', '#d97a72'], leaf: '#8c9a6e',
    finale: 'petals', fx: ['#ec9aac', '#f6c6cf', '#d97a72', '#a9cfd8'],
    script: 'Alex Brush', serif: 'Cinzel', ta: 'Noto Serif Tamil', nameScale: 1.05,
    eventCards: 'wash', watercolor: true,
  },
}

/** Faint newsprint: three columns of type, a headline, the ground of Watercolour Bloom. */
function newsTile(): string {
  let rows = ''
  for (let c = 0; c < 3; c++) {
    for (let r = 0; r < 34; r++) {
      const k = Math.sin((c * 97 + r) * 12.9898) * 43758.5453
      const f = k - Math.floor(k)
      const w = (r % 11 === 10 ? 0.5 : 1) * (54 + f * 14)
      rows += `<rect x="${8 + c * 78}" y="${((c === 0 ? 30 : 10) + r * 6.6).toFixed(1)}" width="${w.toFixed(1)}" height="1.7"/>`
    }
  }
  return svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240" viewBox="0 0 240 240"><g fill="#5e584c" opacity="0.06"><rect x="8" y="10" width="68" height="5"/><rect x="8" y="18" width="50" height="5"/>${rows}</g></svg>`)
}

/** Soft polka dots: two staggered dots per tile. */
function dotTile(c: string, o: number): string {
  return svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" width="34" height="34" viewBox="0 0 34 34"><g fill="${c}" opacity="${o}"><circle cx="8" cy="8" r="3"/><circle cx="25" cy="25" r="3"/></g></svg>`)
}
/** A faint neon floor grid. */
function gridTile(c: string): string {
  return svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 48 48"><path d="M0 0.5H48M0.5 0V48" stroke="${c}" stroke-width="1" opacity="0.09"/></svg>`)
}
/** A gold lattice (jaal) tile: diamonds with a rosette, dots at the crossings. */
function jaalTile(c: string, o: number): string {
  return svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" width="56" height="56" viewBox="0 0 56 56"><g fill="none" stroke="${c}" stroke-width="0.9" opacity="${o}"><path d="M28 2C36 14 42 20 54 28C42 36 36 42 28 54C20 42 14 36 2 28C14 20 20 14 28 2Z"/><circle cx="28" cy="28" r="5"/><path d="M28 23v-6M28 33v6M23 28h-6M33 28h6"/></g><g fill="${c}" opacity="${Math.min(1, o * 1.6)}"><circle cx="0" cy="0" r="2"/><circle cx="56" cy="0" r="2"/><circle cx="0" cy="56" r="2"/><circle cx="56" cy="56" r="2"/><circle cx="28" cy="28" r="1.6"/></g></svg>`)
}

/** A faint eight-pointed star lattice for the page behind the mosque design. */
function starTile(c: string): string {
  const sq = (s: number) => `M${32 - s} ${32 - s}H${32 + s}V${32 + s}H${32 - s}Z`
  return svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64"><g fill="none" stroke="${c}" stroke-width="0.7" opacity="0.13"><path d="${sq(14)}"/><path d="${sq(14)}" transform="rotate(45 32 32)"/><path d="M0 0L18 18M64 0L46 18M0 64L18 46M64 64L46 46"/></g></svg>`)
}

/** A four-petal kolam knot with its pulli, as a relief: a light edge up-left, a shadow down-right. */
function reliefTile(): string {
  const knot = 'M46 14C58 14 58 32 46 46C34 60 34 78 46 78C58 78 58 60 46 46C34 32 34 14 46 14ZM14 46C14 34 32 34 46 46C60 58 78 58 78 46C78 34 60 34 46 46C32 58 14 58 14 46Z'
  const dots = [[0, 0], [92, 0], [0, 92], [92, 92]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3"/>`).join('')
  const layer = (c: string, o: number, d: number) => `<g transform="translate(${d} ${d})" opacity="${o}"><path d="${knot}" fill="none" stroke="${c}" stroke-width="1.6" stroke-linecap="round"/><g fill="${c}">${dots}</g></g>`
  return svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" width="92" height="92" viewBox="0 0 92 92">${layer('#ffffff', 0.8, -0.9)}${layer('#7a4030', 0.2, 0.9)}</svg>`)
}

/** Designs drawn for the story page (the old "3D" set). */
export const STORY_THEMES = Object.keys(DRAWN) as InviteTheme[]
export const isStoryTheme = (t: InviteTheme) => t in DRAWN
/** Designs that sit on a photo keep their own colours; a colourway would not read on it. */
export const keepsOwnColours = (t: InviteTheme) => !!DRAWN[t]?.backdrop

const FINALE: Record<ThemeStyle['fx'], Finale> = {
  petals: 'petals', twinkle: 'stars', rain: 'stars', sway: 'petals', confetti: 'confetti', float: 'lanterns', none: 'petals',
}

/** Any other theme on the story page: its own colours and fonts, an envelope opener. */
function fromClassic(id: InviteTheme): Drawn {
  const s = themeStyle(id)
  return {
    opener: 'envelope', gate: 'none',
    bg: s.base, paper: s.dark ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.72)',
    ink: s.ink, muted: s.muted, accent: s.accent, onAccent: s.onAccent, line: s.line, dark: s.dark,
    shell: [s.tone, shade(s.tone, -0.28), shade(s.tone, 0.18)], trim: s.accent, seal: s.accent,
    blooms: ['jasmine', 'rose'], petal: [s.fxColors[0] ?? '#ffffff', s.fxColors[1] ?? '#f6e7da', s.accent], leaf: '#5a8a5a',
    finale: FINALE[s.fx], fx: s.fxColors.length ? s.fxColors : [s.accent],
    script: s.name.family, serif: 'Cormorant Garamond', ta: s.taName.family,
  }
}

type Palette = Pick<StoryTheme, 'bg' | 'paper' | 'ink' | 'muted' | 'accent' | 'onAccent' | 'line' | 'dark'>
const light = (bg: string, ink: string, accent: string): Palette => ({ bg, paper: 'rgba(255,255,255,0.62)', ink, muted: `${ink}a8`, accent, onAccent: '#ffffff', line: `${accent}47`, dark: false })
const deep = (bg: string, ink: string, accent: string, onAccent: string): Palette => ({ bg, paper: 'rgba(255,255,255,0.07)', ink, muted: `${ink}b8`, accent, onAccent, line: `${accent}59`, dark: true })

/**
 * Colourways: a gradient background with text colours that read on it (ink at 7:1 or better,
 * accent at 4.5:1). A design keeps its opener, blooms and fonts and wears these colours on the page.
 */
export const COLOURWAY: Record<Colourway, { name: { en: string; ta: string }; palette: Palette }> = {
  dawn: { name: { en: 'Dawn', ta: 'விடியல்' }, palette: light('linear-gradient(180deg, #fff1e6 0%, #ffd9d0 48%, #e9d5f2 100%)', '#4a1f3a', '#a8355f') },
  sandal: { name: { en: 'Sandal', ta: 'சந்தனம்' }, palette: light('linear-gradient(180deg, #fbf1dc 0%, #f1dcb4 60%, #e7c890 100%)', '#45280f', '#7d430b') },
  rosewater: { name: { en: 'Rosewater', ta: 'பன்னீர்' }, palette: light('linear-gradient(160deg, #fff5f5 0%, #fbdfe4 55%, #f4c6d0 100%)', '#5b1830', '#a02549') },
  jasmine: { name: { en: 'Jasmine', ta: 'மல்லிகை' }, palette: light('linear-gradient(180deg, #fbfcf2 0%, #eef3d8 55%, #dbe7bd 100%)', '#23371b', '#3a631d') },
  mint: { name: { en: 'Mint', ta: 'புதினா' }, palette: light('linear-gradient(165deg, #f0fbf6 0%, #cfeee2 55%, #a9dccd 100%)', '#0f3b33', '#0c5c4d') },
  sky: { name: { en: 'Sky', ta: 'வானம்' }, palette: light('linear-gradient(180deg, #f2f8ff 0%, #d7e8fb 55%, #bcd3f3 100%)', '#14294d', '#1f4c96') },
  kumkum: { name: { en: 'Kumkum', ta: 'குங்குமம்' }, palette: deep('radial-gradient(120% 70% at 50% 0%, #a3122f 0%, #6d0a22 55%, #3d0513 100%)', '#fff0e0', '#f2c46a', '#3d0513') },
  peacock: { name: { en: 'Peacock', ta: 'மயில்' }, palette: deep('linear-gradient(170deg, #0e5a63 0%, #0b3f55 50%, #132a4f 100%)', '#eafaf6', '#f0c060', '#0b2a3a') },
  plum: { name: { en: 'Plum', ta: 'நாவல்' }, palette: deep('linear-gradient(170deg, #5a2260 0%, #3d174e 55%, #24103a 100%)', '#f8ecff', '#f1b6d8', '#3d174e') },
  midnight: { name: { en: 'Midnight', ta: 'நள்ளிரவு' }, palette: deep('radial-gradient(120% 80% at 50% 0%, #1f2d5c 0%, #101a3c 55%, #070b1e 100%)', '#eef2ff', '#e8c77a', '#101a3c') },
}

const cache = new Map<string, StoryTheme>()

/** The design as drawn, or wearing one of the colourways; `flowers: false` strips its blooms. */
export function storyTheme(id: InviteTheme, colourway?: Colourway, flowers = true): StoryTheme {
  const key = `${id}/${colourway ?? ''}/${flowers ? 1 : 0}`
  let t = cache.get(key)
  if (!t) {
    t = { ...(DRAWN[id] ?? fromClassic(id)), ...(colourway && !keepsOwnColours(id) ? COLOURWAY[colourway].palette : null), id, art: ASSETS[id] ?? {} }
    // Without flowers the falling petals turn into a soft sparkle.
    if (!flowers) t = { ...t, flowers: false, blooms: [], jasmine: false, finale: t.finale === 'petals' ? 'stars' : t.finale }
    cache.set(key, t)
  }
  return t
}

export const storyFonts = (t: StoryTheme) => [t.script, t.serif, t.ta, ...(t.birthday === 'neon' ? ['Monoton'] : [])]

/** The sheets (map, fortune, share) are drawn by the classic page; they get this theme's colours. */
export function sheetStyle(t: StoryTheme): ThemeStyle {
  const base = themeStyle(t.id)
  return { ...base, base: t.dark ? '#120d0a' : '#fffaf4', ink: t.ink, muted: t.muted, accent: t.accent, onAccent: t.onAccent, line: t.line, dark: t.dark, card: t.paper, layout: 'center', panel: undefined, split: undefined }
}

/** #rrggbb lightened (+) or darkened (−) by a fraction. */
export function shade(hex: string, k: number): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim())
  if (!m) return hex
  const n = parseInt(m[1], 16)
  const ch = (v: number) => Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k)
  const r = ch(n >> 16), g = ch((n >> 8) & 255), b = ch(n & 255)
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`
}
