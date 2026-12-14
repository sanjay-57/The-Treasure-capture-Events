/*
 * E-invites without a server: the whole invite travels in the URL fragment as
 * base64url JSON, `/i/<theme>#<payload>`. Forty-three designs, sixteen free
 * and twenty-seven premium (four of them birthday designs), each in two layouts: the story page (an opening
 * ritual, then a scroll through the day) and the single card (also the PNG).
 * Eleven of them also have a 3D cinematic scene (pages/invite/cinematic).
 * Old links with the retired `gopuram` id open as Lantern Night. When the backend lands, the same page reads
 * `/api/invite/<code>` instead and links shrink to `/i/abc123`.
 * Keep this file free of React imports.
 */

export const FREE_THEMES = [
  "shore",
  "ivory",
  "jasmine",
  "kolam",
  "mono",
  "marigold",
  "blush",
  "turmeric",
  "lamp",
  "pattu",
  "moonlit",
  "rose",
  "paisley",
  "landmark",
  // Birthdays
  "thottil",
  "balloons",
] as const

export const PREMIUM_THEMES = [
  "bloom",
  "kovil",
  "palace",
  "deepam",
  "lantern",
  "kanjivaram",
  "ruby",
  "banana",
  "monsoon",
  "peacock",
  "athangudi",
  "sunburst",
  "aurora",
  "deco",
  "lotus",
  "madras",
  "terrazzo",
  "seigaiha",
  "rangoli",
  "emerald",
  "confetti",
  "editorial",
  "relief",
  "chapel",
  "jaali",
  "madurai",
  "covenant",
  "nikah",
  "lens",
  "windowmaker",
  "aperture",
  "aura",
  "solenne",
  "petalia",
  "celeste",
  "thamira",
  "malligai",
  "mayil",
  "vilakku",
  "nilavu",
  "mangalyam",
  "mothiram",
  "thaambulam",
  "madal",
  "valayal",
  "thoranam",
  "padam",
  "pallanguzhi",
  "panneer",
  // Birthdays
  "neon",
  "manivizha",
] as const

export type InviteTheme = typeof FREE_THEMES[number] | typeof PREMIUM_THEMES[number]

export const isPremium = (t: InviteTheme) =>
  (PREMIUM_THEMES as readonly string[]).includes(t)

/**
 * What the invite is for. Wedding designs carry a pair of names; birthday designs one
 * honoree, an optional age and the hosts. The design decides it, so old links stay weddings.
 */
export type Occasion = "wedding" | "birthday"

/** The birthday designs: a first birthday, a kids' party, a teen or adult party, an elders' milestone. */
export const BIRTHDAY_THEMES = ["thottil", "balloons", "neon", "manivizha"] as const satisfies readonly InviteTheme[]

export const isBirthdayTheme = (t: InviteTheme) => (BIRTHDAY_THEMES as readonly string[]).includes(t)

export const occasionOf = (i: Pick<Invite, "theme">): Occasion => (isBirthdayTheme(i.theme) ? "birthday" : "wedding")

/** The designs offered for an occasion, free ones first. */
export const themesFor = (o: Occasion, tier: "free" | "premium") =>
  (tier === "free" ? FREE_THEMES : PREMIUM_THEMES).filter((t) => isBirthdayTheme(t) === (o === "birthday")) as InviteTheme[]

/** Which design an order's invite starts on: a birthday design for a birthday, else a wedding one. */
export function defaultThemeFor(eventType: string, premium: boolean): InviteTheme {
  if (eventType === "birthday") return premium ? "neon" : "balloons"
  return premium ? "lantern" : "ivory"
}

/** "1st", "2nd", "23rd", "11th". */
export function ordinal(n: number): string {
  const t = n % 100
  if (t >= 11 && t <= 13) return `${n}th`
  return `${n}${["th", "st", "nd", "rd"][n % 10] ?? "th"}`
}

/** The Tamil names of the elders' milestone birthdays (60th, 70th, 80th), as families print them. */
export function milestone(age: number | undefined): { en: string; ta: string } | null {
  if (age === 60) return { en: "Manivizha · Shashtiabdapoorthi", ta: "மணிவிழா · சஷ்டியப்த பூர்த்தி" }
  if (age === 70) return { en: "Bheemaratha Shanthi", ta: "பீமரத சாந்தி" }
  if (age === 80) return { en: "Sathabhishekam", ta: "சதாபிஷேகம்" }
  if (age === 100) return { en: "Poornabhishekam", ta: "பூர்ணாபிஷேகம்" }
  return null
}

/** "1st birthday" / "முதல் பிறந்தநாள்"; without an age just "birthday". */
export function birthdayLabel(age: number | undefined, lang: "en" | "ta"): string {
  if (!age) return lang === "ta" ? "பிறந்தநாள்" : "birthday"
  if (lang === "ta") return age === 1 ? "முதல் பிறந்தநாள்" : `${age}-வது பிறந்தநாள்`
  return `${ordinal(age)} birthday`
}

/** A filled-in birthday for the sample links and the /invitations page, suited to each design. */
export function birthdaySample(theme: InviteTheme, date: string): Invite {
  const who: Record<string, { en: string; ta: string; age: number; hosts: [string, string]; venue: string }> = {
    thottil: { en: "Aadhya", ta: "ஆத்யா", age: 1, hosts: ["Amma & Appa", "அம்மா & அப்பா"], venue: "Sri Lakshmi Mini Hall" },
    balloons: { en: "Kavin", ta: "கவின்", age: 6, hosts: ["Amma, Appa & Paati", "அம்மா, அப்பா & பாட்டி"], venue: "Play Planet, Anna Nagar" },
    neon: { en: "Diya", ta: "தியா", age: 18, hosts: ["Mom, Dad & Arun", "அம்மா, அப்பா & அருண்"], venue: "The Terrace, KK Nagar" },
    manivizha: { en: "Thiru. Rajendran", ta: "திரு. ராஜேந்திரன்", age: 60, hosts: ["Children & grandchildren", "மக்களும் பேரக்குழந்தைகளும்"], venue: "Sri Meenakshi Mahal" },
  }
  const w = who[theme] ?? who.balloons
  return {
    en: [w.en, ""],
    ta: [w.ta, ""],
    age: w.age,
    parents: { en: w.hosts[0], ta: w.hosts[1] },
    date,
    time: theme === "manivizha" ? "09:00" : "18:30",
    venue: w.venue,
    address: "Madurai",
    lat: 9.9195,
    lng: 78.1193,
    phone: "9876543210",
    theme,
    tradition: theme === "manivizha" ? "hindu" : undefined,
    layout: "story",
  }
}

/** The invite's title for tabs, previews and the share sheet. */
export function inviteTitle(i: Pick<Invite, "theme" | "en" | "ta" | "age">, lang: "en" | "ta"): string {
  const [a, b] = i[lang]
  if (isBirthdayTheme(i.theme)) return lang === "ta" ? `${a} · ${birthdayLabel(i.age, "ta")}` : `${a}’s ${birthdayLabel(i.age, "en")}`
  return b ? `${a} & ${b}` : a
}

/** Retired theme ids that old links and saved drafts may still carry. */

const RETIRED: Record<string, InviteTheme> = {
  gopuram: "lantern",
  sage: "rose",
  polka: "turmeric",
  stripe: "pattu",
  sunset: "moonlit",
  halftone: "paisley",
  duo: "lamp",
  temple: "lamp",
  editorial: "blush",
  living: "blush",
}

/** A theme id from a link, route or saved draft, with retired ids mapped forward; null if unknown. */

export function toTheme(s: unknown): InviteTheme | null {
  if (typeof s !== "string") return null

  const t = RETIRED[s] ?? s

  return (FREE_THEMES as readonly string[]).includes(t) ||
    (PREMIUM_THEMES as readonly string[]).includes(t)
    ? t as InviteTheme
    : null
}

/** The invocation at the top of the invite: Pillaiyar Suzhi / Shree Ganeshay Namah, Bismillah, a cross, or none. */

export type Tradition = "hindu" | "muslim" | "christian" | "none"

/**
 * `story` opens with a ritual into a scrolling page; `card` is the single still card (also the PNG);
 * `cinematic` is the 3D scene, for the designs that have one (others show their story page).
 */

export type InviteLayout = "story" | "card" | "cinematic"

/**
 * Colourways: a background gradient with the text colours that suit it. Any design can wear one
 * on its story page and story card; the palettes are in pages/invite/story/theme.ts.
 */

export const COLOURWAYS = [
  "dawn",
  "sandal",
  "rosewater",
  "jasmine",
  "mint",
  "sky",
  "kumkum",
  "peacock",
  "plum",
  "midnight",
] as const

export type Colourway = typeof COLOURWAYS[number]

export const toColourway = (s: unknown): Colourway | undefined =>
  (COLOURWAYS as readonly string[]).includes(s as string) ? (s as Colourway) : undefined

/** One function of the wedding (Nichayathartham, Mehendi, Reception…), as the couple typed it. */

export interface InviteEvent {
  name: string
  date: string
  time: string
  venue?: string
}

export interface Invite {
  /** Names in English and Tamil: [bride, groom]. */

  en: [string, string]

  ta: [string, string]

  parents?: { en: string; ta: string }

  /** ISO date and 24 h muhurtham time, local to the venue. */

  date: string

  time: string

  venue: string

  address?: string

  lat?: number

  lng?: number

  /** Couple's WhatsApp number for RSVP. */

  phone?: string

  theme: InviteTheme

  caricature?: string

  /** Functions besides the muhurtham; the story page lists them on a timeline. */

  events?: InviteEvent[]

  /** Missing on old links: no invocation. */

  tradition?: Tradition

  /** Missing means `story`. */

  layout?: InviteLayout

  /** A line or two of "our story" for the story page. */

  story?: string

  /** Missing means the design's own colours. */

  colourway?: Colourway

  /** Birthday designs: the age being celebrated ("turns 1"). The honoree is `en[0]`, the hosts are `parents`. */

  age?: number

  /** False hides the flowers (blooms, petals, jasmine); missing means they show. */

  flowers?: boolean
}

// Short keys keep the fragment near 300 bytes.

type Wire = {
  e: [string, string]
  t: [string, string]
  p?: [string, string]
  d: string
  h: string
  v: string
  a?: string
  l?: [number, number]
  w?: string
  m: InviteTheme
  c?: string
  x?: [string, string, string, string?][]
  r?: "h" | "m" | "c"
  y?: "c" | "3"
  s?: string
  g?: string
  n?: number
  f?: 0
}

const TRAD_WIRE = { hindu: "h", muslim: "m", christian: "c" } as const
const TRAD_BACK = { h: "hindu", m: "muslim", c: "christian" } as const

const toB64Url = (s: string) => {
  const bytes = new TextEncoder().encode(s)

  let bin = ""

  for (const b of bytes) bin += String.fromCharCode(b)

  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")
}

const fromB64Url = (s: string) => {
  const bin = atob(s.replace(/-/g, "+").replace(/_/g, "/"))

  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)))
}

/** Coordinates to 5 decimals (about 1 m), which is all a map pin needs. */

const round5 = (n: number) => Math.round(n * 1e5) / 1e5

export function encodeInvite(i: Invite): string {
  const w: Wire = {
    e: i.en,
    t: i.ta,
    d: i.date,
    h: i.time,
    v: i.venue,
    m: i.theme,
  }

  if (i.parents) w.p = [i.parents.en, i.parents.ta]

  if (i.address) w.a = i.address

  if (i.lat !== undefined && i.lng !== undefined)
    w.l = [round5(i.lat), round5(i.lng)]

  if (i.phone) w.w = i.phone

  if (i.caricature) w.c = i.caricature

  if (i.events?.length)
    w.x = i.events.map((e) => (e.venue ? [e.name, e.date, e.time, e.venue] : [e.name, e.date, e.time]))

  if (i.tradition && i.tradition !== "none") w.r = TRAD_WIRE[i.tradition]

  if (i.layout === "card") w.y = "c"
  else if (i.layout === "cinematic") w.y = "3"

  if (i.story) w.s = i.story

  if (i.colourway) w.g = i.colourway

  if (i.age) w.n = i.age

  if (i.flowers === false) w.f = 0

  return toB64Url(JSON.stringify(w))
}

/** Null for a damaged or hand-edited link, so the page can show a friendly error. */

export function decodeInvite(payload: string): Invite | null {
  try {
    const w = JSON.parse(fromB64Url(payload)) as Wire

    const theme = toTheme(w.m)

    if (
      !Array.isArray(w.e) ||
      !Array.isArray(w.t) ||
      typeof w.d !== "string" ||
      typeof w.v !== "string" ||
      !theme
    )
      return null

    return {
      en: w.e,
      ta: w.t,
      date: w.d,
      time: w.h ?? "",
      venue: w.v,
      theme,

      parents: w.p ? { en: w.p[0], ta: w.p[1] } : undefined,

      address: w.a,
      lat: w.l?.[0],
      lng: w.l?.[1],
      phone: w.w,
      caricature: w.c,

      events: Array.isArray(w.x)
        ? w.x
            .filter((e) => Array.isArray(e) && typeof e[0] === "string")
            .map(([name, date, time, venue]) => ({ name, date: date ?? "", time: time ?? "", venue }))
        : undefined,

      tradition: w.r && w.r in TRAD_BACK ? TRAD_BACK[w.r] : undefined,
      layout: w.y === "c" ? "card" : w.y === "3" ? "cinematic" : undefined,
      story: typeof w.s === "string" ? w.s : undefined,
      colourway: toColourway(w.g),
      age: typeof w.n === "number" && w.n > 0 && w.n < 130 ? Math.round(w.n) : undefined,
      flowers: w.f === 0 ? false : undefined,
    }
  } catch {
    return null
  }
}

export const invitePath = (i: Invite) => `/i/${i.theme}#${encodeInvite(i)}`

const where = (i: Invite) =>
  i.lat !== undefined && i.lng !== undefined
    ? `${round5(i.lat)},${round5(i.lng)}`
    : encodeURIComponent([i.venue, i.address].filter(Boolean).join(", "))

/** Keyless Google Maps embed for the iframe. */

export const mapEmbedUrl = (i: Invite) =>
  `https://www.google.com/maps?q=${where(i)}&output=embed`

/** One-tap directions; also the QR code target. */

export const directionsUrl = (i: Invite) =>
  `https://www.google.com/maps/dir/?api=1&destination=${where(i)}`

/** Directions to one function: its own venue if it has one, else the wedding venue. */

export const eventDirectionsUrl = (i: Invite, e: InviteEvent) =>
  e.venue && e.venue !== i.venue
    ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(e.venue)}`
    : directionsUrl(i)

/** "Add to Google Calendar" for the muhurtham (or another function), three hours long, India time. */

export function calendarUrl(i: Invite, e?: InviteEvent): string {
  const date = (e?.date ?? i.date).replace(/-/g, "")
  const [h, m] = /^\d{1,2}:\d{2}$/.test(e?.time ?? i.time) ? (e?.time ?? i.time).split(":").map(Number) : [9, 0]
  const at = (hh: number) => `${date}T${String(Math.min(23, hh)).padStart(2, "0")}${String(m).padStart(2, "0")}00`
  const q = new URLSearchParams({
    action: "TEMPLATE",
    text: isBirthdayTheme(i.theme)
      ? `${inviteTitle(i, "en")}${e ? ` · ${e.name}` : ""}`
      : `${i.en[0]} & ${i.en[1]}${e ? ` · ${e.name}` : " · Wedding"}`,
    dates: `${at(h)}/${at(h + 3)}`,
    ctz: "Asia/Kolkata",
    location: [e?.venue ?? i.venue, e?.venue ? "" : i.address ?? ""].filter(Boolean).join(", "),
  })
  return `https://calendar.google.com/calendar/render?${q}`
}

/** RSVP on WhatsApp to the couple, with the "We'll be there" message prefilled. */

export function rsvpUrl(i: Invite, lang: "en" | "ta"): string | null {
  if (!i.phone) return null

  const d = i.phone.replace(/\D/g, "")

  const to = d.length === 10 ? "91" + d : d

  const text = isBirthdayTheme(i.theme)
    ? lang === "ta"
      ? `${i.ta[0]} ${birthdayLabel(i.age, "ta")} விழாவுக்கு நாங்கள் வருகிறோம்!`
      : `We'll be there for ${i.en[0]}'s ${birthdayLabel(i.age, "en")}!`
    : lang === "ta"
      ? `${i.ta[0]} – ${i.ta[1]} திருமணத்துக்கு நாங்கள் வருகிறோம்!`
      : `We'll be there for ${i.en[0]} & ${i.en[1]}'s wedding!`

  return `https://wa.me/${to}?text=${encodeURIComponent(text)}`
}

/** A guest's blessing for the couple, sent to the RSVP number on WhatsApp; null without a number or a message. */

export function wishUrl(i: Invite, message: string): string | null {
  const m = message.trim()
  if (!i.phone || !m) return null

  const d = i.phone.replace(/\D/g, "")

  const to = d.length === 10 ? "91" + d : d

  return `https://wa.me/${to}?text=${encodeURIComponent(m)}`
}

/** Time left until the muhurtham (India time, +05:30), floored to whole seconds; zeros once it has passed. */

export function countdown(i: Pick<Invite, "date" | "time">, now = Date.now()) {
  const at = Date.parse(`${i.date}T${i.time || "00:00"}:00+05:30`)

  const left = Math.max(0, Math.floor((at - now) / 1000))

  return {
    done: left === 0,
    days: Math.floor(left / 86400),
    hours: Math.floor((left % 86400) / 3600),
    minutes: Math.floor((left % 3600) / 60),
    seconds: left % 60,
  }
}

// ─── Themes, sharing and the builder ─────────────────────────────────────────

/**
 * Picker metadata per theme; every theme is a finished design. The look itself
 * (colours, fonts, motif art) lives in `pages/invite/themes.ts`, shared by the
 * page and the PNG. `swatch` is [background, accent] for compact chips.
 */

export const THEME_META: Record<InviteTheme, {
  name: { en: string; ta: string };
  blurb: { en: string; ta: string };
  swatch: [string, string];
}> = {
  ivory: {
    name: { en: "Classic Ivory", ta: "தந்த நிறம்" },
    blurb: {
      en: "Cream paper, double gold frame, floral corners",
      ta: "கிரீம் தாள், இரட்டைத் தங்கச் சட்டம், மலர் மூலைகள்",
    },
    swatch: ["#f6f1e7", "#8a6d3b"],
  },

  jasmine: {
    name: { en: "Jasmine Strands", ta: "மல்லிகைச் சரம்" },
    blurb: {
      en: "White, hanging jasmine, leaf green",
      ta: "வெள்ளை, தொங்கும் மல்லிகை, இலைப் பச்சை",
    },
    swatch: ["#fdfcf8", "#5f8a5a"],
  },

  kolam: {
    name: { en: "Kolam Gatefold", ta: "கோல மடிப்பு" },
    blurb: {
      en: "Red-oxide gatefold; the kolam draws itself before it opens",
      ta: "சிவப்புத் தரை மடிப்பு, தானாக வரையும் கோலம்",
    },
    swatch: ["#7a2418", "#f6efe2"],
  },

  mono: {
    name: { en: "Modern Mono", ta: "கருப்பு வெள்ளை" },
    blurb: {
      en: "Black poster, huge serif type, fine grid",
      ta: "கருப்புச் சுவரொட்டி, பெரிய எழுத்து, மெல்லிய கட்டம்",
    },
    swatch: ["#0b0b0c", "#ffffff"],
  },

  marigold: {
    name: { en: "Marigold Strings", ta: "செண்டுமல்லிச் சரங்கள்" },
    blurb: {
      en: "A curtain of marigold strands parts, petals drift down",
      ta: "செண்டுமல்லிச் சரத் திரை விலகி இதழ் மழை",
    },
    swatch: ["#f6a21a", "#7a1f0e"],
  },

  blush: {
    name: { en: "The Living Editorial 3D", ta: "தி லிவிங் எடிட்டோரியல் 3D" },
    blurb: {
      en: "Ivory linen folio, unlooping ruby ribbon, tactile photographic prints",
      ta: "தந்த நிற லினன் பெட்டகம், மாணிக்க நாடா, கலைப்படைப்பு நிழற்படங்கள்",
    },
    swatch: ["#FCF8F7", "#AA1027"],
  },

  turmeric: {
    name: { en: "Turmeric & Kumkum", ta: "மஞ்சள் குங்குமம்" },
    blurb: {
      en: "Turmeric gold, kumkum-red bands and rosette",
      ta: "மஞ்சள், குங்குமச் சிவப்புப் பட்டைகள், மலர்",
    },
    swatch: ["#f4b512", "#b0141e"],
  },

  lamp: {
    name: { en: "Temple Doors", ta: "கோயில் கதவுகள்" },
    blurb: {
      en: "Brass-studded temple doors open to a row of glowing deepams",
      ta: "பித்தளைக் கதவுகள் திறந்து தீப வரிசை",
    },
    swatch: ["#2a1406", "#f0b545"],
  },

  pattu: {
    name: { en: "Pattu Border", ta: "பட்டுக் கரை" },
    blurb: {
      en: "Ivory with a magenta-and-zari silk border",
      ta: "தந்த நிறத்தில் மெஜந்தா ஜரிகைப் பட்டுக் கரை",
    },
    swatch: ["#fbf6ee", "#a3195b"],
  },

  moonlit: {
    name: { en: "Moonlit Jasmine", ta: "நிலவு மல்லிகை" },
    blurb: {
      en: "Midnight envelope, jasmine wax seal, a sky of slow stars",
      ta: "நள்ளிரவு உறை, மல்லிகை முத்திரை, நட்சத்திர வானம்",
    },
    swatch: ["#0f1733", "#e7e2cf"],
  },

  rose: {
    name: { en: "The Impossible Frame 3D", ta: "தி இம்பாசிபிள் ஃபிரேம் 3D" },
    blurb: {
      en: "Continuous ruby ribbon unwinding into a photographic aperture & aligned frames",
      ta: "மாணிக்க நாடா சிற்பம், ஒளிப்படக் குவியம், முப்பரிமாணச் சட்டம்",
    },
    swatch: ["#FCF8F7", "#AA1027"],
  },

  paisley: {
    name: { en: "Paisley Gold", ta: "மாங்காய்க் கோலம்" },
    blurb: {
      en: "Cream with gold paisley and a double frame",
      ta: "கிரீமில் தங்க மாங்காய் வடிவம், இரட்டைச் சட்டம்",
    },
    swatch: ["#f8f0e0", "#a8791c"],
  },

  bloom: {
    name: { en: "Watercolour Bloom", ta: "நீர்வண்ணப் பூக்கள்" },
    blurb: {
      en: "Hand-painted blue blooms and peach roses on old newsprint; a page each for the bride and the groom, butterflies in 3D",
      ta: "பழைய செய்தித்தாளில் கையால் வரைந்த நீலப் பூக்கள், பீச் ரோஜாக்கள்; மணமகளுக்கும் மணமகனுக்கும் தனிப் பக்கம், முப்பரிமாண வண்ணத்துப்பூச்சிகள்",
    },
    swatch: ["#a9cfd8", "#7a1f2e"],
  },

  kovil: {
    name: { en: "Temple Sunset", ta: "கோயில் அந்தி" },
    blurb: {
      en: "A painted gopuram at sunset over a lotus tank; jewel ceremony cards in gold arches, falling jasmine",
      ta: "அந்தி வானில் வண்ணக் கோபுரம், தாமரைக் குளம்; தங்க வளைவுகளில் நிகழ்ச்சி அட்டைகள், உதிரும் மல்லிகை",
    },
    swatch: ["#f6bf86", "#7a0f2a"],
  },

  palace: {
    name: { en: "Lake Palace", ta: "ஏரி அரண்மனை" },
    blurb: {
      en: "A white palace on a lake at dawn under violet hills; rose and gold",
      ta: "விடியலில் ஏரியில் வெண் அரண்மனை, ஊதா மலைகள்; ரோஜா, தங்கம்",
    },
    swatch: ["#f4c2ad", "#6a2440"],
  },

  shore: {
    name: { en: "Shore Temple", ta: "கடற்கரைக் கோயில்" },
    blurb: {
      en: "Granite shore temples at sunrise, waves on the sand, a catamaran by the palms",
      ta: "சூரிய உதயத்தில் கடற்கரைக் கோயில், மணலில் அலைகள், தென்னை அருகே கட்டுமரம்",
    },
    swatch: ["#9cc0c8", "#1f4e63"],
  },

  deepam: {
    name: { en: "Temple Night", ta: "தீப இரவு" },
    blurb: {
      en: "The gopuram by moonlight, lit niches and lamps floating on the tank; gold on indigo",
      ta: "நிலவொளியில் கோபுரம், ஒளிரும் மாடங்கள், குளத்தில் மிதக்கும் தீபங்கள்; நீலத்தில் தங்கம்",
    },
    swatch: ["#1c2257", "#f2c66b"],
  },

  landmark: {
    name: { en: "Landmark", ta: "கோபுரம்" },
    blurb: {
      en: "A temple gopuram held still while your words scroll over it; the tank and the pillared hall follow",
      ta: "கோயில் கோபுரம் பின்னணியில் நிலைக்க, அழைப்பு மேலே நகரும்; பின் குளம், தூண் மண்டபம்",
    },
    swatch: ["#1a120c", "#f2c877"],
  },

  lantern: {
    name: { en: "Lantern Night", ta: "லாந்தர் இரவு" },
    blurb: {
      en: "Deep navy, swaying brass lanterns, stars",
      ta: "அடர் நீலம், அசையும் பித்தளை லாந்தர்கள், நட்சத்திரங்கள்",
    },
    swatch: ["#0d1736", "#e6b85c"],
  },

  kanjivaram: {
    name: { en: "Kanjivaram Silk", ta: "காஞ்சிப் பட்டு" },
    blurb: {
      en: "Silk pallu curtains with a zari border draw apart",
      ta: "சரிகைப் பட்டுத் திரை விலகும்",
    },
    swatch: ["#5a0d2c", "#e2b450"],
  },

  ruby: {
    name: { en: "Jharokha Arch", ta: "ஜரோகா வளைவு" },
    blurb: {
      en: "Arched ruby door wrapped in bougainvillea, light spills through",
      ta: "காகிதப்பூ சூழ்ந்த வளைவுக் கதவு",
    },
    swatch: ["#6e0f1f", "#e8b86a"],
  },

  banana: {
    name: { en: "Banana-leaf Feast", ta: "வாழை இலை விருந்து" },
    blurb: {
      en: "Plantain leaves, cream and gold",
      ta: "வாழை இலைகள், கிரீம், தங்கம்",
    },
    swatch: ["#1f5530", "#f2d27a"],
  },

  monsoon: {
    name: { en: "Monsoon Garden", ta: "மழைக்காலத் தோட்டம்" },
    blurb: {
      en: "Dusky blue, rain, lotus pond, lime",
      ta: "மங்கிய நீலம், மழை, தாமரைக் குளம்",
    },
    swatch: ["#1f3050", "#c9e27a"],
  },

  peacock: {
    name: { en: "Mayil Peacock", ta: "மயில் தோகை" },
    blurb: {
      en: "Peacock-feather gatefold in teal and antique gold",
      ta: "மயில் தோகை மடிப்பு, பச்சை, பழந்தங்கம்",
    },
    swatch: ["#06363a", "#d6b25e"],
  },

  athangudi: {
    name: { en: "Chettinad Doors", ta: "செட்டிநாட்டுக் கதவுகள்" },
    blurb: {
      en: "Carved teak doors swing open onto an Athangudi-tiled courtyard",
      ta: "தேக்குக் கதவுகள் திறந்து ஆத்தங்குடி முற்றம்",
    },
    swatch: ["#3b1f12", "#d9a24a"],
  },

  sunburst: {
    name: { en: "Sunburst", ta: "சூரியக் கதிர்" },
    blurb: {
      en: "Magenta and orange rays, confetti",
      ta: "மெஜந்தா, ஆரஞ்சுக் கதிர்கள், வண்ணத் துகள்கள்",
    },
    swatch: ["#ff2e63", "#ff7a2e"],
  },

  aurora: {
    name: { en: "Aurora Glass", ta: "அரோரா" },
    blurb: {
      en: "Violet, teal and pink mesh, glass card",
      ta: "ஊதா, நீலப்பச்சை, இளஞ்சிவப்பு ஒளி, கண்ணாடி அட்டை",
    },
    swatch: ["#3b1d7a", "#f0abfc"],
  },

  deco: {
    name: { en: "Midnight Deco", ta: "மிட்நைட் டெகோ" },
    blurb: {
      en: "Black and gold art-deco fans",
      ta: "கருப்பு, தங்க ஆர்ட் டெகோ விசிறிகள்",
    },
    swatch: ["#0b0b0d", "#d8b46a"],
  },

  lotus: {
    name: { en: "Lotus Gatefold", ta: "தாமரை மடிப்பு" },
    blurb: {
      en: "Paper lotuses, a gold medallion that splits and folds open",
      ta: "காகிதத் தாமரை, திறக்கும் தங்கப் பதக்கம்",
    },
    swatch: ["#fbeef0", "#c2476b"],
  },

  madras: {
    name: { en: "Madras Check", ta: "மதராஸ் கட்டம்" },
    blurb: { en: "Loud madras plaid, cream card", ta: "மதராஸ் கட்டம், கிரீம் அட்டை" },
    swatch: ["#c8102e", "#f6c445"],
  },

  terrazzo: {
    name: { en: "Terrazzo", ta: "டெராசோ" },
    blurb: {
      en: "Speckled stone chips, modern type",
      ta: "கற்சில்லுத் தரை, நவீன எழுத்து",
    },
    swatch: ["#f3eee6", "#e2603b"],
  },

  seigaiha: {
    name: { en: "Ocean Waves", ta: "கடல் அலை" },
    blurb: {
      en: "Royal blue with stacked wave scales",
      ta: "நீலத்தில் அடுக்கு அலைகள்",
    },
    swatch: ["#0b3d91", "#9ed8ff"],
  },

  rangoli: {
    name: { en: "Rangoli Envelope", ta: "ரங்கோலி உறை" },
    blurb: {
      en: "Bright envelope with a rangoli seal and a burst of colour",
      ta: "வண்ண உறை, ரங்கோலி முத்திரை, வண்ணச் சிதறல்",
    },
    swatch: ["#ffe9c7", "#d4306a"],
  },

  emerald: {
    name: { en: "Noor Arch", ta: "நூர் வளைவு" },
    blurb: {
      en: "Turquoise arch, white roses and hanging lanterns; Nikah-ready",
      ta: "நீல வளைவு, வெள்ளை ரோஜா, தொங்கும் விளக்குகள்",
    },
    swatch: ["#0f5257", "#f2ead3"],
  },

  confetti: {
    name: { en: "Confetti Pop", ta: "வண்ணத் துகள்" },
    blurb: {
      en: "Hot pink, flying confetti, white card",
      ta: "இளஞ்சிவப்பு, பறக்கும் துகள்கள், வெள்ளை அட்டை",
    },
    swatch: ["#ff3e8a", "#ffe14d"],
  },

  editorial: {
    name: { en: "Ivory Gates", ta: "தந்த நிற வாயில்" },
    blurb: {
      en: "Ivory gates open to a quiet page in thin serif, arched event cards",
      ta: "தந்த நிற வாயில் திறந்து, மெல்லிய எழுத்தில் அமைதியான பக்கம்",
    },
    swatch: ["#f6f1e6", "#7a5a2b"],
  },

  relief: {
    name: { en: "Sandal Relief", ta: "சந்தனப் புடைப்பு" },
    blurb: {
      en: "One-colour embossed paper, a kolam pressed in, a kumkum wax seal",
      ta: "ஒற்றை நிறப் புடைப்புத் தாள், பதிந்த கோலம், குங்கும முத்திரை",
    },
    swatch: ["#f0ddd2", "#8a3b2e"],
  },

  chapel: {
    name: { en: "Rose Window", ta: "ரோஜாச் சாளரம்" },
    blurb: {
      en: "A church porch: the stained-glass rose window lights up and the oak doors swing open",
      ta: "தேவாலய வாசல்: வண்ணக் கண்ணாடிச் சாளரம் ஒளிர, தேக்குக் கதவுகள் திறக்கும்",
    },
    swatch: ["#fbf8f2", "#2b5cc4"],
  },

  jaali: {
    name: { en: "Jaali Courtyard", ta: "ஜாலி முற்றம்" },
    blurb: {
      en: "A carved marble jaali under an onion arch slides open beneath hanging lanterns; Nikah-ready",
      ta: "வெங்காய வளைவின் கீழ் செதுக்கிய பளிங்கு ஜாலி, தொங்கும் விளக்குகளின் கீழ் விலகும்",
    },
    swatch: ["#121d3a", "#e3c47a"],
  },

  madurai: {
    name: { en: "Madurai: A Story Written in Light 3D", ta: "மதுரை: ஒளியில் எழுதப்பட்ட கதை 3D" },
    blurb: {
      en: "A cinematic journey from lamp-lit palm leaf through a stone gateway to your invitation",
      ta: "விளக்கொளியில் ஓலைச்சுவடியிலிருந்து கல் கோபுரம் வழியாக உங்கள் அழைப்பிதழ் வரை ஒரு திரைப்பயணம்",
    },
    swatch: ["#211E20", "#AA1027"],
  },

  covenant: {
    name: { en: "A Covenant in Light 3D", ta: "ஒளியில் ஓர் உடன்படிக்கை 3D" },
    blurb: {
      en: "A Christian wedding journey through a sunlit garden and ivory chapel, moving as you scroll",
      ta: "சூரிய ஒளித் தோட்டமும் வெண்ணிறச் சிற்றாலயமும் வழியே, நகர்த்தும்போது விரியும் கிறிஸ்தவத் திருமணப் பயணம்",
    },
    swatch: ["#FCF8F4", "#C9B58A"],
  },

  lens: {
    name: { en: "Love, Through the Lens 3D", ta: "லென்ஸ் வழியே காதல் 3D" },
    blurb: {
      en: "A photographer's film: through a lens, a shutter and a flash, past prints and a gallery, into a leather album",
      ta: "லென்ஸ், ஷட்டர், ஃபிளாஷ் வழியே, அச்சுப் படங்கள், காட்சியகம் கடந்து தோல் ஆல்பத்திற்குள் விரியும் புகைப்படக் கலைஞரின் திரைப்படம்",
    },
    swatch: ["#111112", "#D6C1A0"],
  },

  nikah: {
    name: { en: "Noor: A Nikah in Golden Light 3D", ta: "நூர்: பொன்னொளியில் ஒரு நிக்காஹ் 3D" },
    blurb: {
      en: "A Muslim wedding journey through a sandstone gateway, a garden of lanterns and a marble pavilion at golden hour",
      ta: "மணற்கல் வாயில், விளக்கொளித் தோட்டம், பொன்மாலை பளிங்கு மண்டபம் வழியே விரியும் இஸ்லாமியத் திருமணப் பயணம்",
    },
    swatch: ["#FBF8F2", "#0F5A4A"],
  },

  windowmaker: {
    name: { en: "The Windowmaker’s Letter 3D", ta: "கண்ணாடிக் கலைஞரின் கடிதம் 3D" },
    blurb: {
      en: "A Christian invitation at a stained-glass worktable, where three panels align into a cross",
      ta: "வண்ணக் கண்ணாடிப் பணிமேசையில், மூன்று கண்ணாடிகள் ஒன்றிணைந்து சிலுவையாகும் கிறிஸ்தவ அழைப்பிதழ்",
    },
    swatch: ["#F7F2E8", "#AA1027"],
  },

  aperture: {
    name: { en: "Aperture: The Perfect Frame 3D", ta: "ஆப்பர்ச்சர்: நிறைவான சட்டகம் 3D" },
    blurb: {
      en: "Scroll through a camera's iris into a darkroom, where a wedding print is developed",
      ta: "கேமரா இதழ் வழியாக இருட்டறைக்குள் நகர்ந்து, திருமணப் புகைப்படம் உருவாவதைக் காணுங்கள்",
    },
    swatch: ["#0a0a0b", "#9b111e"],
  },

  aura: {
    name: { en: "AURA · The Silk Unveiling 3D", ta: "ஆரா · மிதக்கும் பட்டு 3D" },
    blurb: {
      en: "Tap to lift the silk: an ivory veil peels off a gilt card on a marble plinth and floats away",
      ta: "தொட்டு விலக்குங்கள்: பளிங்கு மேடையில் பொன் அட்டையை மூடிய தந்த நிறப் பட்டு விலகி மிதந்து செல்லும்",
    },
    swatch: ["#FAF7F2", "#B59467"],
  },

  solenne: {
    name: { en: "SOLENNE · The Golden Arch 3D", ta: "சோலென் · பொன் வளைவு 3D" },
    blurb: {
      en: "Golden-hour sun through a sandstone arch walks across the floor until it lights your card",
      ta: "மணற்கல் வளைவு வழியே மாலைச் சூரிய ஒளி தரையில் நகர்ந்து உங்கள் அழைப்பிதழை ஒளிரச் செய்யும்",
    },
    swatch: ["#F8F3EC", "#B88E4F"],
  },

  petalia: {
    name: { en: "PETALIA · Garden in Motion 3D", ta: "பெட்டாலியா · மலர்த்தோட்டம் 3D" },
    blurb: {
      en: "A blush bud blooms ring by ring as you scroll, and a gilt medallion rises from its heart",
      ta: "நகர்த்தும்போது இளஞ்சிவப்பு மொட்டு அடுக்கடுக்காய் மலர, அதன் நடுவிலிருந்து பொன் பதக்கம் எழும்",
    },
    swatch: ["#FCF8F7", "#B87C82"],
  },

  celeste: {
    name: { en: "CELESTE · The Celestial Reveal 3D", ta: "செலெஸ்ட் · வானொளித் திறப்பு 3D" },
    blurb: {
      en: "Tap: the rings of a brass armillary sphere spin, lock into true and join the stars",
      ta: "தொடுங்கள்: பித்தளை வான்கோள வளையங்கள் சுழன்று சரியாகப் பொருந்த, நட்சத்திரங்கள் இணையும்",
    },
    swatch: ["#0B1221", "#D4B679"],
  },

  thamira: {
    name: { en: "THAMIRA · The Living Heritage 3D", ta: "தாமிரா · வாழும் பாரம்பரியம் 3D" },
    blurb: {
      en: "Copper plates on a bronze ring fan open by lamplight; your initials kindle on the top plate",
      ta: "விளக்கொளியில் செப்பேடுகள் விசிறியாய் விரிய, மேல் ஏட்டில் உங்கள் முதலெழுத்துகள் ஒளிரும்",
    },
    swatch: ["#F7F1E6", "#6A2029"],
  },

  malligai: {
    name: { en: "MALLIGAI · The Jasmine Wedding Film", ta: "மல்லிகை · திருமணத் திரைப்படம்" },
    blurb: {
      en: "A 20-second dawn film opening through macro white jasmine garlands onto warm champagne silk",
      ta: "காலை ஒளியில் மலரும் வெள்ளை மல்லிகைச் சரங்கள் வழியாகத் திறக்கும் 20 விநாடித் திருமணக் காட்சி",
    },
    swatch: ["#FCF9F3", "#B89352"],
  },

  mayil: {
    name: { en: "MAYIL · The Peacock Garden Film", ta: "மயில் · மயில் தோகைத் தோட்டத் திரைப்படம்" },
    blurb: {
      en: "A 22-second emerald garden film opening on a macro iridescent peacock feather before revealing your invite",
      ta: "மயில் தோகைக் காட்சியிலிருந்து பச்சைத் தோட்டத்தின் வழியாகத் திறக்கும் 22 விநாடித் திருமணப் படம்",
    },
    swatch: ["#091E17", "#C5A059"],
  },

  vilakku: {
    name: { en: "DEEPAM · The Golden Lamp Film", ta: "தீபம் · குத்துவிளக்குத் திரைப்படம்" },
    blurb: {
      en: "An 18-second sacred flame & antique brass Kuthu Vilakku film illuminating your ivory invitation",
      ta: "தீபச் சுடரும் பித்தளைக் குத்துவிளக்கும் ஒளிவீசி அழைப்பிதழைத் திறக்கும் 18 விநாடித் திரைப்படம்",
    },
    swatch: ["#160F0B", "#C59B4E"],
  },

  mangalyam: {
    name: { en: "MANGALYAM · The Three Knots 3D", ta: "மாங்கல்யம் · மூன்று முடிச்சு 3D" },
    blurb: {
      en: "A three-second film: a gold thali's turmeric thread ties three knots on Kanjivaram silk as akshathai falls",
      ta: "மூன்று விநாடிப் படம்: காஞ்சிப் பட்டில் பொன் தாலியின் மஞ்சள் கயிறு மூன்று முடிச்சிட, அட்சதை தூவும் காட்சி",
    },
    swatch: ["#1A0608", "#D9A64A"],
  },

  mothiram: {
    name: { en: "MOTHIRAM · The Ring Box 3D", ta: "மோதிரம் · மோதிரப் பெட்டி 3D" },
    blurb: {
      en: "Tap to open: a velvet ring box opens and two gold rings rise and link",
      ta: "தொட்டுத் திறங்கள்: வெல்வெட் பெட்டி திறந்து இரு பொன் மோதிரங்கள் எழுந்து இணையும்",
    },
    swatch: ["#120A11", "#C8A26A"],
  },

  thaambulam: {
    name: { en: "THAAMBULAM · The Seer Plate 3D", ta: "தாம்பூலம் · சீர்த் தட்டு 3D" },
    blurb: {
      en: "A brass plate set as you scroll: betel leaves, areca, bananas, coconut, kumkum, turmeric and flowers",
      ta: "நகர்த்தும்போது அலங்கரிக்கப்படும் பித்தளைத் தட்டு: வெற்றிலை, பாக்கு, வாழை, தேங்காய், குங்குமம், மஞ்சள், மலர்கள்",
    },
    swatch: ["#120C06", "#C9922E"],
  },

  madal: {
    name: { en: "MADAL · The Sealed Letter 3D", ta: "மடல் · முத்திரைக் கடிதம் 3D" },
    blurb: {
      en: "Tap the seal: a brass stamp presses red wax, the envelope opens and your card rises",
      ta: "முத்திரையைத் தொடுங்கள்: பித்தளை முத்திரை அரக்கில் பதிந்து, உறை திறந்து அழைப்பிதழ் எழும்",
    },
    swatch: ["#16100C", "#8C1C1C"],
  },

  valayal: {
    name: { en: "VALAYAL · Glass Bangles 3D", ta: "வளையல் · கண்ணாடி வளையல் 3D" },
    blurb: {
      en: "Tap: ruby, emerald and gold glass bangles drop and stack; a gold kada with your names lands last",
      ta: "தொடுங்கள்: சிவப்பு, பச்சை, பொன் வளையல்கள் விழுந்து அடுக்க, உங்கள் பெயர் பொறித்த பொற்காப்பு இறுதியில் அமரும்",
    },
    swatch: ["#24121B", "#C3122F"],
  },

  thoranam: {
    name: { en: "THORANAM · The Open Door 3D", ta: "தோரணம் · திறந்த வாசல் 3D" },
    blurb: {
      en: "A mango-leaf toran flips into place over a carved door, then the doors open on warm light",
      ta: "செதுக்கிய வாசலில் மாவிலைத் தோரணம் விரிந்து அமர, கதவுகள் திறந்து வெதுவெதுப்பான ஒளி வரவேற்கும்",
    },
    swatch: ["#F2E6CF", "#3F7A2E"],
  },

  padam: {
    name: { en: "PADAM · The Instant Print 3D", ta: "படம் · உடனடிப் புகைப்படம் 3D" },
    blurb: {
      en: "Tap: an instant camera flashes, the print drops onto the table and develops into your monogram",
      ta: "தொடுங்கள்: கேமரா மின்ன, புகைப்படம் மேசையில் விழுந்து உங்கள் முதலெழுத்துகளாக உருவாகும்",
    },
    swatch: ["#E3EEE6", "#2E7D68"],
  },

  pallanguzhi: {
    name: { en: "PALLANGUZHI · The Seed Board 3D", ta: "பல்லாங்குழி · விதைப் பலகை 3D" },
    blurb: {
      en: "Tap: seeds are sown pit by pit round a rosewood board; the last pit glows and your initials light",
      ta: "தொடுங்கள்: பலகையின் குழிகளில் விதைகள் ஒவ்வொன்றாய் விழ, கடைசிக் குழி ஒளிர, முதலெழுத்துகள் மின்னும்",
    },
    swatch: ["#ECE0CC", "#7A3418"],
  },

  panneer: {
    name: { en: "PANNEER · The Rosewater Welcome 3D", ta: "பன்னீர் · பன்னீர் வரவேற்பு 3D" },
    blurb: {
      en: "A silver sprinkler tips as you scroll; rosewater drops turn to petals and fall around your card",
      ta: "நகர்த்தும்போது வெள்ளிச் சொம்பு சாய, பன்னீர்த் துளிகள் இதழ்களாக மாறி அழைப்பிதழைச் சுற்றி விழும்",
    },
    swatch: ["#F5E3E0", "#B2405A"],
  },

  nilavu: {
    name: { en: "NILAVU · The Moonlit Jasmine Film", ta: "நிலவு · நிலா மல்லிகைத் திரைப்படம்" },
    blurb: {
      en: "A 12-second midnight jasmine garden film emerging from a glowing full moon",
      ta: "முழு நிலவொளியிலிருந்து பூக்கும் மல்லிகைத் தோட்ட வழியே திறக்கும் 12 விநாடிப் படம்",
    },
    swatch: ["#070E1B", "#DCE5F2"],
  },

  // ── Birthdays ──
  thottil: {
    name: { en: "Little Thottil", ta: "சின்னத் தொட்டில்" },
    blurb: {
      en: "For a first birthday: a saree cradle swings by the nursery window, a cot mobile turns over a stitched-felt number",
      ta: "முதல் பிறந்தநாளுக்கு: ஜன்னலோரம் சேலைத் தொட்டில் ஆட, தையல் எண்ணின் மேல் தொட்டில் பொம்மைகள் சுழலும்",
    },
    swatch: ["#fff6ef", "#b8466a"],
  },

  balloons: {
    name: { en: "Balloon Pop", ta: "பலூன் கொண்டாட்டம்" },
    blurb: {
      en: "A kids’ party: guests pop a wall of balloons, then blow out the candles on the cake",
      ta: "குழந்தைகளின் விழா: பலூன் சுவரை உடைத்து, கேக்கின் மெழுகுவர்த்திகளை ஊதி அணைக்கலாம்",
    },
    swatch: ["#fff6d2", "#d6361f"],
  },

  neon: {
    name: { en: "Neon Night", ta: "நியான் இரவு" },
    blurb: {
      en: "For a teen or grown-up party: tear the ticket stub, the age flickers on in neon under a turning disco ball",
      ta: "பதின்வயது, பெரியோர் விழாவுக்கு: டிக்கெட்டைக் கிழித்ததும் சுழலும் டிஸ்கோ பந்தின் கீழ் வயது நியானில் ஒளிரும்",
    },
    swatch: ["#14082a", "#ff4fd8"],
  },

  manivizha: {
    name: { en: "Manivizha", ta: "மணிவிழா" },
    blurb: {
      en: "For 60th, 70th and 80th birthdays: a silk-wrapped invitation, brass lamps lit either side and the family’s blessings",
      ta: "60, 70, 80-வது பிறந்தநாளுக்கு: பட்டில் சுற்றிய அழைப்பிதழ், இருபுறமும் குத்துவிளக்கு, குடும்பத்தின் ஆசி",
    },
    swatch: ["#fbefd9", "#8c1c13"],
  },
}

/** Catalogue id of the ₹1,500 premium e-invite add-on (roadmap 1.3). */

export const PREMIUM_INVITE_ITEM = "einvite_premium"

/** Premium themes unlock once the premium e-invite is in the order or showroom cart. Free themes are always open. */

export const premiumUnlocked = (
  items: Partial<Record<string, number>> | undefined,
) => (items?.[PREMIUM_INVITE_ITEM] ?? 0) > 0

export const themeOpen = (theme: InviteTheme, premium: boolean) =>
  premium || !isPremium(theme)

/** The wedding day as the invite prints it, in India time. */

export function inviteDay(date: string, lang: "en" | "ta") {
  const d = new Date(`${date}T00:00:00+05:30`)

  if (Number.isNaN(d.getTime())) return date

  return d.toLocaleDateString(lang === "ta" ? "ta-IN" : "en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  })
}

/** The short message that goes with a forwarded link, in the sender's language. */

export function shareText(i: Invite, lang: "en" | "ta") {
  if (isBirthdayTheme(i.theme)) {
    const at = i.time ? (lang === "ta" ? `, ${i.time} மணிக்கு` : `, ${i.time}`) : ""
    return lang === "ta"
      ? `${i.ta[0]} ${birthdayLabel(i.age, "ta")} விழா! ${inviteDay(i.date, "ta")}${at}, ${i.venue}. உங்களுக்கான அழைப்பிதழ்:`
      : `${i.en[0]}${i.age ? ` turns ${i.age}` : "’s birthday"}! ${inviteDay(i.date, "en")}${at}, at ${i.venue}. Your invitation:`
  }
  const time = i.time
    ? lang === "ta"
      ? `, முகூர்த்தம் ${i.time}`
      : `, muhurtham ${i.time}`
    : ""

  return lang === "ta"
    ? `${i.ta[0]} – ${i.ta[1]} திருமணம்! ${inviteDay(i.date, "ta")}${time}, ${i.venue}. உங்களுக்கான அழைப்பிதழ்:`
    : `${i.en[0]} & ${i.en[1]} are getting married! ${inviteDay(i.date, "en")}${time}, at ${i.venue}. Your invitation:`
}

/** WhatsApp's own share picker (no number), with the message and the link. */

export const whatsappShareUrl = (i: Invite, lang: "en" | "ta", url: string) =>
  `https://wa.me/?text=${encodeURIComponent(`${shareText(i, lang)}\n${url}`)}`

/** "9.9195, 78.1193" (as Google Maps copies it) or a maps link with `@lat,lng` / `q=lat,lng`. */

export function parseLatLng(s: string): { lat: number; lng: number } | null {
  const m = s.match(/(-?\d{1,2}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)/)

  if (!m) return null

  const lat = Number(m[1])

  const lng = Number(m[2])

  return Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : null
}

/** Best guess at [bride, groom] from an order name such as "Priya & Karthik". */

export function splitCouple(name: string): [string, string] {
  const parts = name
    .split(/\s*(?:&|\band\b|\/|,|\+)\s*/i)
    .map((p) => p.trim())
    .filter(Boolean)

  return parts.length >= 2 ? [parts[0], parts[1]] : [parts[0] ?? "", ""]
}

/**
 * What the builder form holds: plain strings, so every field can sit half-typed. The design decides
 * the occasion: a birthday design asks for one honoree, an age and the hosts.
 */
export interface InviteDraft {
  /** The bride, or on a birthday the honoree. */

  brideEn: string

  groomEn: string

  brideTa: string

  groomTa: string

  parentsEn: string

  parentsTa: string

  date: string

  time: string

  venue: string

  address: string

  /** "lat, lng" as pasted from Google Maps. */

  pin: string

  phone: string

  theme: InviteTheme

  /** A hosted caricature image. The uploaded one stays on the device and never enters the link. */

  caricatureUrl: string

  events: InviteEvent[]

  tradition: Tradition

  layout: InviteLayout

  story: string

  /** "" keeps the design's own colours. */

  colourway: Colourway | ""

  /** Birthdays: the age being celebrated, as typed ("" = not shown). */

  age?: string

  /** Flowers on the design; false turns them off. Missing (old drafts) means on. */

  flowers?: boolean
}

export const BLANK_DRAFT: InviteDraft = {
  age: "",
  brideEn: "",
  groomEn: "",
  brideTa: "",
  groomTa: "",
  parentsEn: "",
  parentsTa: "",

  date: "",
  time: "",
  venue: "",
  address: "",
  pin: "",
  phone: "",
  theme: "shore",
  caricatureUrl: "",
  events: [],
  tradition: "hindu",
  layout: "story",
  story: "",
  colourway: "",
  flowers: true,
}

/** Fields still needed before the link can be made. */

export function draftMissing(d: InviteDraft): ("names" | "date" | "venue")[] {
  const out: ("names" | "date" | "venue")[] = []

  const birthday = isBirthdayTheme(d.theme)

  if (!d.brideEn.trim() || (!birthday && !d.groomEn.trim())) out.push("names")

  if (!/^\d{4}-\d{2}-\d{2}$/.test(d.date)) out.push("date")

  if (!d.venue.trim()) out.push("venue")

  return out
}

/** Builder form to invite. Blank Tamil names fall back to the English ones so the Tamil view never shows a gap. */

export function draftToInvite(d: InviteDraft): Invite {
  const pin = parseLatLng(d.pin)

  // A birthday has one honoree; the second name stays empty so nothing pairs it with anyone.
  const birthday = isBirthdayTheme(d.theme)

  const en: [string, string] = [d.brideEn.trim(), birthday ? "" : d.groomEn.trim()]

  const i: Invite = {
    en,
    ta: [d.brideTa.trim() || en[0], birthday ? "" : d.groomTa.trim() || en[1]],
    date: d.date,
    time: d.time,
    venue: d.venue.trim(),
    theme: d.theme,
  }

  const pe = d.parentsEn.trim()

  const pt = d.parentsTa.trim()

  if (pe || pt) i.parents = { en: pe || pt, ta: pt || pe }

  if (d.address.trim()) i.address = d.address.trim()

  if (pin) {
    i.lat = pin.lat
    i.lng = pin.lng
  }

  if (d.phone.trim()) i.phone = d.phone.trim()

  const events = (d.events ?? [])
    .map((e) => ({ name: e.name.trim(), date: e.date, time: e.time, venue: e.venue?.trim() || undefined }))
    .filter((e) => e.name && /^\d{4}-\d{2}-\d{2}$/.test(e.date))

  if (events.length) i.events = events.slice(0, 6)

  if (d.tradition && d.tradition !== "none") i.tradition = d.tradition

  if (d.layout === "card" || d.layout === "cinematic") i.layout = d.layout

  if (d.story?.trim()) i.story = d.story.trim().slice(0, 280)

  if (toColourway(d.colourway)) i.colourway = toColourway(d.colourway)

  const age = Number.parseInt(d.age ?? "", 10)

  if (birthday && age > 0 && age < 130) i.age = age

  if (d.flowers === false) i.flowers = false

  // Only hosted images travel in the link; data URLs would blow the fragment up.

  if (isPremium(d.theme) && /^https:\/\//.test(d.caricatureUrl.trim()))
    i.caricature = d.caricatureUrl.trim()

  return i
}

/** Invite to builder form: the reverse of `draftToInvite`, for editing a link that already exists. */

export function inviteToDraft(i: Invite): InviteDraft {
  // Tamil names copied from the English ones stay blank, so the builder keeps filling them in.
  const ta = (k: 0 | 1) => (i.ta[k] && i.ta[k] !== i.en[k] ? i.ta[k] : "")

  return {
    ...BLANK_DRAFT,
    brideEn: i.en[0] ?? "",
    groomEn: i.en[1] ?? "",
    brideTa: ta(0),
    groomTa: ta(1),
    parentsEn: i.parents?.en ?? "",
    parentsTa: i.parents && i.parents.ta !== i.parents.en ? i.parents.ta : "",
    date: i.date,
    time: i.time,
    venue: i.venue,
    address: i.address ?? "",
    pin: i.lat !== undefined && i.lng !== undefined ? `${i.lat}, ${i.lng}` : "",
    phone: i.phone ?? "",
    theme: i.theme,
    caricatureUrl: i.caricature ?? "",
    events: i.events ?? [],
    // A link with no tradition shows no invocation; keep it that way.
    tradition: i.tradition ?? "none",
    layout: i.layout ?? "story",
    story: i.story ?? "",
    colourway: i.colourway ?? "",
    age: i.age ? String(i.age) : "",
    flowers: i.flowers !== false,
  }
}

/** The /invitations builder, opened on a copy of this invite with every detail filled in. */

export const editInvitePath = (i: Invite) => `/invitations?from=${encodeInvite(i)}#make`

/** The wedding day split for the date lockup (weekday · month | day | year), in India time. */

export function dateParts(date: string, lang: "en" | "ta") {
  const d = new Date(`${date}T00:00:00+05:30`)

  if (Number.isNaN(d.getTime()))
    return { weekday: "", day: date, month: "", year: "" }

  const f = (o: Intl.DateTimeFormatOptions) =>
    d.toLocaleDateString(lang === "ta" ? "ta-IN" : "en-IN", {
      ...o,
      timeZone: "Asia/Kolkata",
    })

  return {
    weekday: f({ weekday: "long" }),
    day: f({ day: "numeric" }),
    month: f({ month: "long" }),
    year: f({ year: "numeric" }),
  }
}

/** "06:30" → "6:30 am" (or the Tamil equivalent); anything else is returned as typed. */

export function timeLabel(time: string, lang: "en" | "ta") {
  const m = time.match(/^(\d{1,2}):(\d{2})$/)

  if (!m) return time

  return new Date(
    Date.UTC(2000, 0, 1, Number(m[1]), Number(m[2])),
  ).toLocaleTimeString(lang === "ta" ? "ta-IN" : "en-IN", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: "UTC",
  })
}
