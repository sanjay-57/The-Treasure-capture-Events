import type { PinCheck } from '../../api/auth'

/** Every string the client gallery shows, English and Tamil side by side. No TTC wording: these carry the studio's brand. */

export const gateCopy = {
  notFoundTitle: { en: 'We couldn’t find this gallery', ta: 'இந்தக் காட்சியகம் கிடைக்கவில்லை' },
  notFoundBody: { en: 'Check the link your photographer sent you, or ask them to share it again.', ta: 'புகைப்படக் கலைஞர் அனுப்பிய இணைப்பைச் சரிபாருங்கள், அல்லது மீண்டும் அனுப்பச் சொல்லுங்கள்.' },
  pausedTitle: { en: 'This gallery is paused', ta: 'இந்தக் காட்சியகம் இடைநிறுத்தப்பட்டுள்ளது' },
  pausedBody: { en: 'Your photos are safe. Please contact the studio to open the gallery again.', ta: 'உங்கள் படங்கள் பாதுகாப்பாக உள்ளன. காட்சியகத்தை மீண்டும் திறக்க ஸ்டுடியோவைத் தொடர்பு கொள்ளுங்கள்.' },
  contactStudio: { en: 'Message the studio', ta: 'ஸ்டுடியோவுக்குச் செய்தி அனுப்பு' },
  notEnabledTitle: { en: 'This page isn’t switched on', ta: 'இந்தப் பக்கம் இயக்கப்படவில்லை' },
  notEnabledBody: { en: 'Your photographer hasn’t turned this on for your booking. Message them if you were expecting it.', ta: 'உங்கள் முன்பதிவுக்கு புகைப்படக் கலைஞர் இதை இயக்கவில்லை. எதிர்பார்த்திருந்தால் அவர்களுக்குச் செய்தி அனுப்புங்கள்.' },
  notReadyTitle: { en: 'Your photos are on their way', ta: 'உங்கள் படங்கள் தயாராகின்றன' },
  notReadyBody: { en: 'The studio is still preparing this gallery. You’ll get a message when it opens.', ta: 'ஸ்டுடியோ இந்தக் காட்சியகத்தைத் தயார் செய்கிறது. திறந்தவுடன் உங்களுக்குச் செய்தி வரும்.' },
  closedTitle: { en: 'This gallery is closed', ta: 'இந்தக் காட்சியகம் மூடப்பட்டது' },
  closedBody: { en: 'Selection has ended. You can still look through the photos you chose.', ta: 'தேர்வு முடிந்தது. நீங்கள் தேர்ந்த படங்களை இன்னும் பார்க்கலாம்.' },
  archivedBody: { en: 'This gallery has been archived by the studio. Contact them if you need the photos again.', ta: 'இந்தக் காட்சியகத்தை ஸ்டுடியோ காப்பகப்படுத்தியுள்ளது. படங்கள் மீண்டும் தேவையெனில் அவர்களைத் தொடர்பு கொள்ளுங்கள்.' },
  graceNote: { en: 'Gallery open for a few more days', ta: 'காட்சியகம் இன்னும் சில நாட்கள் திறந்திருக்கும்' },
  welcome: { en: 'Your photos are ready', ta: 'உங்கள் படங்கள் தயார்' },
  chooseBy: { en: 'Choose by', ta: 'தேர்வு செய்ய கடைசி நாள்' },
  photos: { en: 'photos', ta: 'படங்கள்' },
  albumOf: { en: 'Album of', ta: 'ஆல்பம்:' },
  pinLabel: { en: 'Enter the 4-digit PIN', ta: '4 இலக்க PIN-ஐ உள்ளிடுங்கள்' },
  pinHint: { en: 'Your photographer shared it with the link.', ta: 'இணைப்புடன் புகைப்படக் கலைஞர் அனுப்பியிருப்பார்.' },
  pinWrong: { en: 'That PIN doesn’t match. Try again.', ta: 'PIN பொருந்தவில்லை. மீண்டும் முயலுங்கள்.' },
  whoLabel: { en: 'Who is choosing? (optional)', ta: 'யார் தேர்வு செய்கிறீர்கள்? (விருப்பம்)' },
  whoHint: { en: 'Helps when the family picks together on different phones.', ta: 'குடும்பத்தினர் வெவ்வேறு போன்களில் சேர்ந்து தேர்வு செய்யும்போது உதவும்.' },
  whoPlaceholder: { en: 'Your name', ta: 'உங்கள் பெயர்' },
  choosingAs: { en: 'Choosing as {name}', ta: 'தேர்வு செய்பவர்: {name}' },
  whoChange: { en: 'Change', ta: 'மாற்று' },
  whoSave: { en: 'Save', ta: 'சேமி' },
  enter: { en: 'View photos', ta: 'படங்களைப் பார்' },
  language: { en: 'Language', ta: 'மொழி' },
}

export const galleryCopy = {
  chapters: { en: 'Chapters', ta: 'அத்தியாயங்கள்' },
  all: { en: 'All', ta: 'அனைத்தும்' },
  selected: { en: 'Selected', ta: 'தேர்ந்தவை' },
  unselected: { en: 'Not selected', ta: 'தேர்வாகாதவை' },
  gallery: { en: 'Gallery', ta: 'காட்சியகம்' },
  lightTable: { en: 'One by one', ta: 'ஒவ்வொன்றாக' },
  view: { en: 'View', ta: 'பார்' },
  select: { en: 'Select', ta: 'தேர்வு செய்' },
  unselect: { en: 'Selected', ta: 'தேர்ந்தது' },
  selectSeveral: { en: 'Select several', ta: 'பலவற்றைத் தேர்' },
  selectMode: { en: 'Tap photos to select or unselect them', ta: 'தேர்வு செய்ய அல்லது நீக்க படங்களைத் தொடுங்கள்' },
  done: { en: 'Done', ta: 'முடிந்தது' },
  longPress: { en: 'Tip: press and hold a photo to select several at once.', ta: 'குறிப்பு: ஒரு படத்தை அழுத்திப் பிடித்தால் பலவற்றை ஒரே நேரத்தில் தேர்வு செய்யலாம்.' },
  emptySelected: { en: 'No photos selected yet', ta: 'இன்னும் படங்கள் தேர்வாகவில்லை' },
  emptySelectedBody: { en: 'Tap the heart on a photo to add it to your album.', ta: 'ஆல்பத்தில் சேர்க்க படத்தின் இதயத்தைத் தொடுங்கள்.' },
  emptyUnselected: { en: 'You’ve selected every photo', ta: 'எல்லாப் படங்களையும் தேர்வு செய்துவிட்டீர்கள்' },
  emptyAll: { en: 'No photos in this gallery yet', ta: 'இந்தக் காட்சியகத்தில் இன்னும் படங்கள் இல்லை' },
  readOnly: { en: 'View only', ta: 'பார்வைக்கு மட்டும்' },
  other: { en: 'More', ta: 'மேலும்' },
  loadingMore: { en: 'Loading more photos…', ta: 'மேலும் படங்கள் ஏற்றப்படுகின்றன…' },
  noRightClick: { en: 'Photos are protected by the studio', ta: 'படங்கள் ஸ்டுடியோவால் பாதுகாக்கப்பட்டவை' },
}

export const lightboxCopy = {
  close: { en: 'Close', ta: 'மூடு' },
  prev: { en: 'Previous photo', ta: 'முந்தைய படம்' },
  next: { en: 'Next photo', ta: 'அடுத்த படம்' },
  select: { en: 'Select', ta: 'தேர்வு செய்' },
  selected: { en: 'Selected', ta: 'தேர்ந்தது' },
  compare: { en: 'Compare', ta: 'ஒப்பிடு' },
  compareWith: { en: 'Compare with', ta: 'இதனுடன் ஒப்பிடு' },
  exitCompare: { en: 'Close compare', ta: 'ஒப்பீட்டை மூடு' },
  zoomIn: { en: 'Zoom in', ta: 'பெரிதாக்கு' },
  zoomOut: { en: 'Zoom out', ta: 'சிறிதாக்கு' },
  note: { en: 'Note for the studio', ta: 'ஸ்டுடியோவுக்குக் குறிப்பு' },
  notePlaceholder: { en: 'e.g. crop a little tighter, remove the person on the left', ta: 'எ.கா. கொஞ்சம் நெருக்கமாக வெட்டவும், இடப்பக்க நபரை நீக்கவும்' },
  noteOnlySelected: { en: 'Select this photo to add a note.', ta: 'குறிப்பு சேர்க்க இந்தப் படத்தைத் தேர்வு செய்யுங்கள்.' },
  keys: { en: '← → browse · S select · C compare · double-tap zoom', ta: '← → உலாவ · S தேர்வு · C ஒப்பிடு · இருமுறை தொட்டு பெரிதாக்கு' },
}

export const tableCopy = {
  chapters: { en: 'Chapters', ta: 'அத்தியாயங்கள்' },
  frame: { en: 'Photo', ta: 'படம்' },
  keep: { en: 'Keep', ta: 'சேர்' },
  kept: { en: 'Kept', ta: 'சேர்த்தது' },
  pass: { en: 'Pass', ta: 'தவிர்' },
  inAlbum: { en: 'In album', ta: 'ஆல்பத்தில்' },
  undo: { en: 'Undo', ta: 'செயல்தவிர்' },
  prev: { en: 'Previous photo', ta: 'முந்தைய படம்' },
  next: { en: 'Next photo', ta: 'அடுத்த படம்' },
  keys: { en: 'K keep · X pass · ← → browse · Z undo', ta: 'K சேர் · X தவிர் · ← → உலாவ · Z செயல்தவிர்' },
  swipe: { en: 'Swipe right to keep, left to pass', ta: 'சேர்க்க வலப்புறம், தவிர்க்க இடப்புறம் இழுக்கவும்' },
  filmstrip: { en: 'Photos in this chapter', ta: 'இந்த அத்தியாயத்தின் படங்கள்' },
  album: { en: 'Your album', ta: 'உங்கள் ஆல்பம்' },
  reviewed: { en: 'reviewed', ta: 'பார்த்தவை' },
  of: { en: 'of', ta: '/' },
  trayEmpty: { en: 'Photos you keep land here.', ta: 'நீங்கள் சேர்க்கும் படங்கள் இங்கே வரும்.' },
  remove: { en: 'Remove from album', ta: 'ஆல்பத்திலிருந்து நீக்கு' },
  show: { en: 'Show', ta: 'காட்டு' },
  chapterDone: { en: 'Chapter reviewed', ta: 'அத்தியாயம் பார்த்து முடிந்தது' },
  keptHere: { en: 'kept from this chapter', ta: 'இந்த அத்தியாயத்திலிருந்து சேர்த்தவை' },
  allDone: { en: 'Every photo reviewed', ta: 'எல்லாப் படங்களும் பார்த்து முடிந்தது' },
  allDoneBody: { en: 'Happy with your picks? Send them to the studio.', ta: 'தேர்வுகள் திருப்தியா? ஸ்டுடியோவுக்கு அனுப்புங்கள்.' },
  continueWith: { en: 'Continue with', ta: 'தொடர்க:' },
  startOver: { en: 'Review again', ta: 'மீண்டும் பார்' },
  submit: { en: 'Submit selection', ta: 'தேர்வைச் சமர்ப்பி' },
}

export const submitCopy = {
  left: { en: 'more to reach the album quota', ta: 'படங்கள் இன்னும் தேர்வு செய்யலாம்' },
  reached: { en: 'Album quota reached', ta: 'ஆல்ப வரம்பு நிறைவு' },
  over: { en: 'over the album quota. The studio may charge for extra pages.', ta: 'படங்கள் ஆல்ப வரம்பை மீறியுள்ளன. கூடுதல் பக்கங்களுக்கு ஸ்டுடியோ கட்டணம் வசூலிக்கலாம்.' },
  quotaToast: { en: 'You’ve reached the album quota', ta: 'ஆல்ப வரம்பை அடைந்துவிட்டீர்கள்' },
  submit: { en: 'Submit selection', ta: 'தேர்வைச் சமர்ப்பி' },
  submitShort: { en: 'Submit', ta: 'சமர்ப்பி' },
  confirmTitle: { en: 'Submit your selection?', ta: 'தேர்வைச் சமர்ப்பிக்கலாமா?' },
  confirmBody: { en: 'Your list goes to the studio and the gallery becomes view-only. If you change your mind, you can ask them to reopen it.', ta: 'உங்கள் பட்டியல் ஸ்டுடியோவுக்குச் செல்லும்; காட்சியகம் பார்வைக்கு மட்டும் ஆகிவிடும். மனம் மாறினால், மீண்டும் திறக்கச் சொல்லலாம்.' },
  photos: { en: 'photos', ta: 'படங்கள்' },
  withNotes: { en: 'with notes', ta: 'குறிப்புகளுடன்' },
  keepChoosing: { en: 'Keep choosing', ta: 'தொடர்ந்து தேர்வு செய்' },
  submittedToast: { en: 'Selection sent to the studio', ta: 'தேர்வு ஸ்டுடியோவுக்கு அனுப்பப்பட்டது' },
  saved: { en: 'Saved', ta: 'சேமிக்கப்பட்டது' },
  saving: { en: 'Saving…', ta: 'சேமிக்கிறது…' },
  offline: { en: 'Saved on this phone, will sync', ta: 'இந்த போனில் சேமிக்கப்பட்டது, பின்னர் ஒத்திசைக்கும்' },
  notSaved: { en: 'Offline · not saved yet', ta: 'இணைப்பு இல்லை · இன்னும் சேமிக்கப்படவில்லை' },
  notSavedHint: { en: 'Your hearts are kept on this phone and sent when you are back online. Keep this page open.', ta: 'உங்கள் தேர்வுகள் இந்த போனில் உள்ளன; இணைப்பு வந்ததும் அனுப்பப்படும். இந்தப் பக்கத்தை மூட வேண்டாம்.' },
  waitOnline: { en: 'Some hearts are not saved yet. Connect to the internet, then submit.', ta: 'சில தேர்வுகள் இன்னும் சேமிக்கப்படவில்லை. இணையத்துடன் இணைத்து, பின்னர் சமர்ப்பியுங்கள்.' },
  whoPicked: { en: 'Picked by', ta: 'தேர்வு செய்தவர்கள்' },
  thanksTitle: { en: 'Thank you! Your selection has gone to {studio}', ta: 'நன்றி! உங்கள் தேர்வு {studio}-க்கு அனுப்பப்பட்டது' },
  thanksBody: { en: 'They’ll start designing your album. Below are the photos you chose.', ta: 'அவர்கள் உங்கள் ஆல்பத்தை வடிவமைக்கத் தொடங்குவார்கள். நீங்கள் தேர்ந்த படங்கள் கீழே.' },
  submittedOn: { en: 'Submitted on', ta: 'சமர்ப்பித்த நாள்' },
  askReopen: { en: 'Ask the studio to reopen', ta: 'மீண்டும் திறக்க ஸ்டுடியோவிடம் கேளுங்கள்' },
  reopenMsg: { en: 'Hello! This is about "{title}". We submitted {count} photos and would like to change our selection. Could you reopen the gallery?', ta: 'வணக்கம்! "{title}" பற்றிக் கேட்கிறோம். நாங்கள் {count} படங்களைச் சமர்ப்பித்தோம், தேர்வை மாற்ற விரும்புகிறோம். காட்சியகத்தை மீண்டும் திறக்க முடியுமா?' },
  pausedMsg: { en: 'Hello! I tried to open our gallery "{title}" but it says paused. Could you help?', ta: 'வணக்கம்! "{title}" காட்சியகத்தைத் திறக்க முயன்றேன், இடைநிறுத்தப்பட்டுள்ளது என்கிறது. உதவ முடியுமா?' },
}

/** Why a PIN did not open the link. Only `wrong` blames the PIN. */
export const pinCopy = {
  wrong: { en: 'That PIN doesn’t match. Try again.', ta: 'PIN பொருந்தவில்லை. மீண்டும் முயலுங்கள்.' },
  locked: { en: 'Too many wrong PINs on this link. Try again in {when}, or ask the studio for the PIN.', ta: 'இந்த இணைப்பில் பல தவறான PIN-கள். {when} கழித்து முயலுங்கள், அல்லது ஸ்டுடியோவிடம் PIN-ஐக் கேளுங்கள்.' },
  minutes: { en: '{n} min', ta: '{n} நிமிடம்' },
  hours: { en: 'about {n} hours', ta: 'சுமார் {n} மணி நேரம்' },
  offline: { en: 'Can’t reach the studio right now. Check your internet or Wi-Fi and try again.', ta: 'இப்போது ஸ்டுடியோவை அணுக முடியவில்லை. இணையம் அல்லது Wi-Fi-ஐச் சரிபார்த்து மீண்டும் முயலுங்கள்.' },
  busy: { en: 'Many phones are opening this at once. Wait a minute and try again.', ta: 'பல போன்கள் ஒரே நேரத்தில் திறக்கின்றன. ஒரு நிமிடம் கழித்து மீண்டும் முயலுங்கள்.' },
  paused: { en: 'The studio has paused this link. Please contact them.', ta: 'ஸ்டுடியோ இந்த இணைப்பை இடைநிறுத்தியுள்ளது. அவர்களைத் தொடர்பு கொள்ளுங்கள்.' },
  error: { en: 'Something went wrong. Please try again.', ta: 'ஏதோ தவறு நடந்தது. மீண்டும் முயலுங்கள்.' },
}

/** The line to show under the PIN box, or '' when it opened. */
export function pinMessage(r: PinCheck, t: { [K in keyof typeof pinCopy]: string }): string {
  if (r.ok) return ''
  if (r.why !== 'locked') return t[r.why]
  const when = r.minutes > 90 ? fill(t.hours, { n: Math.ceil(r.minutes / 60) }) : fill(t.minutes, { n: r.minutes })
  return fill(t.locked, { when })
}

/** "{title}" style templates. */
export const fill = (s: string, vars: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ''))
