import { ChevronDown, ExternalLink, HelpCircle } from 'lucide-react'
import { useState } from 'react'
import { ICON } from '../../lib/icons'

interface FaqItem {
  id: string
  category: 'Sign-In & M365' | 'Admission & Clearance' | 'Fees & Payments' | 'Hostel' | 'Course Registration' | 'Help & Safety'
  question: string
  answer: string
  steps?: string[]
}

const PORTAL_FAQS: FaqItem[] = [
  {
    id: 'portal-url',
    category: 'Sign-In & M365',
    question: 'What is the official UAT Student Portal address and how do I log in?',
    answer:
      'Go to https://my.uat.edu.ng and click "Portal Login". Undergraduate students can sign in with their UAT Microsoft 365 account (username@student.uat.edu.ng) and Microsoft Authenticator, or temporarily using Student ID + Date of Birth on the login page (note: ICT is phasing out Student ID + DOB in favour of Microsoft 365 + Authenticator).',
    steps: [
      'Open https://my.uat.edu.ng and tap Portal Login.',
      'Choose "Sign in with Microsoft 365" and enter your first.last@student.uat.edu.ng email and password.',
      'Approve the two-digit number match inside the Microsoft Authenticator app on your phone.',
    ],
  },
  {
    id: 'authenticator-setup',
    category: 'Sign-In & M365',
    question: 'How do I set up Microsoft Authenticator for the first time?',
    answer:
      'Once your admission clearance is approved, UAT sends your @student.uat.edu.ng email and temporary password by SMS and email. Set up Authenticator immediately so you are not locked out next semester.',
    steps: [
      'Install "Microsoft Authenticator" (by Microsoft) from Google Play Store or Apple App Store.',
      'On a laptop or second screen, go to https://office.com and sign in with your @student.uat.edu.ng email and temporary password.',
      'Change your temporary password to a strong private password you only use for UAT.',
      'When prompted, open Authenticator, tap "+" -> Work or school account, and scan the QR code.',
      'Enter the two-digit number shown on screen into Authenticator to finish.',
      'Add a backup phone number at https://aka.ms/mysecurityinfo in case you change or lose your phone.',
    ],
  },
  {
    id: 'lost-phone-password',
    category: 'Sign-In & M365',
    question: 'What if I forget my password, change my phone, or lose my phone?',
    answer:
      'How to recover access depends on whether you still have your old phone or backup number:',
    steps: [
      'Forgot password: Click "Forgot my password" on the Microsoft sign-in page and verify with Authenticator or your backup phone.',
      'Changing phones (old phone still works): Sign in at https://aka.ms/mysecurityinfo, add Authenticator on the new phone, then remove the old one.',
      'Lost or stolen phone: Sign in using your SMS backup method and re-register Authenticator. If you did not add a backup, visit the ICT Directorate in person with your Student ID.',
    ],
  },
  {
    id: 'fresh-student-journey',
    category: 'Admission & Clearance',
    question: 'What are the 7 stages for newly admitted students on my.uat.edu.ng?',
    answer:
      'Every stage on my.uat.edu.ng unlocks the next in strict order—the portal will not let you skip ahead:',
    steps: [
      '1. Accept Admission: Accept your offer on JAMB CAPS first, then click "Undergraduate Acceptance" or "Admission Checker" on my.uat.edu.ng, pay the acceptance fee, and receive your e-PIN (UAT/ADM/YY/xxxx). Your initial clearance password is your phone number.',
      '2. Clearance Data: Sign in to Clearance with your e-PIN and fill out Personal data, Primary school, O\'level results, Parent/guardian, JAMB subjects, JAMB documents (result slip + admission letter), and Passport photo, then click Confirm Detail.',
      '3. Approval & Student ID: Once admissions officers approve your data (fix any flagged mismatches with JAMB first if Rejected), you receive your Student ID (UATYY/FF/DD/####) and Microsoft 365 login.',
      '4. Clearance Fees: Pay tuition, faculty lab fee (if required), certificate verification, court affidavit, student health insurance, and (for Direct Entry) handbook/ID/matriculation fee in order, then print your clearance documents.',
      '5. First Portal Sign-In & Faculty Clearance: Log in to the Student Portal, link your Admission Number (UAT/ADM/...), confirm your school/O\'level/photo/NIN, and visit your Faculty Officer in person for physical clearance (the portal stays locked until marked cleared).',
      '6. Hostel (Optional): Apply, pick an available bed space, pay, and print your allocation slip.',
      '7. Course Registration: Register core and elective courses, submit for Level Adviser / HOD approval, and print your Course Form.',
    ],
  },
  {
    id: 'admission-in-progress',
    category: 'Admission & Clearance',
    question: 'Why does the portal say "Admission in progress" or why was my clearance rejected?',
    answer:
      '"Admission in progress" means your JAMB admission record has not been uploaded to the UAT portal yet—do not pay anyone else; simply check back later. The #1 reason clearance gets rejected is names or details not matching your JAMB records; fix the flagged item and click "Confirm Detail" again.',
  },
  {
    id: 'which-fees-unlock-reg',
    category: 'Fees & Payments',
    question: 'Which fees must be paid before the portal lets me register courses?',
    answer:
      'In the Payments menu, all green required fees for the current session must be paid before Course Registration opens. If one is missing, the portal displays a message telling you which fee is pending:',
    steps: [
      'Tuition (school) fees for the session',
      'Student health insurance',
      'Laboratory fee (required for Basic & Applied Sciences and Agriculture)',
      'SUG dues',
      'Faculty dues (BASSA)',
      'Departmental dues',
      'Note: Optional or situational items like GST fee, Entrepreneurship fee, Late registration, or Lost ID card also appear under Payments when applicable.',
    ],
  },
  {
    id: 'failed-payment',
    category: 'Fees & Payments',
    question: 'My bank debited my account, but the portal still says "Unpaid". What should I do?',
    answer:
      'Do NOT pay a second time—duplicate payments are not refunded automatically. First allow browser pop-ups for my.uat.edu.ng and keep the payment window open until it redirects back to the portal.',
    steps: [
      'Wait a few minutes (especially for bank transfers) for confirmation to clear.',
      'Open "Failed Transaction" on the portal and enter your payment reference to re-query it.',
      'If it still shows unpaid after 24 hours, submit a ticket in Student Portal -> Complain Form (or email my@uat.edu.ng) with your Student ID/e-PIN, payment reference, screenshot, and phone number.',
    ],
  },
  {
    id: 'hostel-apply',
    category: 'Hostel',
    question: 'How do I apply for hostel accommodation on the portal?',
    answer:
      'Bed spaces are limited and allocated strictly on a first-paid basis as soon as payments complete. You must have paid tuition for the session before applying.',
    steps: [
      'Open https://my.uat.edu.ng/hostel (or Student Portal -> Hostel).',
      'Sign in and confirm your eligibility (tuition paid and hostel window still open).',
      'Select a hostel and room with an available bed space.',
      'Complete payment in the secure window and wait to be returned to the portal.',
      'Print your Hostel Allocation Slip and present it to the hall porter when moving in.',
    ],
  },
  {
    id: 'course-registration',
    category: 'Course Registration',
    question: 'How do I register my courses and get my Exam Pass?',
    answer:
      'Once your profile, physical faculty clearance, and required session fees are cleared, open Student Portal -> Current Registration before the university deadline (late registration attracts an extra fee and Level Adviser extension).',
    steps: [
      'Add all compulsory core courses for your department and level first.',
      'Add departmental electives while staying within the minimum and maximum credit unit limits shown on screen.',
      'Double-check every course code and remove any wrong course before clicking "Complete Registration".',
      'Status becomes "Pending" until your Level Adviser / HOD approves it. (If you add/drop a course or submit an extra-unit request later, it returns to Pending for re-approval.)',
      'Once Approved, your courses sync automatically to https://lms.uat.edu.ng. Print your Course Registration Form, Exam Pass, GST Exam Pass (and Matriculation Oath for freshers).',
    ],
  },
  {
    id: 'parent-and-support',
    category: 'Help & Safety',
    question: 'Where can parents log in, and how do I avoid fraud or get ICT help?',
    answer:
      'Never pay school fees into any personal or staff bank account—pay ONLY through https://my.uat.edu.ng or a designated University bank account. Never share your password or Microsoft Authenticator code with anyone (even friends or "staff").',
    steps: [
      'Parents & Guardians: Sign in at https://my.uat.edu.ng/parent/ using your child\'s Student ID to view academic progress and pay fees.',
      'Help inside the portal: Open Student Portal -> Complain Form, select the exact unit, and track replies under "View Complain".',
      'Direct ICT contact: Email my@uat.edu.ng, call +234 (0) 703 343 1419, or visit the ICT Directorate (for academic issues see your Faculty Officer or Level Adviser). Always include your Student ID/e-PIN, payment reference, error screenshot, and phone number.',
    ],
  },
]

const CATEGORIES = [
  'All',
  'Sign-In & M365',
  'Admission & Clearance',
  'Fees & Payments',
  'Hostel',
  'Course Registration',
  'Help & Safety',
] as const

export default function PortalFaq() {
  const [selectedCat, setSelectedCat] = useState<(typeof CATEGORIES)[number]>('All')
  const [openId, setOpenId] = useState<string | null>(PORTAL_FAQS[0].id)

  const visibleFaqs =
    selectedCat === 'All' ? PORTAL_FAQS : PORTAL_FAQS.filter((item) => item.category === selectedCat)

  return (
    <section id="portal-faq" aria-labelledby="portal-faq-heading" className="px-4 py-12 sm:px-8 sm:py-16">
      <div className="mx-auto max-w-[1100px]">
        <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="eyebrow mb-2 flex items-center gap-1.5">
              <HelpCircle size={14} aria-hidden />
              Official my.uat.edu.ng Guide Summary
            </p>
            <h2 id="portal-faq-heading" className="text-3xl font-bold tracking-tight text-heading">
              How to Use the UAT Student Portal — FAQ
            </h2>
            <p className="mt-2 max-w-2xl text-fg-muted">
              Simple step-by-step answers based on the official UAT ICT Directorate Student Portal Orientation Guide.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <a
              href="https://my.uat.edu.ng"
              target="_blank"
              rel="noreferrer"
              className="btn-maroon px-4 py-2 text-xs sm:text-sm"
            >
              Open my.uat.edu.ng
              <ExternalLink size={14} aria-hidden />
            </a>
            <a
              href="https://my.uat.edu.ng/assets/uat/docs/UAT_Student_Portal_Guide.pdf"
              target="_blank"
              rel="noreferrer"
              className="btn-outline px-4 py-2 text-xs sm:text-sm"
            >
              Official PDF Guide
              <ExternalLink size={14} aria-hidden />
            </a>
          </div>
        </div>

        <div className="-mx-4 mb-6 no-scrollbar flex gap-2 overflow-x-auto md:flex-wrap px-4 pb-2" role="group" aria-label="Filter FAQ by topic">
          {CATEGORIES.map((cat) => {
            const active = selectedCat === cat
            return (
              <button
                key={cat}
                type="button"
                aria-pressed={active}
                onClick={() => setSelectedCat(cat)}
                className={`min-h-11 shrink-0 rounded-full px-4 text-xs font-semibold transition-colors sm:text-sm ${
                  active ? 'bg-uat-blue text-white' : 'bg-card text-fg shadow-sm ring-1 ring-line hover:bg-link/10'
                }`}
              >
                {cat}
              </button>
            )
          })}
        </div>

        <div className="space-y-3">
          {visibleFaqs.map((faq) => {
            const isOpen = openId === faq.id
            return (
              <article key={faq.id} className="card overflow-hidden border border-line p-0">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpenId(isOpen ? null : faq.id)}
                  className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition-colors hover:bg-canvas/70 sm:px-6"
                >
                  <div>
                    <span className="mb-1 block text-xs font-bold uppercase tracking-wider text-success">
                      {faq.category}
                    </span>
                    <span className="block text-base font-bold text-heading sm:text-lg">
                      {faq.question}
                    </span>
                  </div>
                  <ChevronDown
                    size={ICON.md}
                    className={`shrink-0 text-link transition-transform duration-200 ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                    aria-hidden
                  />
                </button>
                {isOpen && (
                  <div className="border-t border-line bg-canvas/40 px-5 py-4 text-sm leading-relaxed text-fg sm:px-6 sm:text-base">
                    <p>{faq.answer}</p>
                    {faq.steps && (
                      <ul className="mt-3 space-y-2 pl-1">
                        {faq.steps.map((step) => (
                          <li key={step} className="flex items-start gap-2.5 text-fg-muted">
                            <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-strong" aria-hidden />
                            <span>{step}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </article>
            )
          })}
        </div>
      </div>
    </section>
  )
}
