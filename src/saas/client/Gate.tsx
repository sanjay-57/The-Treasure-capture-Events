import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { motion, useAnimate, useReducedMotion } from 'motion/react'
import { Icon } from '../../components/Icon'
import { EASE } from '../../components/motion'
import { formatDate, useLang, useT } from '../../lib/i18n'
import { StudioMark } from '../theme'
import type { Proof, Studio, StudioEvent } from '../types'
import type { PinCheck } from '../../api/auth'
import { fill, gateCopy, pinCopy, pinMessage, submitCopy } from './copy'
import { waLink } from './logic'
import { AccentButton, Notice, ProofImg, Stage, StudioChip } from './ui'

/** Entry screen and the "can't open" notices for /s/:code. Studio brand only. */

export function GateFrame({ studio, children, onLang }: { studio?: Studio; children: ReactNode; onLang?: (l: string) => void }) {
  return (
    <Stage className="flex flex-col">
      <header className="flex min-h-16 items-center justify-between gap-3 px-5 py-4 sm:px-8">
        {studio ? <StudioChip studio={studio} /> : <span />}
        {/* Tamil switched off for now: <LangToggle onPick={onLang} dark /> */}
      </header>
      <main className="flex flex-1 items-center justify-center">{children}</main>
    </Stage>
  )
}

export function NotFound() {
  const t = useT(gateCopy)
  return (
    <GateFrame>
      <Notice title={t.notFoundTitle} body={t.notFoundBody} />
    </GateFrame>
  )
}

export function Paused({ studio, event }: { studio: Studio; event: StudioEvent }) {
  const t = useT(gateCopy)
  const s = useT(submitCopy)
  return (
    <GateFrame studio={studio}>
      <Notice icon="pause" title={t.pausedTitle} body={t.pausedBody}>
        <WaButton href={waLink(studio.whatsapp, fill(s.pausedMsg, { title: event.title }))}>{t.contactStudio}</WaButton>
      </Notice>
    </GateFrame>
  )
}

/** The studio switched this feature off for the customer (Project.features). */
export function NotEnabled({ studio }: { studio: Studio }) {
  const t = useT(gateCopy)
  return (
    <GateFrame studio={studio}>
      <Notice icon="lock" title={t.notEnabledTitle} body={t.notEnabledBody}>
        <WaButton href={waLink(studio.whatsapp, '')}>{t.contactStudio}</WaButton>
      </Notice>
    </GateFrame>
  )
}

export function NotReady({ studio }: { studio: Studio }) {
  const t = useT(gateCopy)
  return (
    <GateFrame studio={studio}>
      <Notice icon="camera" title={t.notReadyTitle} body={t.notReadyBody} />
    </GateFrame>
  )
}

export function Archived({ studio, event }: { studio: Studio; event: StudioEvent }) {
  const t = useT(gateCopy)
  return (
    <GateFrame studio={studio}>
      <Notice icon="lock" title={t.closedTitle} body={t.archivedBody}>
        <WaButton href={waLink(studio.whatsapp, event.title)}>{t.contactStudio}</WaButton>
      </Notice>
    </GateFrame>
  )
}

export function WaButton({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="inline-flex h-12 items-center gap-2 rounded-full bg-[var(--accent)] px-6 text-[15px] font-medium text-[var(--accent-ink)] ring-1 ring-inset ring-[var(--accent-vis-ring)] transition duration-200 hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-vis)] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0a0a0a]"
    >
      <Icon name="whatsapp" size={17} />
      {children}
    </a>
  )
}

/**
 * PIN as one box per digit, as many boxes as the event's PIN has. One real input
 * lies over the boxes (paste, SMS autofill and the numeric keypad all work);
 * the boxes only draw it. Wrong PIN: the boxes shake once and clear.
 */
function PinBoxes({ value, length, wrong, shake, label, onChange }: { value: string; length: number; wrong: boolean; shake: number; label: string; onChange: (v: string) => void }) {
  const reduce = useReducedMotion()
  const [focused, setFocused] = useState(false)
  // Shake on each wrong PIN without remounting: a remount would rebuild the focused input
  // (closing the phone keyboard) and, with initial={false}, skip the keyframes entirely.
  const [scope, animate] = useAnimate<HTMLDivElement>()
  useEffect(() => {
    if (!shake || reduce || !scope.current) return
    animate(scope.current, { x: [0, -10, 9, -6, 4, 0] }, { duration: 0.42, ease: EASE })
  }, [shake, reduce, animate, scope])
  return (
    <div ref={scope} className="relative">
      <div className="flex justify-center gap-2 sm:gap-2.5" aria-hidden="true">
        {Array.from({ length }, (_, i) => {
          const ch = value[i]
          const current = focused && (i === value.length || (i === length - 1 && value.length === length))
          return (
            <span
              key={i}
              className={`flex h-14 w-11 items-center justify-center rounded-[12px] border bg-[#111111] font-display text-[26px] tabular-nums transition-colors duration-200 sm:w-12 ${
                wrong ? 'border-amber-400/70' : current ? 'border-[var(--accent-vis)] ring-2 ring-[var(--accent-vis-ring)]' : ch ? 'border-ink/30' : 'border-ink/12'
              }`}
            >
              {ch ? '•' : ''}
            </span>
          )
        })}
      </div>
      <input
        value={value}
        onChange={e => onChange(e.target.value.replace(/\D/g, '').slice(0, length))}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={length}
        autoFocus
        required
        aria-label={label}
        aria-invalid={wrong}
        aria-describedby="pin-hint"
        className="absolute inset-0 h-full w-full cursor-text rounded-[12px] bg-transparent text-transparent caret-transparent opacity-0 focus:outline-none"
      />
    </div>
  )
}

/** "Your photos are ready." with the last word in the studio colour, italic. */
function ReadyHeadline({ text }: { text: string }) {
  const i = text.trim().lastIndexOf(' ')
  const head = i > 0 ? text.slice(0, i + 1) : ''
  const last = (i > 0 ? text.slice(i + 1) : text).replace(/\.$/, '')
  return (
    <h1 className="text-balance font-display text-[32px] font-normal leading-[1.08] tracking-[-0.01em] md:text-[40px]">
      {head}
      <em className="text-[var(--accent-vis-text)]">{last}.</em>
    </h1>
  )
}

export function Gate({ studio, event, cover, count, defaultName, graceDays, onEnter, onLang }: { studio: Studio; event: StudioEvent; cover?: Proof; count: number; defaultName: string; graceDays: number; onEnter: (pin: string | undefined, name: string) => PinCheck | Promise<PinCheck>; onLang: (l: string) => void }) {
  const t = useT(gateCopy)
  const p = useT(pinCopy)
  const lang = useLang()
  const [pin, setPin] = useState('')
  const [name, setName] = useState(defaultName)
  const [problem, setProblem] = useState('')
  const [busy, setBusy] = useState(false)
  const [shake, setShake] = useState(0)
  const canChoose = event.status === 'open'
  const wrong = !!problem
  const pinLength = event.pin?.length ?? 0

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    void Promise.resolve(onEnter(event.pin ? pin : undefined, name))
      .then(r => {
        setProblem(pinMessage(r, p))
        // Only a wrong PIN is cleared; after a network problem the same PIN is tried again.
        if (!r.ok && r.why === 'wrong') {
          setPin('')
          setShake(n => n + 1)
        }
      })
      .finally(() => setBusy(false))
  }

  return (
    <Stage className="flex flex-col">
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease: EASE }} className="mx-auto flex w-full max-w-md flex-1 flex-col px-5 pb-10 pt-8 sm:pt-12">
        <div className="flex flex-col items-center gap-3 text-center">
          <StudioMark studio={studio} size={52} className="rounded-full" />
          <p className="font-display text-[18px] leading-tight">{studio.name}</p>
        </div>

        {cover && (
          <div className="relative mx-auto mt-7 w-full max-w-[320px] overflow-hidden rounded-[20px] border border-ink/10 bg-[#111111]" style={{ aspectRatio: '4 / 5' }}>
            <ProofImg proof={cover} size="full" className="h-full w-full object-cover" />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[rgba(0,0,0,0.6)] via-transparent to-transparent" />
            <span className="absolute bottom-3 left-3 inline-flex h-8 items-center gap-1.5 rounded-full bg-[rgba(10,10,10,0.6)] px-3 text-[12.5px] font-medium tabular-nums text-[#fff] backdrop-blur">
              <Icon name="image" size={13} />
              {count} {t.photos}
            </span>
          </div>
        )}

        <div className="mt-8 text-center">
          <ReadyHeadline text={t.welcome} />
          <p className="mt-3 text-[16px] text-ink/80">{event.title}</p>
          <p className="mt-1 text-[14px] text-ink/55">
            {formatDate(event.date, lang)}
            {canChoose && event.deadline && (
              <>
                {' · '}
                {t.chooseBy} {formatDate(event.deadline, lang, { day: 'numeric', month: 'short' })}
              </>
            )}
          </p>
          {graceDays > 0 && <p className="mt-2 text-[12.5px] text-amber-300">{t.graceNote}</p>}
        </div>

        <form onSubmit={submit} className="mt-8 space-y-6">
          {event.pin && (
            <div>
              <p className="mb-3 text-center text-[11px] font-medium uppercase tracking-[0.2em] text-ink/55">{fill(t.pinLabel, { n: pinLength })}</p>
              <PinBoxes
                value={pin}
                length={pinLength}
                wrong={wrong}
                shake={shake}
                label={fill(t.pinLabel, { n: pinLength })}
                onChange={v => {
                  setPin(v)
                  setProblem('')
                }}
              />
              <p id="pin-hint" className={`mt-3 text-center text-[13px] ${wrong ? 'text-amber-300' : 'text-ink/50'}`} role={wrong ? 'alert' : undefined}>
                {problem || t.pinHint}
              </p>
            </div>
          )}
          {canChoose && (
            <label className="block">
              <span className="text-[13px] font-medium text-ink/80">{t.whoLabel}</span>
              <input
                value={name}
                onChange={e => setName(e.target.value)}
                placeholder={t.whoPlaceholder}
                maxLength={40}
                autoComplete="given-name"
                className="mt-2 block h-12 w-full rounded-[12px] border border-ink/12 bg-[#111111] px-4 text-[16px] placeholder:text-ink/35 focus:border-[var(--accent-vis)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-vis-ring)]"
              />
              <span className="mt-1.5 block text-[12.5px] text-ink/45">{t.whoHint}</span>
            </label>
          )}
          {!event.pin && problem && (
            <p className="text-center text-[13px] text-amber-300" role="alert">
              {problem}
            </p>
          )}
          <AccentButton type="submit" icon="arrowRight" className="w-full" disabled={busy || (!!event.pin && pin.length < pinLength)}>
            {t.enter}
          </AccentButton>
        </form>
      </motion.div>
    </Stage>
  )
}
