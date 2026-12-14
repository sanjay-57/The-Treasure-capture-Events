import type { ReactNode } from "react"
import type { Bi, Lang } from "../../../lib/i18n"
import type { Invite, InviteTheme } from "../../../lib/invite"

export const CINEMATIC_THEMES = [
  "athangudi",
  "kanjivaram",
  "lotus",
  "ruby",
  "moonlit",
  "kolam",
  "marigold",
  "peacock",
  "emerald",
  "rangoli",
  "lamp",
  "blush",
  "rose",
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
] as const
export type CinematicTheme = typeof CINEMATIC_THEMES[number]

export const isCinematicTheme = (theme: InviteTheme): theme is CinematicTheme =>
  (CINEMATIC_THEMES as readonly string[]).includes(theme)

/** What the 3D scene is called and shows, for the builder's "How it opens" choice. */
export const CINEMATIC_META: Record<CinematicTheme, { name: Bi; blurb: Bi }> = {
  athangudi: {
    name: { en: "Chettinad Courtyard", ta: "செட்டிநாட்டு முற்றம்" },
    blurb: { en: "Carved timber doors, Athangudi floor, brass lamps & floral garland", ta: "மரக் கதவுகள், ஆத்தங்குடி தரை, பித்தளை விளக்குகள், மலர் மாலை" },
  },
  kanjivaram: {
    name: { en: "Kanjivaram Ceremony", ta: "காஞ்சிப் பட்டு" },
    blurb: { en: "Sculptural silk folds, golden zari borders & brass medallion", ta: "அரக்குப் பட்டு மடிப்புகள், ஜரிகைப் பட்டைகள், பித்தளை முத்திரை" },
  },
  lotus: {
    name: { en: "Lotus Mandapam", ta: "தாமரை மண்டபம்" },
    blurb: { en: "A sculpted lotus blooms in an ivory & gold temple pavilion", ta: "கோயில் மண்டபத்தில் விரியும் சிற்பத் தாமரை மலர்" },
  },
  ruby: {
    name: { en: "Royal Jharokha", ta: "ராஜ ஜரோகா" },
    blurb: { en: "Sandstone palace arch, carved jaali screens & royal seal", ta: "அரண்மனை ஜன்னல், ஜாலி திரைகள், அரச முத்திரை" },
  },
  moonlit: {
    name: { en: "Moonlit Jasmine", ta: "நிலா மல்லிகை" },
    blurb: { en: "Evening garden, swaying jasmine garlands & moonlit panel", ta: "மாலைத் தோட்டம், ஊஞ்சல், தொங்கும் மல்லிகைச் சரம்" },
  },
  kolam: {
    name: { en: "Kolam Keepsake", ta: "கோலப் பெட்டகம்" },
    blurb: { en: "Heirloom rosewood keepsake box with a self-tracing kolam", ta: "மரப் பெட்டகம், தானாக வரையும் கோலம், பித்தளைப் பூட்டு" },
  },
  marigold: {
    name: { en: "Grand Marigold Mandap", ta: "செண்டுமல்லி மண்டபம்" },
    blurb: { en: "Cascading marigold canopy, brass temple bells & a rose-petal shower", ta: "செண்டுமல்லி மாலைத் தோரணம், கோவில் மணி, ரோஜா இதழ் மழை" },
  },
  peacock: {
    name: { en: "Mayil Mandapam", ta: "மயில் மண்டபம்" },
    blurb: { en: "Royal peacock darbar, iridescent feather fan & emerald brooch", ta: "ராஜ மயில் தோகை விசிறி, மரகதப் பதக்கம், பொன் ஜரிகை" },
  },
  emerald: {
    name: { en: "Sheesh Mahal", ta: "கண்ணாடி அரண்மனை" },
    blurb: { en: "Mirror-mosaic arches, crystal chandeliers & emerald velvet", ta: "கண்ணாடி மாளிகை வளைவுகள், சரவிளக்குகள், மரகத வெல்வெட்" },
  },
  rangoli: {
    name: { en: "Utsav Rangoli Mandala", ta: "உற்சவ ரங்கோலி" },
    blurb: { en: "A spinning floral rangoli & a glowing brass diya altar", ta: "சுழலும் மலர் ரங்கோலி, ஒளிரும் பித்தளை அகல் விளக்குகள்" },
  },
  lamp: {
    name: { en: "The Temple Atelier", ta: "கோவில் சிற்பக்கூடம்" },
    blurb: { en: "A miniature temple pavilion whose roof lifts to reveal a keepsake folio", ta: "கோவில் சிற்ப மாதிரி மண்டபம்; கூரை உயர்ந்து சுவடி வெளிப்படும்" },
  },
  blush: {
    name: { en: "The Living Editorial", ta: "தி லிவிங் எடிட்டோரியல்" },
    blurb: { en: "Ivory linen folio, unlooping ruby ribbon & tactile photographic prints", ta: "தந்த நிற லினன் பெட்டகம், மாணிக்க நாடா, கலைப்படைப்பு நிழற்படங்கள்" },
  },
  rose: {
    name: { en: "The Impossible Frame", ta: "தி இம்பாசிபிள் ஃபிரேம்" },
    blurb: { en: "Continuous ruby ribbon unwinding into a photographic aperture & aligned frames", ta: "மாணிக்க நாடா சிற்பம், ஒளிப்படக் குவியம், முப்பரிமாணச் சட்டம்" },
  },
  madurai: {
    name: { en: "Madurai: A Story Written in Light", ta: "மதுரை: ஒளியில் எழுதப்பட்ட கதை" },
    blurb: { en: "Lamp-lit palm leaf through stone gateway to your invitation", ta: "விளக்கொளியில் ஓலைச்சுவடியிலிருந்து கல் கோபுரம் வழியாக அழைப்பிதழ்" },
  },
  covenant: {
    name: { en: "A Covenant in Light", ta: "ஒளியில் ஓர் உடன்படிக்கை" },
    blurb: { en: "Sunlit garden and ivory chapel, moving as you scroll", ta: "சூரிய ஒளித் தோட்டமும் வெண்ணிறச் சிற்றாலயமும் வழியே நகரும் பயணம்" },
  },
  nikah: {
    name: { en: "Noor: A Nikah in Golden Light", ta: "நூர்: பொன்னொளியில் ஒரு நிக்காஹ்" },
    blurb: { en: "Sandstone gateway, lantern-lit pool and a marble pavilion at golden hour", ta: "மணற்கல் வாயில், விளக்கொளிக் குளம், பொன்மாலை பளிங்கு மண்டபம்" },
  },
  lens: {
    name: { en: "Love, Through the Lens", ta: "லென்ஸ் வழியே காதல்" },
    blurb: { en: "A lens, a flash, a gallery of prints and a leather album", ta: "லென்ஸ், ஃபிளாஷ், அச்சுப் படக் காட்சியகம், தோல் ஆல்பம்" },
  },
  windowmaker: {
    name: { en: "The Windowmaker’s Letter", ta: "கண்ணாடிக் கலைஞரின் கடிதம்" },
    blurb: { en: "Stained-glass panels aligning into a luminous cross", ta: "வண்ணக் கண்ணாடிப் பணிமேசையில் ஒன்றிணைந்து ஒளிரும் சிலுவை" },
  },
  aperture: {
    name: { en: "Aperture: The Perfect Frame", ta: "ஆப்பர்ச்சர்: நிறைவான சட்டகம்" },
    blurb: { en: "Camera iris into darkroom where wedding print is developed", ta: "கேமரா இதழ் வழியாக இருட்டறைக்குள் உருவாகும் புகைப்படம்" },
  },
  aura: {
    name: { en: "AURA · The Silk Unveiling", ta: "ஆரா · மிதக்கும் பட்டு" },
    blurb: { en: "Ivory silk lifts off a gilt card and floats away", ta: "தந்த நிறப் பட்டு விலகி பொன் அட்டை வெளிப்படும்" },
  },
  solenne: {
    name: { en: "SOLENNE · The Golden Arch", ta: "சோலென் · பொன் வளைவு" },
    blurb: { en: "Golden-hour light through an arch walks to your card", ta: "வளைவு வழியே மாலை ஒளி அழைப்பிதழை அடையும்" },
  },
  petalia: {
    name: { en: "PETALIA · Garden in Motion", ta: "பெட்டாலியா · மலர்த்தோட்டம்" },
    blurb: { en: "A blush bud blooms; a gilt medallion rises", ta: "இளஞ்சிவப்பு மொட்டு மலர, பொன் பதக்கம் எழும்" },
  },
  celeste: {
    name: { en: "CELESTE · The Celestial Reveal", ta: "செலெஸ்ட் · வானொளித் திறப்பு" },
    blurb: { en: "Brass armillary rings lock into true; the stars join", ta: "பித்தளை வான்கோள வளையங்கள் பொருந்த, நட்சத்திரங்கள் இணையும்" },
  },
  thamira: {
    name: { en: "THAMIRA · The Living Heritage", ta: "தாமிரா · வாழும் பாரம்பரியம்" },
    blurb: { en: "Copper plates fan open; your initials kindle", ta: "செப்பேடுகள் விரிய, முதலெழுத்துகள் ஒளிரும்" },
  },
  malligai: {
    name: { en: "MALLIGAI · The Jasmine Film", ta: "மல்லிகை · திருமணத் திரைப்படம்" },
    blurb: { en: "20-second macro jasmine wedding film opening onto warm champagne silk", ta: "20 விநாடி மல்லிகை மலர் வரவேற்புடன் தொடங்கும் திருமணக் காட்சி" },
  },
  mayil: {
    name: { en: "MAYIL · The Peacock Garden", ta: "மயில் · மயில்தோகைத் தோட்டம்" },
    blurb: { en: "22-second macro peacock feather & emerald garden wedding film", ta: "22 விநாடி மயில்தோகை மற்றும் பசுமைத் தோட்டத் திருமணப் படம்" },
  },
  vilakku: {
    name: { en: "DEEPAM · The Golden Lamp Ceremony", ta: "தீபம் · குத்துவிளக்குத் திருவிழா" },
    blurb: { en: "18-second sacred brass Kuthu Vilakku & flickering flame wedding film", ta: "18 விநாடி பித்தளைக் குத்துவிளக்கும் தீப ஒளியும் ததும்பும் திருமணப் படம்" },
  },
  mangalyam: {
    name: { en: "MANGALYAM · The Three Knots", ta: "மாங்கல்யம் · மூன்று முடிச்சு" },
    blurb: { en: "3-second film: a gold thali's thread ties three knots on silk", ta: "3 விநாடி: பட்டில் பொன் தாலிக் கயிறு மூன்று முடிச்சிடும் காட்சி" },
  },
  mothiram: {
    name: { en: "MOTHIRAM · The Ring Box", ta: "மோதிரம் · மோதிரப் பெட்டி" },
    blurb: { en: "Tap to open a velvet ring box; two rings rise and link", ta: "வெல்வெட் பெட்டி திறந்து இரு மோதிரங்கள் இணையும்" },
  },
  thaambulam: {
    name: { en: "THAAMBULAM · The Seer Plate", ta: "தாம்பூலம் · சீர்த் தட்டு" },
    blurb: { en: "A brass seer plate set with betel, fruit, kumkum and flowers", ta: "வெற்றிலை, பழம், குங்குமம், மலர்களுடன் பித்தளைச் சீர்த் தட்டு" },
  },
  madal: {
    name: { en: "MADAL · The Sealed Letter", ta: "மடல் · முத்திரைக் கடிதம்" },
    blurb: { en: "A brass seal presses wax; the envelope opens and the card rises", ta: "அரக்கு முத்திரை பதிந்து, உறை திறந்து அழைப்பிதழ் எழும்" },
  },
  valayal: {
    name: { en: "VALAYAL · Glass Bangles", ta: "வளையல் · கண்ணாடி வளையல்" },
    blurb: { en: "Glass bangles stack; a gold kada with your names lands last", ta: "வளையல்கள் அடுக்க, பெயர் பொறித்த பொற்காப்பு அமரும்" },
  },
  thoranam: {
    name: { en: "THORANAM · The Open Door", ta: "தோரணம் · திறந்த வாசல்" },
    blurb: { en: "A mango-leaf toran flips into place and the doors open", ta: "மாவிலைத் தோரணம் அமர, கதவுகள் திறக்கும்" },
  },
  padam: {
    name: { en: "PADAM · The Instant Print", ta: "படம் · உடனடிப் புகைப்படம்" },
    blurb: { en: "A flash, a print, and your monogram develops", ta: "மின்னல், ஒரு புகைப்படம், உருவாகும் முதலெழுத்துகள்" },
  },
  pallanguzhi: {
    name: { en: "PALLANGUZHI · The Seed Board", ta: "பல்லாங்குழி · விதைப் பலகை" },
    blurb: { en: "Seeds sown round the board; your initials light", ta: "விதைகள் விழ, முதலெழுத்துகள் ஒளிரும்" },
  },
  panneer: {
    name: { en: "PANNEER · The Rosewater Welcome", ta: "பன்னீர் · பன்னீர் வரவேற்பு" },
    blurb: { en: "Rosewater turns to petals around your card", ta: "பன்னீர்த் துளிகள் இதழ்களாக மாறி விழும்" },
  },
  nilavu: {
    name: { en: "NILAVU · The Moonlit Jasmine", ta: "நிலவு · நிலா மல்லிகைத் தோட்டம்" },
    blurb: { en: "12-second moonlit jasmine garden & full moon emergence wedding film", ta: "12 விநாடி முழு நிலவொளி மல்லிகைத் தோட்டத் திருமணப் படம்" },
  },
}

export type SceneState = "closed" | "opening" | "opened"

export interface CinematicSceneProps {
  invite: Invite
  lang: Lang
  sample?: boolean
  size?: { w: number; h: number }
  still?: boolean
  art?: string
  share?: ReactNode
  onReady?: () => void
}
