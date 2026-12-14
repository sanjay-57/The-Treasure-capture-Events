import type { Bi } from '../../lib/i18n'
import type { SketchKey } from './sketches'

/*
 * The doodle trail's route through each page, and what Minnal (மின்னல், "flash"),
 * the studio's little doodle camera, says along it.
 *
 * `stops` are taken in page order: each top-level <section> with room above its
 * content takes the next stop; an element marked `data-doodle="<sketch>"` takes the
 * stop with that sketch. Once the stops run out, sections take the sketches in `fill`
 * in turn (silently), if the route has any. Keep each line short: it shows for a few
 * seconds beside the character, over the page.
 *
 * Every page inside the site layout has a route: see routeFor() at the end.
 */

/** A two-answer question Minnal asks at a stop (Services): right answers earn a star on the trail. */
/**
 * A two-answer question at a stop. A trivia question has a right `answer`; a preference
 * question (`pref`) has none: `right` is the reply to the first option, `wrong` to the second.
 */
export interface Quiz { q: Bi; options: [Bi, Bi]; answer: 0 | 1; right: Bi; wrong: Bi; pref?: boolean }
export interface Stop { sketch: SketchKey; say: Bi; quiz?: Quiz }
export interface Route { intro: Bi; stops: Stop[]; fill?: SketchKey[] }

const FILL: SketchKey[] = ['sparkle', 'jasmine', 'frame', 'lamp', 'heart', 'kolam']

export const ROUTES: Record<string, Route> = {
  '/': {
    intro: { en: "Vanakkam! I'm Minnal, the studio's little camera. Scroll and I'll show you around.", ta: 'வணக்கம்! நான் மின்னல், ஸ்டுடியோவின் குட்டி கேமரா. கீழே நகர்த்துங்கள், சுற்றிக் காட்டுகிறேன்.' },
    stops: [
      { sketch: 'calendar', say: { en: 'These muhurtham dates fill first. Tap one to hold it.', ta: 'இந்த முகூர்த்த நாட்கள் முதலில் நிரம்பும். ஒன்றைத் தொட்டு முன்பதிவு செய்யுங்கள்.' } },
      { sketch: 'jasmine', say: { en: 'Who we are, in a few lines. Tap Listen to hear it.', ta: 'நாங்கள் யார் என்று சில வரிகளில். கேட்க, ஒலி பொத்தானைத் தொடுங்கள்.' } },
      { sketch: 'pin', say: { en: 'Pick your district to see our work there.', ta: 'உங்கள் மாவட்டத்தைத் தேர்ந்தெடுங்கள், அங்கே எங்கள் படங்களைப் பாருங்கள்.' } },
      { sketch: 'lamp', say: { en: 'Every ceremony we cover, from naming day to wedding.', ta: 'பெயர் சூட்டுவிழா முதல் திருமணம் வரை, நாங்கள் படம் பிடிக்கும் விழாக்கள்.' } },
      { sketch: 'sparkle', say: { en: "A few numbers we're proud of.", ta: 'நாங்கள் பெருமைப்படும் சில எண்கள்.' } },
      { sketch: 'album', say: { en: 'How it works, from first hello to your album.', ta: 'முதல் வணக்கம் முதல் உங்கள் ஆல்பம் வரை, எப்படி நடக்கிறது என்று பாருங்கள்.' } },
      { sketch: 'envelope', say: { en: 'Free e-invitations. Make yours in five minutes.', ta: 'இலவச மின் அழைப்பிதழ். ஐந்து நிமிடத்தில் உருவாக்குங்கள்.' } },
      { sketch: 'film', say: { en: 'A peek at the gallery. Tap any frame to open it.', ta: 'காட்சியகத்தின் ஒரு பார்வை. எந்தப் படத்தையும் தொட்டுத் திறங்கள்.' } },
      { sketch: 'knot', say: { en: 'We know every ritual, so we never miss the moment.', ta: 'ஒவ்வொரு சடங்கும் எங்களுக்குத் தெரியும், அதனால் எந்தத் தருணமும் தவறாது.' } },
      { sketch: 'heart', say: { en: 'Kind words from families. Ready? Tap me to book.', ta: 'குடும்பங்களின் அன்பான வார்த்தைகள். தயாரா? முன்பதிவுக்கு என்னைத் தொடுங்கள்.' } },
    ],
  },
  '/about': {
    intro: { en: 'This is our story. Walk with me.', ta: 'இது எங்கள் கதை. என்னுடன் வாருங்கள்.' },
    stops: [
      { sketch: 'scroll', say: { en: 'One room on West Masi Street, eight years ago. Scroll through the years.', ta: 'எட்டு ஆண்டுகளுக்கு முன் மேல மாசி வீதியில் ஒரு அறை. ஆண்டுகள் வழியே நகருங்கள்.' } },
      { sketch: 'rings', say: { en: 'Meet the two founders. Tap a half to hear from them.', ta: 'இரு நிறுவனர்களைச் சந்தியுங்கள். அவர்கள் சொல்வதைக் கேட்க ஒரு பாதியைத் தொடுங்கள்.' } },
      { sketch: 'sparkle', say: { en: 'The studio in numbers.', ta: 'எண்களில் எங்கள் ஸ்டுடியோ.' } },
      { sketch: 'heart', say: { en: 'Four promises we keep at every event.', ta: 'ஒவ்வொரு விழாவிலும் நாங்கள் காக்கும் நான்கு வாக்குறுதிகள்.' } },
      { sketch: 'lamp', say: { en: 'How we honour each ritual.', ta: 'ஒவ்வொரு சடங்கையும் நாங்கள் மதிக்கும் விதம்.' } },
      { sketch: 'mandapam', say: { en: 'Drag the mandapam to spin it. We shoot from every side.', ta: 'மண்டபத்தை இழுத்துச் சுழற்றுங்கள். எல்லாப் பக்கமும் படம் எடுப்போம்.' } },
      { sketch: 'camera', say: { en: 'A look behind the scenes.', ta: 'திரைக்குப் பின்னால் ஒரு பார்வை.' } },
      { sketch: 'frame', say: { en: 'The people behind the frames.', ta: 'படங்களுக்குப் பின்னால் இருக்கும் மனிதர்கள்.' } },
      { sketch: 'pin', say: { en: 'Eight districts, one standard.', ta: 'எட்டு மாவட்டங்கள், ஒரே தரம்.' } },
      { sketch: 'kolam', say: { en: 'Almost there!', ta: 'கிட்டத்தட்ட வந்துவிட்டோம்!' } },
      { sketch: 'coffee', say: { en: 'Come by for a filter coffee. Tap me to book a visit.', ta: 'ஒரு ஃபில்டர் காபிக்கு வாருங்கள். முன்பதிவுக்கு என்னைத் தொடுங்கள்.' } },
    ],
  },
  '/services': {
    intro: { en: "Everything we do, with prices. I'll point out the good bits.", ta: 'நாங்கள் செய்யும் எல்லாமும், விலையுடன். முக்கியமானவற்றைக் காட்டுகிறேன்.' },
    stops: [
      { sketch: 'garland', say: { en: "Pick your ceremony to see what's covered.", ta: 'உங்கள் விழாவைத் தேர்ந்தெடுத்து என்ன அடங்கும் என்று பாருங்கள்.' }, quiz: { pref: true, q: { en: 'Quick one! Which feels more like you?', ta: 'ஒரு சின்னக் கேள்வி! உங்களுக்கு எது பிடிக்கும்?' }, options: [{ en: 'Traditional', ta: 'பாரம்பரியம்' }, { en: 'Candid', ta: 'கேண்டிட்' }], answer: 0, right: { en: 'Traditional it is: every ritual and every relative, framed properly.', ta: 'பாரம்பரியம்: ஒவ்வொரு சடங்கும், ஒவ்வொரு உறவும், முறையாக.' }, wrong: { en: 'Candid it is: real laughs and stolen glances, caught as they happen.', ta: 'கேண்டிட்: உண்மையான சிரிப்பும் பார்வைகளும், நடக்கும்போதே.' } } },
      { sketch: 'frame', say: { en: 'Three packages, side by side.', ta: 'மூன்று தொகுப்புகள், அருகருகே.' } },
      { sketch: 'leaf', say: { en: 'Everything in a package, served on a banana leaf.', ta: 'தொகுப்பில் உள்ள எல்லாம், வாழை இலையில் பரிமாறி.' } },
      { sketch: 'sparkle', say: { en: 'Little extras. Tap a card to turn it over.', ta: 'சிறு கூடுதல்கள். ஒரு அட்டையைத் தொட்டுத் திருப்புங்கள்.' }, quiz: { pref: true, q: { en: 'Your film: the whole ceremony, or a short highlight?', ta: 'வீடியோ: முழு விழாவா, முக்கியத் தருணங்களா?' }, options: [{ en: 'Full ceremony', ta: 'முழு விழா' }, { en: 'Short highlight', ta: 'முக்கியத் தருணங்கள்' }], answer: 0, right: { en: 'A full film: nothing left out, for the elders to watch again.', ta: 'முழு வீடியோ: எதுவும் விடுபடாமல், பெரியோர் மீண்டும் பார்க்க.' }, wrong: { en: 'A highlight: three to five minutes, made for sharing.', ta: 'முக்கியத் தருணங்கள்: மூன்று முதல் ஐந்து நிமிடம், பகிர்வதற்கு.' } } },
      { sketch: 'calendar', say: { en: 'From the first call to the album at your door.', ta: 'முதல் அழைப்பு முதல் உங்கள் வீட்டு வாசலில் ஆல்பம் வரை.' } },
      { sketch: 'album', say: { en: 'Albums bound to outlive us all.', ta: 'தலைமுறை தாண்டும் ஆல்பங்கள்.' }, quiz: { pref: true, q: { en: 'Colours: warm and rich, or bright and airy?', ta: 'நிறம்: செழுமையான வெதுவெதுப்பா, பிரகாசமான வெளிச்சமா?' }, options: [{ en: 'Warm & rich', ta: 'செழுமை' }, { en: 'Bright & airy', ta: 'பிரகாசம்' }], answer: 0, right: { en: 'Warm and rich: deep silk reds and lamp-lit gold.', ta: 'செழுமை: பட்டுச் சிவப்பும் விளக்கொளிப் பொன்னும்.' }, wrong: { en: 'Bright and airy: soft light, clean whites, gentle colour.', ta: 'பிரகாசம்: மென்மையான ஒளி, தெளிவான வெண்மை.' } } },
      { sketch: 'pin', say: { en: 'The same standard in all eight districts.', ta: 'எட்டு மாவட்டங்களிலும் ஒரே தரம்.' }, quiz: { pref: true, q: { en: 'Your album: classic pages, or a storybook?', ta: 'ஆல்பம்: பாரம்பரியப் பக்கங்களா, கதைப் புத்தகமா?' }, options: [{ en: 'Classic', ta: 'பாரம்பரியம்' }, { en: 'Storybook', ta: 'கதைப் புத்தகம்' }], answer: 0, right: { en: 'Classic: the full family, ritual by ritual.', ta: 'பாரம்பரியம்: முழுக் குடும்பமும், சடங்கு வாரியாக.' }, wrong: { en: 'Storybook: the day told like a story, with room to breathe.', ta: 'கதைப் புத்தகம்: அந்த நாள் ஒரு கதையாக.' } } },
      { sketch: 'chat', say: { en: 'Questions? Most answers are right here.', ta: 'கேள்விகளா? பெரும்பாலான பதில்கள் இங்கேயே.' } },
      { sketch: 'heart', say: { en: 'Ready? Tap me to book or WhatsApp us.', ta: 'தயாரா? முன்பதிவு அல்லது வாட்ஸ்அப்புக்கு என்னைத் தொடுங்கள்.' } },
    ],
  },
  '/gallery': {
    intro: { en: "Thousands of frames. Let's look together.", ta: 'ஆயிரக்கணக்கான படங்கள். சேர்ந்து பார்ப்போம்.' },
    stops: [
      { sketch: 'camera', say: { en: 'Our featured story. Tap it to see the whole day.', ta: 'சிறப்புக் கதை. முழு நாளையும் பார்க்கத் தொடுங்கள்.' } },
      { sketch: 'film', say: { en: 'Drag the ring to spin through a season of frames.', ta: 'வளையத்தை இழுத்துச் சுழற்றிப் படங்களைப் பாருங்கள்.' } },
      { sketch: 'frame', say: { en: 'Whole days, told in order. Swipe through the stories.', ta: 'முழு நாட்கள், வரிசையாக. கதைகளை நகர்த்திப் பாருங்கள்.' } },
      { sketch: 'heart', say: { en: 'See yourself in these frames? Tap me to book.', ta: 'இந்தப் படங்களில் உங்களைக் காண்கிறீர்களா? முன்பதிவுக்கு என்னைத் தொடுங்கள்.' } },
    ],
  },
  '/invitations': {
    intro: { en: "Let's make your invitation. It takes five minutes.", ta: 'உங்கள் அழைப்பிதழை உருவாக்குவோம். ஐந்தே நிமிடம்.' },
    stops: [
      { sketch: 'envelope', say: { en: 'One link does the work of ten phone calls.', ta: 'ஒரே இணைப்பு, பத்து தொலைபேசி அழைப்புகளின் வேலை.' } },
      { sketch: 'lotus', say: { en: 'A design for every tradition. Tap one to open a sample.', ta: 'ஒவ்வொரு மரபுக்கும் ஒரு வடிவம். மாதிரியைத் திறக்கத் தொடுங்கள்.' } },
      { sketch: 'sparkle', say: { en: 'Free to share. Pay only for the premium designs.', ta: 'பகிர இலவசம். பிரீமியம் வடிவங்களுக்கு மட்டும் கட்டணம்.' } },
      { sketch: 'rings', say: { en: 'Pick a design, fill in your day, share the link.', ta: 'வடிவத்தைத் தேர்ந்து, விவரங்களை நிரப்பி, இணைப்பைப் பகிருங்கள்.' } },
      { sketch: 'heart', say: { en: 'Want the day photographed too? Tap me.', ta: 'திருமணத்தைப் படம் பிடிக்கவும் வேண்டுமா? என்னைத் தொடுங்கள்.' } },
    ],
  },
  '/poses': {
    intro: { en: "Couple poses we plan, in pictures. Let's find yours.", ta: 'நாங்கள் திட்டமிடும் தம்பதி போஸ்கள், படங்களாக. உங்களுடையதைத் தேடுவோம்.' },
    stops: [
      { sketch: 'camera', say: { en: 'Browse now, pick after booking, and we bring your list.', ta: 'இப்போது பாருங்கள், முன்பதிவுக்குப் பின் தேர்ந்தெடுங்கள், பட்டியலுடன் வருவோம்.' } },
      { sketch: 'sparkle', say: { en: 'Signature poses take a little longer, so they cost a little extra.', ta: 'சிறப்பு போஸ்களுக்குக் கொஞ்சம் கூடுதல் நேரம், அதனால் சிறு கட்டணம்.' } },
      { sketch: 'frame', say: { en: 'Pick your occasion, then tap a pose to see the steps.', ta: 'நிகழ்வைத் தேர்ந்து, வழிமுறைகளைப் பார்க்க ஒரு போஸைத் தொடுங்கள்.' } },
      { sketch: 'heart', say: { en: 'Found a few you love? Tap me to book.', ta: 'பிடித்தவை கிடைத்ததா? முன்பதிவுக்கு என்னைத் தொடுங்கள்.' } },
    ],
  },
  '/contact': {
    intro: { en: 'Say hello. A real person replies within minutes.', ta: 'வணக்கம் சொல்லுங்கள். சில நிமிடங்களில் ஒருவர் பதில் தருவார்.' },
    stops: [
      { sketch: 'plane', say: { en: 'Call, WhatsApp or email: whichever suits you.', ta: 'அழைப்பு, வாட்ஸ்அப், மின்னஞ்சல்: உங்களுக்கு வசதியானது.' } },
      { sketch: 'pin', say: { en: 'Or fill in the form, or visit us on West Masi Street.', ta: 'அல்லது படிவத்தை நிரப்புங்கள், அல்லது மேல மாசி வீதிக்கு வாருங்கள்.' } },
      { sketch: 'chat', say: { en: 'Quick answers to common questions.', ta: 'பொதுவான கேள்விகளுக்கு விரைவான பதில்கள்.' } },
    ],
  },
  '/terms': {
    intro: { en: "The small print, in plain words. I'll keep you company.", ta: 'சிறு எழுத்துகள், எளிய வார்த்தைகளில். நான் துணைக்கு இருக்கிறேன்.' },
    stops: [{ sketch: 'scroll', say: { en: 'Jump to any part from the contents.', ta: 'பொருளடக்கத்திலிருந்து எந்தப் பகுதிக்கும் செல்லலாம்.' } }],
    fill: ['sparkle', 'frame', 'album', 'heart', 'kolam', 'jasmine'],
  },
  '/privacy': {
    intro: { en: 'How we look after your photos and details.', ta: 'உங்கள் படங்களையும் விவரங்களையும் நாங்கள் காக்கும் விதம்.' },
    stops: [{ sketch: 'scroll', say: { en: 'Jump to any part from the contents.', ta: 'பொருளடக்கத்திலிருந்து எந்தப் பகுதிக்கும் செல்லலாம்.' } }],
    fill: ['heart', 'frame', 'sparkle', 'album', 'kolam', 'jasmine'],
  },
  '/photography': {
    intro: { en: 'Find your district, then pick the ceremony.', ta: 'உங்கள் மாவட்டத்தைக் கண்டு, விழாவைத் தேர்ந்தெடுங்கள்.' },
    stops: [],
    fill: FILL,
  },
  '/photography/:district/:event': {
    intro: { en: "This ceremony, in your district. I'll walk you through it.", ta: 'உங்கள் மாவட்டத்தில் இந்த விழா. சுற்றிக் காட்டுகிறேன்.' },
    stops: [
      { sketch: 'lamp', say: { en: 'What we cover at this ceremony.', ta: 'இந்த விழாவில் நாங்கள் படம் பிடிப்பவை.' } },
      { sketch: 'frame', say: { en: 'Packages for this ceremony, side by side.', ta: 'இந்த விழாவுக்கான தொகுப்புகள், அருகருகே.' } },
      { sketch: 'chat', say: { en: 'Quick answers to common questions.', ta: 'பொதுவான கேள்விகளுக்கு விரைவான பதில்கள்.' } },
      { sketch: 'pin', say: { en: 'Nearby districts and other ceremonies.', ta: 'அருகிலுள்ள மாவட்டங்கள், மற்ற விழாக்கள்.' } },
    ],
  },
  '/login': {
    intro: { en: 'Welcome back! Sign in to see your photos and album.', ta: 'மீண்டும் வருக! உங்கள் படங்களையும் ஆல்பத்தையும் பார்க்க உள்நுழையுங்கள்.' },
    stops: [],
  },
  '/for-photographers': {
    intro: { en: 'Fellow photographers, welcome! These are the tools we use.', ta: 'சக புகைப்படக் கலைஞர்களே, வருக! நாங்கள் பயன்படுத்தும் கருவிகள் இவை.' },
    stops: [
      { sketch: 'camera', say: { en: 'Three services. Each one works on its own.', ta: 'மூன்று சேவைகள். ஒவ்வொன்றும் தனியாகச் செயல்படும்.' } },
      { sketch: 'film', say: { en: 'How it works, in four steps.', ta: 'நான்கு படிகளில் செயல்முறை.' } },
      { sketch: 'heart', say: { en: 'Your RAW files never leave your disk.', ta: 'உங்கள் RAW கோப்புகள் உங்கள் கணினியை விட்டு வெளியேறாது.' } },
      { sketch: 'calendar', say: { en: 'Plans for 1, 6 or 12 months.', ta: '1, 6 அல்லது 12 மாதத் திட்டங்கள்.' } },
    ],
  },
  '/for-photographers/:service': {
    intro: { en: "Here's how this tool works.", ta: 'இந்தக் கருவி எப்படிச் செயல்படுகிறது என்று பாருங்கள்.' },
    stops: [
      { sketch: 'film', say: { en: 'How it works, step by step.', ta: 'படிப்படியாக, எப்படிச் செயல்படுகிறது.' } },
      { sketch: 'frame', say: { en: 'What your customer sees: only your logo and name.', ta: 'உங்கள் வாடிக்கையாளர் பார்ப்பது: உங்கள் சின்னமும் பெயரும் மட்டும்.' } },
      { sketch: 'chat', say: { en: 'Good to know before you start.', ta: 'தொடங்கும் முன் அறிந்து கொள்ள.' } },
      { sketch: 'calendar', say: { en: 'One plan covers all three services.', ta: 'ஒரு திட்டம், மூன்று சேவைகள்.' } },
      { sketch: 'sparkle', say: { en: 'The other services, if you need them.', ta: 'தேவைப்பட்டால், மற்ற சேவைகள்.' } },
    ],
  },
  '/book': {
    intro: { en: "Let's book your shoot! First, which district is it in?", ta: 'முன்பதிவு செய்வோம்! முதலில், எந்த மாவட்டம்?' },
    stops: [],
  },
  '/book/event': {
    intro: { en: 'Which ceremony are we photographing?', ta: 'எந்த விழாவைப் படம் பிடிக்கப் போகிறோம்?' },
    stops: [],
  },
  '/book/venue': {
    intro: { en: 'Where will it be held?', ta: 'விழா எங்கே நடக்கிறது?' },
    stops: [],
  },
  '/book/package': {
    intro: { en: 'Pick a package. You can talk it over with us later.', ta: 'ஒரு தொகுப்பைத் தேர்ந்தெடுங்கள். பிறகு எங்களுடன் பேசி மாற்றலாம்.' },
    stops: [],
  },
  '/book/details': {
    intro: { en: 'Last step: a few details and we are done.', ta: 'கடைசிப் படி: சில விவரங்கள், அவ்வளவுதான்.' },
    stops: [],
  },
  '/book/confirmed': {
    intro: { en: "All done! Your booking is in. Can't wait to meet you.", ta: 'முடிந்தது! உங்கள் முன்பதிவு வந்துவிட்டது. உங்களைச் சந்திக்க ஆவலாக இருக்கிறோம்.' },
    stops: [],
  },
  '/dashboard': {
    intro: { en: 'Your event, all in one place.', ta: 'உங்கள் விழா, எல்லாம் ஒரே இடத்தில்.' },
    stops: [],
  },
  '/dashboard/poses': {
    intro: { en: 'Pick the poses you love, and we will plan around them.', ta: 'உங்களுக்குப் பிடித்த போஸ்களைத் தேர்ந்தெடுங்கள், அதன்படி திட்டமிடுவோம்.' },
    stops: [],
  },
  '/dashboard/track': {
    intro: { en: 'See where your photos and album are.', ta: 'உங்கள் படங்களும் ஆல்பமும் எந்த நிலையில் உள்ளன என்று பாருங்கள்.' },
    stops: [],
  },
  '/dashboard/photos': {
    intro: { en: 'Your photos, ready to view.', ta: 'உங்கள் படங்கள், பார்க்கத் தயார்.' },
    stops: [],
  },
  '/dashboard/album': {
    intro: { en: 'Your album, page by page.', ta: 'உங்கள் ஆல்பம், பக்கம் பக்கமாக.' },
    stops: [],
  },
  '/dashboard/album/view': {
    intro: { en: 'Turn the pages of your e-album.', ta: 'உங்கள் மின் ஆல்பத்தின் பக்கங்களைப் புரட்டுங்கள்.' },
    stops: [],
  },
  '/dashboard/billing': {
    intro: { en: 'Your payments and invoices.', ta: 'உங்கள் கட்டணங்களும் விலைப்பட்டியல்களும்.' },
    stops: [],
  },
  '/dashboard/review': {
    intro: { en: 'Tell us how we did. We read every word.', ta: 'நாங்கள் எப்படிச் செய்தோம் என்று சொல்லுங்கள். ஒவ்வொரு வார்த்தையும் படிப்போம்.' },
    stops: [],
  },
  '/dashboard/invite': {
    intro: { en: 'Your e-invitation, ready to share.', ta: 'உங்கள் மின் அழைப்பிதழ், பகிரத் தயார்.' },
    stops: [],
  },
}

/** Any other address in the site layout is the 404 page. */
const LOST: Route = {
  intro: { en: 'Oops, this page wandered off. The menu up top will take you home.', ta: 'அச்சச்சோ, இந்தப் பக்கம் தொலைந்துவிட்டது. மேலே உள்ள பட்டியல் உங்களை முகப்புக்கு அழைத்துச் செல்லும்.' },
  stops: [],
}

/** The route for a site address: exact match, then the routes with parameters. */
export function routeFor(path: string): Route {
  const p = path.replace(/\/+$/, '') || '/'
  if (ROUTES[p]) return ROUTES[p]
  if (/^\/photography\/[^/]+\/[^/]+$/.test(p)) return ROUTES['/photography/:district/:event']
  if (/^\/for-photographers\/[^/]+$/.test(p)) return ROUTES['/for-photographers/:service']
  if (/^\/book\/confirmed\//.test(p)) return ROUTES['/book/confirmed']
  return LOST
}

export const MINNAL = {
  name: { en: 'Minnal', ta: 'மின்னல்' },
  open: { en: 'Minnal, your guide: quick actions', ta: 'மின்னல், உங்கள் வழிகாட்டி: விரைவுச் செயல்கள்' },
  wake: { en: 'Wake Minnal, your guide', ta: 'வழிகாட்டி மின்னலை எழுப்பு' },
  book: { en: 'Book a shoot', ta: 'முன்பதிவு செய்ய' },
  whatsapp: { en: 'WhatsApp us', ta: 'வாட்ஸ்அப் செய்ய' },
  hide: { en: 'Hide Minnal', ta: 'மின்னலை மறை' },
  hidden: { en: "I'll nap here. Tap me if you need me.", ta: 'இங்கே தூங்குகிறேன். தேவைப்பட்டால் என்னைத் தொடுங்கள்.' },
  back: { en: "I'm back! Scroll on.", ta: 'திரும்ப வந்துவிட்டேன்! தொடர்ந்து நகர்த்துங்கள்.' },
  vanakkam: { en: 'Vanakkam! Tamil it is.', ta: 'வணக்கம்! இனி தமிழில்.' },
  hello: { en: 'Hello again! English it is.', ta: 'மீண்டும் வணக்கம்! இனி ஆங்கிலத்தில்.' },
  lampOn: { en: "Lights out? I'll bring my lamp.", ta: 'விளக்கு அணைந்ததா? என் தீபத்தைக் கொண்டு வருகிறேன்.' },
  lampOff: { en: 'Morning! Lamp away.', ta: 'காலை வணக்கம்! தீபத்தை வைத்துவிட்டேன்.' },
  close: { en: 'Close', ta: 'மூடு' },
  quizAll: { en: 'You got {n} of {t}. You know your rituals!', ta: '{t}-இல் {n} சரி. சடங்குகள் உங்களுக்கு நன்றாகத் தெரியும்!' },
  quizSome: { en: 'You got {n} of {t}. We know the rest, so you can relax.', ta: '{t}-இல் {n} சரி. மீதியை நாங்கள் பார்த்துக்கொள்கிறோம்.' },
  prefDone: { en: 'Noted your style. We plan the day around it, and you can tell us more on the call.', ta: 'உங்கள் விருப்பம் குறித்துக்கொண்டோம். அதைச் சுற்றியே திட்டமிடுவோம்.' },
  got: { en: 'Got it! {d} is a good day. Taking it to booking…', ta: 'குறித்துக்கொண்டேன்! {d} நல்ல நாள். முன்பதிவுக்குக் கொண்டு போகிறேன்…' },
  here: { en: "Here's your date: {d}. I've filled it in for you.", ta: 'இதோ உங்கள் நாள்: {d}. நானே நிரப்பிவிட்டேன்.' },
} satisfies Record<string, Bi>
