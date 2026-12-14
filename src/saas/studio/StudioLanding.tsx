import { useSeo, useTitle } from '../../lib/ui'
import { useTheme } from '../../lib/theme'
import { PRODUCT } from '@/saas/brand/index'
import { EndCard } from './landing/EndCard'
import { Header } from './landing/Header'
import { useHashScroll } from './landing/motion'
import { Pricing } from './landing/Pricing'
import { ToolList } from './landing/ToolList'

/**
 * The product's front door: what a signed-out visitor sees on /studio
 * (StudioLayout shows it instead of sending them to sign-in).
 *
 * One layout in both themes (light by default): the numbered tool list with a
 * pinned dark stage (films 4 and 5), pricing and the end card. Dark is the same
 * page in dark colours. Only what the `paid` branch does: Select, Poses,
 * Files & Backup and Events & progress. Prices come from the plans the TTC
 * admin sets. Parts live in ./landing.
 */

const title = { en: PRODUCT.full, ta: PRODUCT.full }
const seo = {
  en: 'Photo choosing, RAW-free proofs, pose lists, drive search and event progress for working photographers, under your own logo.',
  ta: 'புகைப்படக் கலைஞர்களுக்கு: படத் தேர்வு, போஸ் பட்டியல், டிரைவ் தேடல், நிகழ்வு முன்னேற்றம், உங்கள் லோகோவின் கீழ்.',
}

export default function StudioLanding() {
  useTitle(title)
  useSeo(seo)
  useHashScroll()
  const { dark } = useTheme()
  return (
    <div className={`min-h-[100svh] font-sans ${dark ? 'bg-[#070707] text-[#f2f2f2]' : 'bg-white text-[#0a0a0a]'}`}>
      <Header dark={dark} />
      <ToolList dark={dark} />
      <Pricing dark={dark} />
      <EndCard dark={dark} />
    </div>
  )
}
