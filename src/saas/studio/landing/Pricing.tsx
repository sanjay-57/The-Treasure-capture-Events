import { Link } from 'react-router'
import { motion } from 'motion/react'
import { Icon } from '../../../components/Icon'
import { useStudioStore } from '../../store'
import { planTotal } from '../../types'
import { EASE, rupees } from './motion'

/**
 * "Simple monthly pricing." Three cards from the plans the TTC admin sets
 * (useStudioStore.plans). The best-value card (lowest monthly price) is black
 * with the only crimson button; savings are computed against the 1-month plan.
 */
export function Pricing({ dark }: { dark: boolean }) {
  const plans = useStudioStore(s => s.plans)
  if (!plans.length) return null
  const best = plans.reduce((a, b) => (b.pricePerMonth < a.pricePerMonth ? b : a), plans[0])
  const monthly = plans.find(p => p.months === 1) ?? plans.reduce((a, b) => (b.pricePerMonth > a.pricePerMonth ? b : a), plans[0])

  return (
    <section id="pricing" aria-labelledby="pricing-title" className="mx-auto max-w-[1760px] scroll-mt-28 px-5 py-20 sm:px-8 lg:py-28 xl:px-[6.25vw]">
      <p className={`flex items-center gap-3 text-[11px] font-medium tracking-[0.3em] lg:text-[12px] ${dark ? 'text-[#ec2a4e]' : 'text-[#c80e2d]'}`}>
        <span aria-hidden="true" className="h-px w-6 bg-current" />PRICING
      </p>
      <h2 id="pricing-title" className="mt-4 font-display text-[30px] font-normal leading-[1.15] tracking-[-0.01em] lg:text-[clamp(34px,2.6vw,50px)]">
        Simple monthly <em className={dark ? 'text-[#ec2a4e]' : 'text-[#c80e2d]'}>pricing.</em>
      </h2>
      <div className="mt-10 grid gap-4 md:grid-cols-3 lg:gap-5">
        {plans.map((p, i) => {
          const isBest = p.key === best.key
          const saving = (monthly.pricePerMonth - p.pricePerMonth) * p.months
          const card = isBest
            ? 'bg-[#0a0a0a] text-white border-[#0a0a0a]' + (dark ? ' shadow-[0_0_0_1px_#c80e2d,0_0_70px_-24px_rgba(200,14,45,0.7)]' : '')
            : dark
              ? 'bg-[#111111] border-[#1c1c1c] text-[#f2f2f2]'
              : 'bg-white border-[#ececec] text-[#0a0a0a]'
          const soft = isBest || dark ? 'text-white/60' : 'text-[#0a0a0a]/60'
          return (
            <motion.article
              key={p.key}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.3 }}
              transition={{ duration: 0.7, ease: EASE, delay: i * 0.08 }}
              className={`relative flex flex-col rounded-[24px] border p-6 xl:p-8 ${card} ${isBest ? 'order-first md:order-none' : ''}`}
            >
              <div className="flex items-center justify-between gap-3">
                <p className="text-[15px] font-medium">{p.name}</p>
                {isBest && <span className="rounded-full bg-[#c80e2d] px-2.5 py-1 text-[10.5px] font-medium tracking-[0.18em] text-white">BEST VALUE</span>}
              </div>
              <p className="mt-6 font-display text-[48px] leading-none tabular-nums xl:text-[60px]">{rupees(p.pricePerMonth)}</p>
              <p className={`mt-2 text-[14px] ${soft}`}>per month</p>
              <div className={`mt-6 border-t pt-4 text-[14px] leading-[1.7] ${isBest || dark ? 'border-white/10' : 'border-[#ececec]'}`}>
                <p><span className="font-medium tabular-nums">{rupees(planTotal(p))}</span> <span className={soft}>for {p.months} {p.months === 1 ? 'month' : 'months'}</span></p>
                <p className={saving > 0 ? (isBest ? 'text-[#ec2a4e]' : dark ? 'text-[#ec2a4e]' : 'text-[#c80e2d]') : soft}>
                  {saving > 0 ? `You save ${rupees(saving)} against monthly` : 'Pay month by month'}
                </p>
              </div>
              <Link
                to="/studio/login"
                className={`mt-8 flex h-12 items-center justify-center gap-2 rounded-xl text-[15px] font-medium transition-colors duration-200 ${
                  isBest
                    ? 'bg-[#c80e2d] text-white hover:bg-[#e0193f] active:bg-[#8e0a21]'
                    : dark
                      ? 'border border-[#2a2a2a] text-[#f2f2f2] hover:border-[#3a3a3a]'
                      : 'border border-[#0a0a0a]/15 text-[#0a0a0a] hover:border-[#0a0a0a]/40'
                }`}
              >
                {isBest ? <>Start now <Icon name="arrowRight" size={16} /></> : `Choose ${p.months === 1 ? '1 month' : `${p.months} months`}`}
              </Link>
            </motion.article>
          )
        })}
      </div>
      <p className={`mt-6 max-w-2xl text-[14px] leading-[1.6] ${dark ? 'text-[#8a8a8a]' : 'text-[#0a0a0a]/55'}`}>
        Pay by UPI or bank transfer. Your studio switches on when we confirm your payment.
      </p>
    </section>
  )
}
