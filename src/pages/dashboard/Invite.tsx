import { useMemo } from 'react'
import { InviteBuilder } from '../../components/InviteBuilder'
import { useT } from '../../lib/i18n'
import { useMyOrder, useStore, type Order } from '../../lib/store'
import { useTitle } from '../../lib/ui'
import { defaultThemeFor, premiumUnlocked, splitCouple, type InviteDraft } from '../../lib/invite'
import { PageIntro } from './shared'

const copy = {
  eyebrow: { en: 'Your e-invite', ta: 'மின் அழைப்பிதழ்' },
  title: { en: 'Make your wedding invite', ta: 'திருமண அழைப்பிதழை உருவாக்குங்கள்' },
  titleBirthday: { en: 'Make your birthday invite', ta: 'பிறந்தநாள் அழைப்பிதழை உருவாக்குங்கள்' },
  leadBirthday: {
    en: 'Fill in the name, age, day and venue, pick a design and send the link on WhatsApp. Guests get a countdown, the map, directions and an RSVP button. Two birthday designs are free.',
    ta: 'பெயர், வயது, நாள், இடம் சேர்த்து, வடிவம் தேர்ந்து, வாட்ஸ்அப்பில் அனுப்புங்கள். இரண்டு வடிவங்கள் இலவசம்.',
  },
  lead: {
    en: 'Fill in the names, day and venue, pick a design and send the link on WhatsApp. Guests get a countdown, the map, directions and an RSVP button. The default designs are free.',
    ta: 'பெயர், நாள், மண்டபம் சேர்த்து, வடிவம் தேர்ந்து, வாட்ஸ்அப்பில் அனுப்புங்கள். இயல்பு வடிவங்கள் இலவசம்.',
  },
  ask: { en: 'Ask the studio to add it', ta: 'ஸ்டுடியோவிடம் கேளுங்கள்' },
}

export default function DashInvite() {
  useTitle({ en: 'E-invite', ta: 'மின் அழைப்பிதழ்' })
  const order = useMyOrder()
  if (!order) return null
  return <InviteInner order={order} />
}

function InviteInner({ order }: { order: Order }) {
  const t = useT(copy)
  const wa = useStore(s => s.cms.studio.whatsapp).replace(/\D/g, '')
  const premium = premiumUnlocked(order.cart.items)

  // Prefill from the order; the couple's own draft on this device wins once they type.
  // A birthday order starts on a birthday design with the one name; everything else on a wedding design.
  const birthday = order.eventType === 'birthday'
  const initial = useMemo<Partial<InviteDraft>>(() => {
    const [bride, groom] = birthday ? [order.client.name.trim(), ''] : splitCouple(order.client.name)
    return {
      brideEn: bride,
      groomEn: groom,
      date: order.date,
      time: order.time,
      venue: order.venueName,
      address: order.venueAddress,
      pin: order.venueCoords ? `${order.venueCoords.lat}, ${order.venueCoords.lng}` : '',
      phone: order.client.contact,
      theme: defaultThemeFor(order.eventType, premium),
    }
  }, [order, premium, birthday])

  const ask = encodeURIComponent(`Hi! Please add the premium e-invite with caricature to my order ${order.id}.`)

  return (
    <div>
      <PageIntro eyebrow={t.eyebrow} title={birthday ? t.titleBirthday : t.title} lead={birthday ? t.leadBirthday : t.lead} />
      <InviteBuilder initial={initial} premium={premium} storageKey={order.id} unlock={{ label: t.ask, href: `https://wa.me/${wa}?text=${ask}` }} />
    </div>
  )
}
