import { useEffect, useState, type MouseEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { useLenis } from 'lenis/react'
import { AnimatePresence, motion } from 'motion/react'
import { Icon } from '../../../components/Icon'
import { ShotcutLogo, ThemeSwitch } from '@/saas/brand/index'
import { CONTACT_HREF, CONTACT_LABEL } from './contact'
import { EASE, scrollToId } from './motion'

/**
 * Header for both themes and the tool pages. Tools · Pricing · Contact us ·
 * Sign in · Start now. Tools and Pricing scroll on /studio; from a tool page
 * they go to /studio#tools and the landing scrolls to the hash on arrival.
 * Contact us opens the Shotcut support WhatsApp.
 */
export function Header({ dark }: { dark: boolean }) {
  const lenis = useLenis()
  const navigate = useNavigate()
  const [menu, setMenu] = useState(false)
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 240)
    on()
    window.addEventListener('scroll', on, { passive: true })
    return () => window.removeEventListener('scroll', on)
  }, [])

  const go = (id: string) => (e: MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault()
    setMenu(false)
    if (!scrollToId(id, lenis)) navigate(`/studio#${id}`)
  }

  const muted = dark ? 'text-[#9a9a9a] hover:text-white' : 'text-[#0a0a0a]/60 hover:text-[#0a0a0a]'
  const links = [
    { id: 'tools', label: 'Tools' },
    { id: 'pricing', label: 'Pricing' },
  ]

  return (
    <>
      <header className={`sticky top-0 z-40 border-b backdrop-blur-md ${dark ? 'border-[#181818] bg-[#070707]/90' : 'border-[#ececec] bg-white/90'}`}>
        <nav aria-label="Main" className="mx-auto flex h-[76px] max-w-[1760px] items-center gap-4 px-5 sm:px-8 lg:h-[100px] xl:px-[6.25vw]">
          <Link to="/studio" aria-label="Shotcut home" className="shrink-0 rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c80e2d]">
            <ShotcutLogo
              variant="header"
              tone={dark ? 'black' : 'white'}
              className="[&>svg]:h-[55px] lg:[&>svg]:h-[66px] [&>span:first-of-type]:h-10 lg:[&>span:first-of-type]:h-12 [&>span:last-child]:text-[11.5px] lg:[&>span:last-child]:text-[13px]"
            />
          </Link>
          <ul className="ml-auto hidden items-center gap-9 text-[15px] md:flex xl:text-[16px]">
            {links.map(l => (
              <li key={l.id}>
                <a href={`/studio#${l.id}`} onClick={go(l.id)} className={`transition-colors duration-200 ${muted}`}>{l.label}</a>
              </li>
            ))}
            <li><a href={CONTACT_HREF} target="_blank" rel="noreferrer" className={`transition-colors duration-200 ${muted}`}>{CONTACT_LABEL}</a></li>
            <li><Link to="/studio/login" className={`transition-colors duration-200 ${muted}`}>Sign in</Link></li>
          </ul>
          <ThemeSwitch className="ml-auto md:ml-2" />
          <Link to="/studio/login" className="hidden h-11 items-center gap-2 rounded-full bg-[#c80e2d] px-5 text-[15px] font-medium text-white transition-colors duration-200 hover:bg-[#e0193f] active:bg-[#8e0a21] md:inline-flex">
            Start now <Icon name="arrowRight" size={16} />
          </Link>
          <button
            type="button"
            onClick={() => setMenu(m => !m)}
            aria-expanded={menu}
            aria-label={menu ? 'Close menu' : 'Open menu'}
            className={`flex h-11 w-11 items-center justify-center rounded-full md:hidden ${dark ? 'text-[#f2f2f2]' : 'text-[#0a0a0a]'}`}
          >
            <Icon name={menu ? 'x' : 'menu'} size={22} />
          </button>
        </nav>
        <AnimatePresence initial={false}>
          {menu && (
            <motion.ul
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.45, ease: EASE }}
              className={`overflow-hidden px-5 text-[18px] md:hidden ${dark ? 'text-[#f2f2f2]' : 'text-[#0a0a0a]'}`}
            >
              {links.map(l => (
                <li key={l.id} className={`border-t ${dark ? 'border-[#181818]' : 'border-[#ececec]'}`}>
                  <a href={`/studio#${l.id}`} onClick={go(l.id)} className="flex h-14 items-center">{l.label}</a>
                </li>
              ))}
              <li className={`border-t ${dark ? 'border-[#181818]' : 'border-[#ececec]'}`}>
                <a href={CONTACT_HREF} target="_blank" rel="noreferrer" onClick={() => setMenu(false)} className="flex h-14 items-center">{CONTACT_LABEL}</a>
              </li>
              <li className={`border-t ${dark ? 'border-[#181818]' : 'border-[#ececec]'}`}>
                <Link to="/studio/login" className="flex h-14 items-center">Sign in</Link>
              </li>
            </motion.ul>
          )}
        </AnimatePresence>
      </header>

      {/* Phones: Start now pins to the bottom after the first scroll. */}
      <AnimatePresence>
        {scrolled && (
          <motion.div
            initial={{ y: '120%' }}
            animate={{ y: 0 }}
            exit={{ y: '120%' }}
            transition={{ duration: 0.45, ease: EASE }}
            className={`fixed inset-x-0 bottom-0 z-40 border-t px-5 pb-[max(12px,env(safe-area-inset-bottom))] pt-3 md:hidden ${dark ? 'border-[#181818] bg-[#070707]/95' : 'border-[#ececec] bg-white/95'}`}
          >
            <Link to="/studio/login" className="flex h-12 items-center justify-center gap-2 rounded-full bg-[#c80e2d] text-[16px] font-medium text-white active:bg-[#8e0a21]">
              Start now <Icon name="arrowRight" size={16} />
            </Link>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
