import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { Link, useNavigate } from 'react-router'
import { Button } from '../../components/ui'
import { TextInput } from '../../pages/admin/kit'
import { useLang, useT } from '../../lib/i18n'
import { toast, useTitle } from '../../lib/ui'
import { PRODUCT } from '../brand'
import { DEMO_STUDIO_PHONE, useStudioStore } from '../store'
import { StudioMark } from '../theme'
import { CRIMSON_BOARD, ShotcutLogo } from '../brand/index'
import { planTotal, type PlanKey } from '../types'
import { logoDataUrl } from './shared'
import { FIREBASE_OTP, isLan, SKIP_OTP, TEST_CODE } from '../../api/mode'
import { requestCode, verifyCode, verifyFirebase } from '../../api/auth'
import type { ConfirmationResult } from 'firebase/auth'

const copy = {
  title: { en: 'Photographer sign in', ta: 'புகைப்படக் கலைஞர் உள்நுழைவு' },
  h: { en: 'Sign in to your', ta: 'உங்கள் ஸ்டுடியோவில்' },
  hEm: { en: 'studio.', ta: 'உள்நுழையுங்கள்.' },
  phone: { en: 'Mobile number', ta: 'கைப்பேசி எண்' },
  phonePh: { en: 'Enter mobile number', ta: 'கைப்பேசி எண்ணை உள்ளிடுங்கள்' },
  send: { en: 'Send OTP', ta: 'OTP அனுப்பு' },
  otp: { en: '4-digit OTP', ta: '4 இலக்க OTP' },
  otp6: { en: '6-digit OTP', ta: '6 இலக்க OTP' },
  sentTo: { en: 'We sent a code to', ta: 'குறியீடு அனுப்பப்பட்டது:' },
  verify: { en: 'Verify', ta: 'சரிபார்' },
  change: { en: 'Change number', ta: 'எண்ணை மாற்று' },
  badPhone: { en: 'Enter a 10-digit mobile number', ta: '10 இலக்க கைப்பேசி எண்ணை உள்ளிடுங்கள்' },
  badOtp: { en: 'Enter the 4 digits', ta: '4 இலக்கங்களை உள்ளிடுங்கள்' },
  badOtp6: { en: 'Enter the 6 digits', ta: '6 இலக்கங்களை உள்ளிடுங்கள்' },
  demo: { en: 'Demo: use', ta: 'சோதனைக்கு:' },
  demoOtp: { en: 'and any 4 digits.', ta: 'எண்ணும், ஏதேனும் 4 இலக்கங்களும்.' },
  waOtp: { en: 'Check WhatsApp for your 4-digit code from The Treasure Captures Events.', ta: 'The Treasure Captures Events அனுப்பிய 4 இலக்கக் குறியீட்டை வாட்ஸ்அப்பில் பாருங்கள்.' },
  lanOtp: { en: 'Your 4-digit code appears on The Treasure Captures Events admin screen. Ask the team to read it out.', ta: 'உங்கள் 4 இலக்கக் குறியீடு The Treasure Captures Events நிர்வாகத் திரையில் தெரியும். குழுவிடம் கேளுங்கள்.' },
  newH: { en: 'New here? Set up', ta: 'புதியவரா? உங்கள் ஸ்டுடியோவை' },
  newHEm: { en: 'your studio.', ta: 'அமையுங்கள்.' },
  newSub: { en: 'This number has no studio yet. Tell us about your studio and pick a plan; you can sign in as soon as our team confirms your payment.', ta: 'இந்த எண்ணுக்கு இன்னும் ஸ்டுடியோ இல்லை. உங்கள் ஸ்டுடியோ விவரமும் திட்டம்ம் தாருங்கள்; கட்டணத்தை எங்கள் குழு உறுதிசெய்ததும் உள்நுழையலாம்.' },
  studio: { en: 'Studio name', ta: 'ஸ்டுடியோ பெயர்' },
  owner: { en: 'Your name', ta: 'உங்கள் பெயர்' },
  city: { en: 'City', ta: 'நகரம்' },
  email: { en: 'Email (optional)', ta: 'மின்னஞ்சல் (விருப்பம்)' },
  create: { en: 'Create studio', ta: 'ஸ்டுடியோ உருவாக்கு' },
  missing: { en: 'Studio name, your name and city are needed', ta: 'ஸ்டுடியோ பெயர், உங்கள் பெயர், நகரம் தேவை' },
  logo: { en: 'Studio logo', ta: 'ஸ்டுடியோ லோகோ' },
  upload: { en: 'Upload logo', ta: 'லோகோ பதிவேற்று' },
  logoUrl: { en: 'or paste a logo link', ta: 'அல்லது லோகோ இணைப்பை ஒட்டவும்' },
  logoHint: { en: 'Optional. Your clients see this, never ours. Without one they see your initials; you can add it later under Account. PNG, JPG or SVG; resized to 256 px.', ta: 'விருப்பம். வாடிக்கையாளர்கள் இதையே பார்ப்பார்கள், எங்களுடையதை அல்ல. இல்லையெனில் உங்கள் முதலெழுத்துகள் தெரியும்; பின்னர் கணக்கில் சேர்க்கலாம். PNG, JPG அல்லது SVG; 256 px-க்குச் சுருக்கப்படும்.' },
  badLogo: { en: 'That image could not be used. Try a smaller PNG or JPG.', ta: 'அந்தப் படத்தைப் பயன்படுத்த முடியவில்லை. சிறிய PNG/JPG முயற்சிக்கவும்.' },
  plan: { en: 'Plan', ta: 'திட்டம்' },
  perMonth: { en: '/month', ta: '/மாதம்' },
  total: { en: 'total', ta: 'மொத்தம்' },
  about: { en: 'What is Shotcut?', ta: 'Shotcut என்றால் என்ன?' },
  stepOf: { en: 'Step {n} of 3', ta: 'படி {n} / 3' },
  does: { en: 'Photo selection for your clients, pose guides, and files & backup, in one studio panel.', ta: 'வாடிக்கையாளர் புகைப்படத் தேர்வு, போஸ் வழிகாட்டி, கோப்புகள் & காப்புப்பிரதி: ஒரே ஸ்டுடியோ பலகையில்.' },
  mock: { en: 'OTP is simulated in this preview.', ta: 'இந்த முன்னோட்டத்தில் OTP போலியானது.' },
}

type Step = 'phone' | 'otp' | 'signup'

/** One clean 2px crimson ring on a focused field (crimson border + 1px ring), replacing kit's border + soft ring + the global offset outline. */
const FIELD = '[&_input:focus]:outline-none [&_input:focus]:ring-1 [&_input:focus]:ring-ruby'
/** The page is one fixed look (crimson board + white form) whatever the saved theme: `theme-light` (src/index.css) restores the light tokens, these the light ruby fills. */
const LIGHT = { colorScheme: 'light', '--c-ruby': '#9f0a30', '--c-ruby-deep': '#68021c', '--c-ruby-bright': '#d31d46' } as CSSProperties
/** Black primary button on light, even where the studio dark skin would turn black pills white. */
const INK_BTN = '!bg-[#0a0a0a] !text-white hover:!bg-[#1f1f22]'

export default function StudioLogin() {
  const t = useT(copy)
  useTitle(copy.title)
  const navigate = useNavigate()
  const session = useStudioStore(s => s.session)
  const loginStudio = useStudioStore(s => s.loginStudio)
  const signupStudio = useStudioStore(s => s.signupStudio)
  const [step, setStep] = useState<Step>('phone')
  const [phone, setPhone] = useState('')
  const [otp, setOtp] = useState('')
  const plans = useStudioStore(s => s.plans)
  const [form, setForm] = useState({ name: '', ownerName: '', city: '', email: '', logoUrl: '' })
  const [plan, setPlan] = useState<PlanKey>('m12')
  const [busy, setBusy] = useState(false)
  const [via, setVia] = useState<'whatsapp' | 'staff'>('staff')
  const lang = useLang()
  const sms = useRef<ConfirmationResult | null>(null)
  const digits = FIREBASE_OTP ? 6 : 4
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (session && !session.viewAsAdmin && step !== 'signup') navigate('/studio', { replace: true })
  }, [session, step, navigate])

  const d = phone.replace(/\D/g, '')
  const pretty = d.length >= 10 ? `+91 ${d.slice(-10, -5)} ${d.slice(-5)}` : phone

  const sendOtp = () => {
    if (d.length < 10) return toast(t.badPhone, 'ruby')
    if (FIREBASE_OTP) {
      setBusy(true)
      import('../../api/firebase')
        .then(f => f.sendSmsCode(d.slice(-10), 'sms-recaptcha', lang))
        .then(c => { sms.current = c; setOtp(''); setStep('otp') }, (e: Error) => toast(e.message, 'ruby'))
        .finally(() => setBusy(false))
      return
    }
    if (isLan()) {
      setBusy(true)
      requestCode(pretty, 'studio').then(r => { if (SKIP_OTP) return verify(TEST_CODE); setVia(r.via ?? 'staff'); setStep('otp') }, (e: Error) => toast(e.message, 'ruby')).finally(() => setBusy(false))
      return
    }
    if (SKIP_OTP) return verify(TEST_CODE)
    setStep('otp')
  }
  const verify = (code = otp) => {
    if (code.length !== digits || /\D/.test(code)) return toast(FIREBASE_OTP ? t.badOtp6 : t.badOtp, 'ruby')
    if (FIREBASE_OTP) {
      if (!sms.current) return setStep('phone')
      setBusy(true)
      import('../../api/firebase')
        .then(f => f.confirmSmsCode(sms.current!, code).then(async token => { const me = await verifyFirebase(token); await f.firebaseSignOut(); return me }))
        .then(me => !me.studioId && setStep('signup'), (e: Error) => toast(e.message, 'ruby'))
        .finally(() => setBusy(false))
      return
    }
    if (isLan()) {
      // A known phone signs in (the session effect above redirects); a new one goes on to sign-up.
      setBusy(true)
      verifyCode(pretty, 'studio', code).then(me => !me.studioId && setStep('signup'), (e: Error) => toast(e.message, 'ruby')).finally(() => setBusy(false))
      return
    }
    const id = loginStudio(pretty)
    if (id) navigate('/studio', { replace: true })
    else setStep('signup')
  }
  const create = async () => {
    if (!form.name.trim() || !form.ownerName.trim() || !form.city.trim()) return toast(t.missing, 'ruby')
    const id = await signupStudio({ name: form.name.trim(), ownerName: form.ownerName.trim(), city: form.city.trim(), email: form.email.trim() || undefined, phone: pretty, logoUrl: form.logoUrl.trim() || undefined, plan })
    if (!id) return
    navigate('/studio/welcome', { replace: true })
  }

  const stepNo = step === 'phone' ? 1 : step === 'otp' ? 2 : 3
  return (
    <div className="theme-light relative isolate flex h-[100dvh] flex-col overflow-hidden bg-white text-ink lg:grid lg:grid-cols-[minmax(0,47fr)_minmax(0,53fr)]" style={LIGHT}>
      {/* The crimson board. Phone, tablet and short screens: a compact band with the header lockup. Desktop: the left column with the board lockup. */}
      <aside className="shrink-0 text-white lg:flex lg:h-full lg:min-h-0 lg:flex-col lg:items-center lg:justify-center lg:px-12 xl:px-16" style={{ background: CRIMSON_BOARD }}>
        <div className="flex items-center justify-between gap-6 px-5 py-4 md:px-8 md:py-6 lg:flex-col lg:justify-center lg:gap-5 lg:p-0 lg:text-center lg:[@media(min-height:720px)]:hidden">
          <Link to="/studio" aria-label={PRODUCT.name} className="rounded-md">
            <ShotcutLogo variant="header" tone="crimson" animate />
          </Link>
          <p className="hidden font-display text-[20px] italic text-white/90 md:block">{PRODUCT.tagline}</p>
        </div>
        {/* Width capped by the viewport height too, so the whole lockup fits without scrolling. */}
        <div className="hidden w-full max-w-[min(500px,calc((100dvh-496px)*1.9))] lg:[@media(min-height:720px)]:block">
          <Link to="/studio" aria-label={PRODUCT.name} className="block rounded-md">
            <ShotcutLogo variant="board" tone="crimson" tagline animate />
          </Link>
          <p className="mx-auto mt-6 max-w-[34ch] text-center text-[14px] leading-relaxed text-white/70">{t.does}</p>
        </div>
      </aside>

      {/* No page scroll. Only if a step cannot fit (step 3 on a small phone) does this column scroll on its own. */}
      <main className="min-h-0 flex-1 overflow-y-auto overscroll-contain lg:h-full">
        <div className="flex min-h-full flex-col items-center justify-center px-5 py-6 md:px-8 md:py-10 lg:py-8">
        <div className="w-full max-w-[420px]">
          <div className="flex min-h-[20px] items-center gap-3">
            <p className="flex items-center gap-3 text-[11px] font-medium uppercase tracking-[0.3em] text-ruby">
              <span aria-hidden="true" className="h-px w-6 bg-current" />
              {t.stepOf.replace('{n}', String(stepNo))}
            </p>
            <span aria-hidden className="flex items-center gap-1.5">
              {[1, 2, 3].map(i => (
                <span key={i} className={`h-1.5 rounded-full transition-[width,background-color] duration-[450ms] ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none ${i === stepNo ? 'w-5 bg-ruby' : i < stepNo ? 'w-1.5 bg-fg' : 'w-1.5 bg-fg/15'}`} />
              ))}
            </span>
          </div>
          {step !== 'signup' ? (
            <>
              <h1 className="mt-4 font-display text-[28px] font-normal leading-[1.15] tracking-[-0.01em] text-ink md:mt-5 md:text-[34px]">{t.h} <em className="text-ruby">{t.hEm}</em></h1>
              <form
                className="mt-6 grid gap-4"
                onSubmit={e => {
                  e.preventDefault()
                  if (step === 'phone') sendOtp()
                  else verify()
                }}
              >
                {step === 'phone' ? (
                  <TextInput className={FIELD} label={t.phone} type="tel" inputMode="tel" prefix="+91" value={phone} onChange={v => setPhone(v.replace(/\D/g, '').replace(/^(91|0)(?=\d{10})/, '').slice(0, 10))} placeholder={t.phonePh} autoFocus />
                ) : (
                  <>
                    <p className="text-[14px] text-ink/60">{t.sentTo} <span className="font-medium text-ink">{pretty}</span></p>
                    <TextInput className={FIELD} label={FIREBASE_OTP ? t.otp6 : t.otp} inputMode="numeric" value={otp} onChange={v => setOtp(v.replace(/\D/g, '').slice(0, digits))} autoFocus />
                  </>
                )}
                <Button type="submit" variant="ink" full disabled={busy} className={INK_BTN}>{step === 'phone' ? t.send : t.verify}</Button>
                {/* Firebase's invisible reCAPTCHA lives here (src/api/firebase.ts). */}
                <div id="sms-recaptcha" />
                {step === 'otp' && (
                  <button type="button" onClick={() => { setStep('phone'); setOtp('') }} className="min-h-11 cursor-pointer text-[13px] text-ink/55 transition-colors duration-200 hover:text-ink">{t.change}</button>
                )}
              </form>
              {/* The demo hint only when this build really takes any code; the LAN build says where its code arrives. */}
              {!FIREBASE_OTP && (SKIP_OTP || isLan()) && (
                <div className="mt-4 rounded-2xl border border-dashed border-ink/20 px-4 py-3 text-[13px] text-ink/60">
                  {!SKIP_OTP ? (via === 'whatsapp' ? t.waOtp : t.lanOtp) : <>{t.demo}{' '}
                  <button type="button" className="cursor-pointer font-medium text-ink underline underline-offset-2" onClick={() => { setPhone(DEMO_STUDIO_PHONE.replace(/\D/g, '').slice(-10)); setStep('phone') }}>{DEMO_STUDIO_PHONE}</button>{' '}
                  {t.demoOtp} {t.mock}</>}
                </div>
              )}
            </>
          ) : (
            <>
              <h1 className="mt-3 font-display text-[24px] font-normal leading-[1.15] tracking-[-0.01em] text-ink md:text-[28px]">{t.newH} <em className="text-ruby">{t.newHEm}</em></h1>
              <p className="mt-1.5 text-[13px] leading-snug text-ink/55">{t.newSub}</p>
              <form className="mt-4 grid gap-3" onSubmit={e => { e.preventDefault(); create() }}>
                <div className="grid grid-cols-2 gap-x-3 gap-y-3">
                  <TextInput className={FIELD} label={t.studio} value={form.name} onChange={v => setForm({ ...form, name: v })} required autoFocus />
                  <TextInput className={FIELD} label={t.owner} value={form.ownerName} onChange={v => setForm({ ...form, ownerName: v })} required />
                  <TextInput className={FIELD} label={t.city} value={form.city} onChange={v => setForm({ ...form, city: v })} required />
                  <TextInput className={FIELD} label={t.email} type="email" inputMode="email" value={form.email} onChange={v => setForm({ ...form, email: v })} />
                </div>
                <div>
                  <p className="t-label mb-1.5 flex items-center gap-1 text-ink/50">{t.logo}</p>
                  <div className="flex items-center gap-3">
                    <StudioMark studio={{ name: form.name || '?', accent: '#1f1f22', logoUrl: form.logoUrl.trim() || undefined }} size={44} />
                    <button type="button" disabled={busy} onClick={() => fileRef.current?.click()} className="h-11 shrink-0 cursor-pointer rounded-full border border-ink/15 px-4 text-[13px] font-medium text-ink hover:border-ink/40 disabled:opacity-40">{t.upload}</button>
                    <input
                      ref={fileRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/svg+xml"
                      className="hidden"
                      onChange={async e => {
                        const f = e.target.files?.[0]
                        e.target.value = ''
                        if (!f) return
                        setBusy(true)
                        try {
                          const url = await logoDataUrl(f)
                          if (url) setForm(x => ({ ...x, logoUrl: url }))
                          else toast(t.badLogo, 'ruby')
                        } catch {
                          toast(t.badLogo, 'ruby')
                        } finally {
                          setBusy(false)
                        }
                      }}
                    />
                  </div>
                  <TextInput className={`mt-2 ${FIELD}`} label={t.logoUrl} inputMode="url" placeholder="https://" value={form.logoUrl.startsWith('data:') ? '' : form.logoUrl} onChange={v => setForm({ ...form, logoUrl: v })} />
                  <p className="mt-1 text-[11px] leading-snug text-ink/45">{t.logoHint}</p>
                </div>
                <fieldset>
                  <legend className="t-label mb-1.5 text-ink/50">{t.plan}</legend>
                  <div className="grid grid-cols-3 gap-2">
                    {plans.map(p => {
                      const on = plan === p.key
                      return (
                        <label key={p.key} className={`relative flex min-h-[64px] cursor-pointer flex-col justify-between gap-1 rounded-2xl border px-3 py-2 transition-colors duration-200 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ruby ${on ? 'border-ruby bg-ruby/[0.06]' : 'border-ink/10 hover:border-ink/30'}`}>
                          <input type="radio" name="plan" value={p.key} checked={on} onChange={() => setPlan(p.key)} className="sr-only" />
                          <span className={`text-[11px] font-medium uppercase tracking-[0.16em] ${on ? 'text-ruby' : 'text-ink/55'}`}>{p.name}</span>
                          <span>
                            <span className="block font-display text-[18px] leading-none tabular-nums text-ink">₹{planTotal(p).toLocaleString('en-IN')}</span>
                            <span className="mt-0.5 block text-[11px] tabular-nums text-ink/50">₹{p.pricePerMonth.toLocaleString('en-IN')}{t.perMonth}</span>
                          </span>
                        </label>
                      )
                    })}
                  </div>
                </fieldset>
                <Button type="submit" full>{t.create}</Button>
                <div className="-mt-1 flex items-center justify-between gap-3 text-[13px]">
                  <span className="text-ink/50">{t.phone}: {pretty}</span>
                  <button type="button" onClick={() => setStep('phone')} className="min-h-11 cursor-pointer text-ink/55 transition-colors duration-200 hover:text-ink">{t.change}</button>
                </div>
              </form>
            </>
          )}
          <p className={`text-center text-[13px] ${step === 'signup' ? 'mt-0' : 'mt-4'}`}><Link to="/studio" className="inline-flex min-h-11 items-center gap-1 px-2 text-ink/55 transition-colors duration-200 hover:text-ink">{t.about}</Link></p>
        </div>
        </div>
      </main>
    </div>
  )
}
