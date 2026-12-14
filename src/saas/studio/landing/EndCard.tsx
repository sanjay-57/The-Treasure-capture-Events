import { Link } from 'react-router'
import { Icon } from '../../../components/Icon'
import { ShotcutLogo } from '@/saas/brand/index'
import { CONTACT_HREF, CONTACT_LABEL, CONTACT_NUMBER } from './contact'

/** The closing logo card: board lockup, tagline, contact and sign in. White on light, black on dark. */
export function EndCard({ dark }: { dark: boolean }) {
  const soft = dark ? 'text-[#8a8a8a]' : 'text-[#0a0a0a]/55'
  const ink = dark ? 'text-[#f2f2f2]' : 'text-[#0a0a0a]'
  return (
    <footer id="contact" className={`scroll-mt-28 border-t ${dark ? 'border-[#181818] bg-[#070707]' : 'border-[#ececec] bg-white'}`}>
      <div className="mx-auto flex max-w-[1760px] flex-col items-center px-5 pb-28 pt-20 text-center sm:px-8 md:pb-20 lg:pt-28 xl:px-[6.25vw]">
        <ShotcutLogo variant="board" tone={dark ? 'black' : 'white'} tagline animate className="w-[min(620px,88vw)]" />
        <a
          href={CONTACT_HREF}
          target="_blank"
          rel="noreferrer"
          className={`mt-10 inline-flex h-11 items-center gap-2 rounded-full border px-5 text-[15px] transition-colors duration-200 ${ink} ${dark ? 'border-[#2a2a2a] hover:border-[#4a4a4a]' : 'border-[#0a0a0a]/15 hover:border-[#0a0a0a]/40'}`}
        >
          <Icon name="whatsapp" size={16} />
          {CONTACT_LABEL} <span className={`tabular-nums ${soft}`}>{CONTACT_NUMBER}</span>
        </a>
        <p className={`mt-6 text-[13px] ${soft}`}>
          Already have a studio?{' '}
          <Link to="/studio/login" className={`underline decoration-1 underline-offset-4 ${ink}`}>Sign in</Link>
        </p>
      </div>
    </footer>
  )
}
