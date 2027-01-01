import type { LucideIcon } from 'lucide-react'
import { ShoppingBag, Vote } from 'lucide-react'
import { Suspense, lazy } from 'react'
import { Link } from 'react-router-dom'
import { SkeletonText } from '../components/ui/States'
import { useSiteContact } from '../lib/siteContact'

const Voting = lazy(() => import('./Voting'))

function ComingSoon({ icon: Icon, name, text }: { icon: LucideIcon; name: string; text: string }) {
  return (
    <section className="mx-auto flex min-h-[60vh] max-w-lg flex-col items-center justify-center px-6 py-10 text-center">
      <span className="flex h-24 w-24 items-center justify-center rounded-[28px] bg-link/10 text-link">
        <Icon size={44} aria-hidden />
      </span>
      <p className="mt-6 text-lg font-semibold text-link">{name}</p>
      <h1 className="mt-1 text-4xl font-bold text-heading sm:text-5xl">Coming soon</h1>
      <p className="mt-4 text-lg text-fg-muted">{text}</p>
      <Link to="/publications" className="btn-maroon mt-8">
        See the latest posts
      </Link>
    </section>
  )
}

/** The voting page, once a Super admin opens it in Details. */
export function VotingPage() {
  const { voting_live: live } = useSiteContact()
  if (live === undefined)
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <SkeletonText lines={6} />
      </div>
    )
  if (live)
    return (
      <Suspense fallback={null}>
        <Voting />
      </Suspense>
    )
  return <ComingSoon icon={Vote} name="Voting" text="You will choose your BASSA and department leaders here. We will post in Info when voting opens." />
}

export function MarketPage() {
  return <ComingSoon icon={ShoppingBag} name="Market" text="Buy from and sell to other students here. Until then, you can share what you sell with a Business post in Info." />
}
