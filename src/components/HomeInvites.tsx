import { motion, useReducedMotion } from 'motion/react'
import { ThemeThumb } from '../pages/invite/Invite'
import { THEME_META, type InviteTheme } from '../lib/invite'
import { useLang } from '../lib/i18n'

/*
 * Three invitation designs fanned like a hand of cards, for the home page's
 * e-invitations section. Its own file so the home page loads the invitation
 * designs lazily, only when the section scrolls near.
 */

const THEMES: InviteTheme[] = ['kovil', 'bloom', 'palace']

export default function HomeInvites() {
  const lang = useLang()
  const reduce = useReducedMotion()
  return (
    <div className="relative mx-auto flex w-full max-w-md items-end justify-center">
      {THEMES.map((k, i) => (
        <motion.div
          key={k}
          className="relative w-[36%] shrink-0 overflow-hidden rounded-[18px] shadow-[0_30px_60px_-24px_rgba(0,0,0,0.7)] ring-1 ring-white/15"
          style={{ marginInline: '-3%', zIndex: i === 1 ? 2 : 1 }}
          initial={reduce ? { opacity: 0, rotate: (i - 1) * 7, y: i === 1 ? -18 : 6 } : { opacity: 0, rotate: 0, x: `${(1 - i) * 94}%`, y: 120, scale: 0.9 }}
          whileInView={{ opacity: 1, rotate: (i - 1) * 7, x: '0%', y: i === 1 ? -18 : 6, scale: 1 }}
          viewport={{ once: true, margin: '-15% 0px' }}
          transition={reduce ? { duration: 0.5 } : { delay: [0, 0.32, 0.16][i], type: 'spring', stiffness: 80, damping: 15, opacity: { delay: [0, 0.32, 0.16][i], duration: 0.3 } }}
        >
          <ThemeThumb theme={k} initials="N & V" className="aspect-[9/16] w-full" />
          <span className="sr-only">{THEME_META[k].name[lang]}</span>
        </motion.div>
      ))}
    </div>
  )
}
