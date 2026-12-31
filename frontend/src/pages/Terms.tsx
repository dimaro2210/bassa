import { Scale, ShieldAlert, ShieldCheck } from 'lucide-react'
import { Link } from 'react-router-dom'
import PageHero from '../components/ui/PageHero'
import SectionHeading from '../components/ui/SectionHeading'
import { ICON } from '../lib/icons'
import { useSiteContact } from '../lib/siteContact'

const LAST_UPDATED = '30 December 2026'

const TERMS_SECTIONS = [
  {
    title: '1. Acceptance & Eligibility',
    points: [
      'The BASSA Faculty Hub serves students, alumni, lecturers, and administrators of the Faculty of Basic and Applied Sciences, University of Africa, Toru-Orua (UAT).',
      'By registering an account, casting a ballot, submitting an app or article, or using any portal tool, you agree to these Terms and our Privacy Notice.',
    ],
  },
  {
    title: '2. Accounts & Matriculation Authenticity',
    points: [
      'Student accounts must use your true full name, valid university matriculation number, and an active email address verified via OTP.',
      'Creating duplicate accounts, impersonating another student, or falsifying department/level records for voting or electoral advantage results in immediate suspension and disciplinary referral.',
      'You are responsible for keeping your password confidential and notifying BASSA Software Admins immediately if unauthorized access is suspected.',
    ],
  },
  {
    title: '3. Digital Elections & Nomination Fees',
    points: [
      'Each verified student account may cast only one ballot per eligible office; departmental offices are restricted to verified students of that department.',
      'Candidate nominations are subject to CGPA verification, character testimonial review, and screening decisions by the BASSA Electoral Commission.',
      'Nomination form payments (Paystack or verified Faculty bank transfer) are governed by Electoral Commission guidelines and are non-refundable once screening opens.',
    ],
  },
  {
    title: '4. Student Showcase & Third-Party Software Disclaimer',
    points: [
      'Applications, APKs, ZIP packages, and external links listed in BASSA Showcase are created and submitted independently by student developers.',
      'BASSA reviews submissions for basic safety and policy fit before listing, but provides no warranty regarding third-party software. Users download or install external files and APKs at their own discretion and risk.',
      'Uploading malware, spyware, pirated binaries, or deceptive links is strictly prohibited and will lead to permanent removal and account revocation.',
      'Builders retain intellectual property rights to their projects while granting BASSA a non-exclusive license to display icons, descriptions, and links on the Hub.',
    ],
  },
  {
    title: '5. Student Voice, Blog & Acceptable Use',
    points: [
      'Users must not post defamatory claims, hate speech, non-consensual private media, harassment, phishing links, or automated spam.',
      'Moderators and Creative Admins may reject, unpublish, or archive content that violates campus conduct, Nigerian law, or accuracy standards.',
    ],
  },
  {
    title: '6. Safety Reports & Emergency Limitations',
    points: [
      'The Safety Alert & Misconduct reporting channel routes reports confidentially to Alert Admins and Welfare officers.',
      'This portal is not an emergency 112 rescue service. If you are in immediate physical danger on campus, contact University Security, local law enforcement, or medical emergency responders immediately.',
      'Filing deliberately fabricated or malicious reports against students or staff is prohibited.',
    ],
  },
  {
    title: '7. Suspension, Availability & Governing Law',
    points: [
      'The platform is provided "as is" without guarantee of uninterrupted uptime during maintenance, hosting upgrades, or university network disruptions.',
      'BASSA Software Admins reserve the right to suspend or revoke accounts that breach security, attempt privilege escalation, or violate these Terms.',
      'These Terms are governed by the laws of the Federal Republic of Nigeria and applicable University of Africa, Toru-Orua student governance regulations.',
    ],
  },
]

export default function Terms() {
  const contact = useSiteContact()
  return (
    <>
      <PageHero
        title="Terms & Conditions"
        subtitle="Rules governing student accounts, online voting, app showcase downloads, and community conduct on BASSA."
        crumbs={[{ label: 'Terms & Conditions' }]}
      />

      <div className="mx-auto max-w-[1100px] space-y-12 px-4 py-12 sm:py-16">
        <section aria-labelledby="terms-summary" className="card flex flex-col gap-5 p-6 sm:flex-row sm:items-center sm:p-8">
          <span className="icon-disc h-16 w-16 shrink-0">
            <Scale size={ICON.xl} aria-hidden />
          </span>
          <div>
            <h2 id="terms-summary" className="text-2xl font-bold text-heading">
              Fair Use &amp; Campus Governance
            </h2>
            <p className="mt-1 max-w-prose text-base text-fg-muted">
              These Terms protect students, voters, creators, and faculty records across all BASSA digital services.
              Please also read our{' '}
              <Link to="/privacy" className="font-semibold text-link hover:underline">
                Privacy Notice
              </Link>
              .
            </p>
            <p className="mt-2 text-xs text-fg-muted">Last updated {LAST_UPDATED}.</p>
          </div>
        </section>

        <section aria-labelledby="terms-clauses" className="space-y-5">
          <SectionHeading id="terms-clauses" title="Portal Rules & Responsibilities" align="left" />
          <div className="grid gap-5 md:grid-cols-2">
            {TERMS_SECTIONS.map((sec) => (
              <article key={sec.title} className="card space-y-3 p-6">
                <h3 className="text-lg font-bold text-heading">{sec.title}</h3>
                <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-fg-muted">
                  {sec.points.map((pt) => (
                    <li key={pt}>{pt}</li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        </section>

        <section className="card grid gap-4 p-6 sm:grid-cols-2 sm:p-8">
          <div className="flex items-start gap-3">
            <ShieldAlert size={ICON.lg} className="mt-0.5 shrink-0 text-signal" aria-hidden />
            <div>
              <h3 className="font-bold text-heading">Report Abuse or Violations</h3>
              <p className="mt-1 text-sm text-fg-muted">
                Spot suspicious apps, election irregularities, or harmful conduct?{' '}
                <Link to="/alert" className="font-semibold text-link hover:underline">
                  Open Safety Alert
                </Link>
                .
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <ShieldCheck size={ICON.lg} className="mt-0.5 shrink-0 text-success" aria-hidden />
            <div>
              <h3 className="font-bold text-heading">Questions or Appeals</h3>
              <p className="mt-1 text-sm text-fg-muted">
                Contact BASSA administration{contact.email ? ' at ' : ''}
                <a href={`mailto:${contact.email}`} className="font-semibold text-link hover:underline">
                  {contact.email}
                </a>
                .
              </p>
            </div>
          </div>
        </section>
      </div>
    </>
  )
}
