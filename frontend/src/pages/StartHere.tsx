import type { LucideIcon } from 'lucide-react'
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Briefcase,
  Building2,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Download,
  FileText,
  Globe,
  Megaphone,
  PlayCircle,
  Presentation,
  ShieldAlert,
  UserRound,
} from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import DuesDisclaimer from '../components/ui/DuesDisclaimer'
import PageHero from '../components/ui/PageHero'
import { ScrollSection, TypewriterText } from '../components/ui/ScrollMotion'
import SectionHeading from '../components/ui/SectionHeading'
import { TikTokIcon, WhatsAppIcon } from '../components/ui/SocialIcons'
import { ICON } from '../lib/icons'
import { FACULTY_SOCIAL } from '../lib/social'
import { useStoredState } from '../lib/storage'

interface Step {
  id: string
  title: string
  text: string
  to: string
  action: string
  icon: LucideIcon
}

type PortalFormat = 'text' | 'slides' | 'video'

const downloadResources = [
  {
    title: 'Student Portal Guide Slides',
    format: 'PowerPoint (.pptx)',
    description: '5 visual slides walking through portal sign-in, course registration, and results.',
    href: '/docs/UAT_Student_Portal_Guide.pptx',
    filename: 'UAT_Student_Portal_Guide.pptx',
    icon: Presentation,
  },
  {
    title: 'IT / SIWES Defense Deck',
    format: 'PowerPoint (.pptx)',
    description: 'Slide outline, logbook tips, report structure, and sample panel Q&A for IT defense.',
    href: '/docs/UAT_IT_SIWES_Defense_Guide.pptx',
    filename: 'UAT_IT_SIWES_Defense_Guide.pptx',
    icon: Briefcase,
  },
  {
    title: 'First-Week & Portal Quick Sheet',
    format: 'PDF Document (.pdf)',
    description: 'Printable 2-page reference covering UAT matric codes, portal dues rules, and SIWES.',
    href: '/docs/UAT_First_Week_Quick_Guide.pdf',
    filename: 'UAT_First_Week_Quick_Guide.pdf',
    icon: FileText,
  },
  {
    title: 'BASSA Constitution',
    format: 'PDF Document (.pdf)',
    description: 'Official Faculty association constitution, student rights, and election guidelines.',
    href: '/docs/BASSA_Constitution.pdf',
    filename: 'BASSA_Constitution.pdf',
    icon: BookOpen,
  },
]

const portalTextLessons = [
  {
    step: '01',
    title: 'Activate & Sign In on my.uat.edu.ng',
    points: [
      'Open https://my.uat.edu.ng on a browser you control (avoid shared cafe logins).',
      'Sign in with your UAT admission / matric number (format: UAT26/03/DEPT/0000) and default password, then update your password immediately.',
      'Confirm your department code: 01 BCH, 02 BIO, 03 CHM, 04 CSC, 05 MTH, 06 MCB, 07 PHY.',
    ],
  },
  {
    step: '02',
    title: 'Pay Tuition & Faculty Dues ONLY via the University Portal',
    points: [
      'Generate your official invoice directly inside my.uat.edu.ng before making any bank transfer or card payment.',
      'Pay your Faculty Dues strictly through the official UAT portal payment invoice — never to any personal account.',
      'Download and print your verified receipt right after payment clears for faculty & departmental clearance.',
    ],
  },
  {
    step: '03',
    title: 'Complete Course Registration & Adviser Sign-off',
    points: [
      'Select the active session and semester under Course Registration.',
      'Cross-check core departmental courses, Faculty courses, and GST units against your handbook.',
      'Submit and print copies for your Level Adviser and HOD endorsement.',
    ],
  },
  {
    step: '04',
    title: 'Track Exam Clearance & Semester Results',
    points: [
      'Confirm exam docket / clearance status at least two weeks before tests.',
      'Check published results under Exam Results once approved by Senate.',
    ],
  },
]

const portalSlideDeck = [
  {
    slide: 'Slide 1 / 5',
    heading: 'Accessing the Official UAT Student Portal',
    summary: 'Always verify the URL reads https://my.uat.edu.ng before typing your matric number or password.',
    bullets: [
      'Use your Matric Number (e.g. UAT26/03/04/0001) or Jamb Reg No.',
      'Student email convention: firstname.surname@student.uat.edu.ng',
      'Upload a clear passport photograph on a neutral background.',
    ],
  },
  {
    slide: 'Slide 2 / 5',
    heading: 'Paying School Fees & Faculty Dues Safely',
    summary: 'Official Faculty policy: students must pay Faculty Dues ONLY on the University Portal.',
    bullets: [
      'Generate official RRR / portal invoice directly inside my.uat.edu.ng.',
      'Never hand cash or transfer Faculty Dues to unofficial accounts.',
      'Download your digital payment receipt immediately for screening.',
    ],
  },
  {
    slide: 'Slide 3 / 5',
    heading: 'Step-by-Step Course Registration',
    summary: 'Avoid carryover or credit-unit overload errors by checking with your Level Adviser first.',
    bullets: [
      'Add compulsory core courses before selecting electives.',
      'Respect minimum and maximum semester credit load limits.',
      'Print final Course Form for HOD & Level Adviser signatures.',
    ],
  },
  {
    slide: 'Slide 4 / 5',
    heading: 'Checking Results, GPA & Transcripts',
    summary: 'Review continuous assessment and exam grades promptly every semester.',
    bullets: [
      'Verify all registered course codes match what appears on your result sheet.',
      'Report missing scripts or omissions early via your Course Lecturer and HOD.',
    ],
  },
  {
    slide: 'Slide 5 / 5',
    heading: 'When You Need Help or Technical Support',
    summary: 'Use verified BASSA channels for fast student-friendly guidance.',
    bullets: [
      'Student Voice: submit tracked complaints or academic enquiries.',
      'WhatsApp Welfare Support: direct help from the Director of Welfare.',
      'Email: uatbassa@gmail.com | Official WhatsApp & TikTok @uatfbas.',
    ],
  },
]

const videoModules = [
  {
    id: 'portal-overview',
    title: 'UAT Student Portal Walkthrough (Registration & Clearance)',
    duration: '04:20',
    description: 'Visual tour of logging into my.uat.edu.ng, generating your official invoice for Faculty dues, and printing course forms.',
    videoSrc: '/videos/bassa-hero.mp4',
    poster: '/images/library.webp',
    chapters: ['00:00 Signing In Safely', '01:15 Paying Faculty Dues on Portal', '02:40 Course Registration & Printout'],
  },
  {
    id: 'it-defense-prep',
    title: 'IT / SIWES Defense Presentation Masterclass',
    duration: '06:10',
    description: 'Learn how to structure your 10-minute SIWES defense presentation, explain a real problem solved, and handle panel questions.',
    videoSrc: '/videos/bassa-hero.mp4',
    poster: '/images/uat_studt2.webp',
    chapters: ['00:00 What Panels Look For', '02:10 Framing Your Technical Project', '04:30 Answering Tough Questions'],
  },
]

const itExperiences = [
  {
    name: 'Okonkwo Chinedu',
    dept: 'Computer Science · 400L Alumni',
    placement: 'Software & Cloud Engineering Firm, Yenagoa',
    quote:
      'Document every bug you fix in your logbook from Week 1. During my IT defense, showing screenshots of one API timeout I diagnosed and resolved impressed the panel more than 20 generic slides.',
  },
  {
    name: 'Ebiowei Tamarapreye',
    dept: 'Microbiology · 400L Alumni',
    placement: 'Federal Medical Centre Diagnostic Lab',
    quote:
      'Keep your technical report focused on the standard operating procedures you personally ran—culture media prep, Gram staining, and biosafety checks—and practice explaining why each reagent is used.',
  },
  {
    name: 'Bamidele Zainab',
    dept: 'Biochemistry · 400L Alumni',
    placement: 'Food Quality Control & Analytical Lab, Port Harcourt',
    quote:
      'Bring your signed logbook, keep your defense slides to 10–12 visual slides, and speak calmly about how university lab theory connected with real industrial equipment.',
  },
]

const steps: Step[] = [
  {
    id: 'faculty',
    title: 'Know Your Faculty',
    text: 'Learn how the Faculty is organised and which department you belong to.',
    to: '/about',
    action: 'About the Faculty',
    icon: Building2,
  },
  {
    id: 'leaders',
    title: 'Meet Your Leaders',
    text: 'See who represents you in BASSA this session and how to reach them.',
    to: '/executives',
    action: 'Executive Council',
    icon: UserRound,
  },
  {
    id: 'portal',
    title: 'Master the Student Portal',
    text: 'Follow the text, PowerPoint slides, and video guides above for course registration and dues.',
    to: '/tutorials',
    action: 'Portal Guides',
    icon: BookOpen,
  },
  {
    id: 'scams',
    title: 'Know How to Report Safety Threats',
    text: 'Use Safety Alert anytime to confidentially report bullying, extortion, threats, or lecturer harassment.',
    to: '/alert',
    action: 'Safety Alert',
    icon: ShieldAlert,
  },
  {
    id: 'voice',
    title: 'Use Student Voice',
    text: 'Log in to drop complaints, comments, or questions and follow your tracking ID.',
    to: '/voice',
    action: 'Student Voice',
    icon: Megaphone,
  },
]

export default function StartHere() {
  const [done, setDone] = useStoredState<string[]>('bassa:start-progress', [])
  const [portalFormat, setPortalFormat] = useState<PortalFormat>('text')
  const [slideIdx, setSlideIdx] = useState(0)
  const [activeVideoId, setActiveVideoId] = useState<string>(videoModules[0].id)

  const completed = steps.filter((step) => done.includes(step.id)).length
  const percent = Math.round((completed / steps.length) * 100)
  const currentSlide = portalSlideDeck[slideIdx]
  const currentVideo = videoModules.find((v) => v.id === activeVideoId) ?? videoModules[0]

  function toggle(id: string) {
    setDone(done.includes(id) ? done.filter((item) => item !== id) : [...done, id])
  }

  return (
    <>
      <PageHero
        title="Student Hub & Resource Center"
        subtitle="Your download point for official guides & slides, 3-format portal training, Faculty websites, and real IT / SIWES defense experiences."
        image="/images/student-hub.webp"
        crumbs={[{ label: 'Student Hub' }]}
      />

      <div className="mx-auto max-w-[1200px] space-y-14 px-4 py-10 sm:px-6 sm:py-14">
        <DuesDisclaimer />

        {/* 1. Download Point & Faculty Websites */}
        <section aria-labelledby="downloads-heading">
          <SectionHeading
            id="downloads-heading"
            title="Download Point & Faculty Websites"
            subtitle="Download slides, guides, and official documents, or jump straight to university & Faculty platforms."
            align="left"
          />

          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-4">
            {downloadResources.map((item) => {
              const DocIcon = item.icon
              return (
                <article key={item.title} className="card card-interactive flex flex-col justify-between p-5">
                  <div>
                    <div className="mb-3 flex items-center justify-between gap-2">
                      <span className="icon-disc h-11 w-11">
                        <DocIcon size={ICON.md} aria-hidden />
                      </span>
                      <span className="rounded-full bg-brand-strong/10 px-2.5 py-1 text-[11px] font-semibold text-success">
                        {item.format}
                      </span>
                    </div>
                    <h3 className="text-base font-bold text-heading">{item.title}</h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-fg-muted">{item.description}</p>
                  </div>
                  <a
                    href={item.href}
                    download={item.filename}
                    className="btn-outline mt-5 w-full px-4 py-2 text-xs sm:text-sm"
                  >
                    <Download size={15} aria-hidden />
                    Download File
                  </a>
                </article>
              )
            })}
          </div>

          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
            <a
              href="https://my.uat.edu.ng"
              target="_blank"
              rel="noreferrer"
              className="card card-interactive flex items-center justify-between gap-3 p-4"
            >
              <div className="flex items-center gap-3">
                <Globe size={20} className="shrink-0 text-link" aria-hidden />
                <div>
                  <p className="text-sm font-bold text-fg">UAT Student Portal</p>
                  <p className="text-xs text-fg-muted">my.uat.edu.ng</p>
                </div>
              </div>
              <ArrowUpRight size={16} className="text-fg-muted" aria-hidden />
            </a>

            <Link
              to="/about"
              className="card card-interactive flex items-center justify-between gap-3 p-4"
            >
              <div className="flex items-center gap-3">
                <Building2 size={20} className="shrink-0 text-heading" aria-hidden />
                <div>
                  <p className="text-sm font-bold text-fg">About FBAS Faculty</p>
                  <p className="text-xs text-fg-muted">Dean, Vision &amp; 8 Depts</p>
                </div>
              </div>
              <ArrowRight size={16} className="text-fg-muted" aria-hidden />
            </Link>

            <a
              href={FACULTY_SOCIAL.whatsappGroupUrl}
              target="_blank"
              rel="noreferrer"
              className="card card-interactive flex items-center justify-between gap-3 p-4"
            >
              <div className="flex items-center gap-3">
                <span className="text-success">
                  <WhatsAppIcon size={20} />
                </span>
                <div>
                  <p className="text-sm font-bold text-fg">Faculty WhatsApp Group</p>
                  <p className="text-xs text-fg-muted">Join Student Chat</p>
                </div>
              </div>
              <ArrowUpRight size={16} className="text-fg-muted" aria-hidden />
            </a>

            <a
              href={FACULTY_SOCIAL.whatsappChannelUrl}
              target="_blank"
              rel="noreferrer"
              className="card card-interactive flex items-center justify-between gap-3 p-4"
            >
              <div className="flex items-center gap-3">
                <span className="text-success">
                  <WhatsAppIcon size={20} />
                </span>
                <div>
                  <p className="text-sm font-bold text-fg">WhatsApp Channel</p>
                  <p className="text-xs text-fg-muted">Verified Faculty Updates</p>
                </div>
              </div>
              <ArrowUpRight size={16} className="text-fg-muted" aria-hidden />
            </a>

            <a
              href={FACULTY_SOCIAL.tiktokUrl}
              target="_blank"
              rel="noreferrer"
              className="card card-interactive flex items-center justify-between gap-3 p-4"
            >
              <div className="flex items-center gap-3">
                <span className="text-heading">
                  <TikTokIcon size={20} />
                </span>
                <div>
                  <p className="text-sm font-bold text-fg">Faculty TikTok</p>
                  <p className="text-xs text-fg-muted">{FACULTY_SOCIAL.tiktokHandle}</p>
                </div>
              </div>
              <ArrowUpRight size={16} className="text-fg-muted" aria-hidden />
            </a>
          </div>
        </section>

        {/* 2. Learn the Student Portal in 3 Formats (Text · Slides · Video) */}
        <section aria-labelledby="portal-learning">
          <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 id="portal-learning" className="text-3xl font-bold tracking-tight text-heading">
                <TypewriterText text="Learn How to Use the Student Portal" />
              </h2>
              <p className="mt-1.5 max-w-2xl text-fg-muted">
                Choose how you prefer to learn: step-by-step text guides, downloadable PowerPoint slides, or video walkthroughs.
              </p>
            </div>

            <div
              role="tablist"
              aria-label="Portal guide learning format"
              className="inline-flex rounded-2xl border border-line bg-card p-1 shadow-card"
            >
              {(
                [
                  { id: 'text', label: 'Text Guide', icon: FileText },
                  { id: 'slides', label: 'PowerPoint Slides', icon: Presentation },
                  { id: 'video', label: 'Video Guides', icon: PlayCircle },
                ] as const
              ).map((tab) => {
                const TabIcon = tab.icon
                const active = portalFormat === tab.id
                return (
                  <button
                    key={tab.id}
                    role="tab"
                    type="button"
                    aria-selected={active}
                    onClick={() => setPortalFormat(tab.id)}
                    className={`inline-flex min-h-11 items-center gap-2 rounded-xl px-4 text-xs font-semibold transition-colors sm:text-sm ${
                      active ? 'bg-brand-strong text-white' : 'text-fg-muted hover:text-fg'
                    }`}
                  >
                    <TabIcon size={15} aria-hidden />
                    {tab.label}
                  </button>
                )
              })}
            </div>
          </div>

          {portalFormat === 'text' && (
            <div className="grid gap-5 md:grid-cols-2">
              {portalTextLessons.map((lesson) => (
                <article key={lesson.step} className="card p-6">
                  <p className="eyebrow">Lesson {lesson.step}</p>
                  <h3 className="mt-1 text-lg font-bold text-success">{lesson.title}</h3>
                  <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-fg-muted">
                    {lesson.points.map((pt) => (
                      <li key={pt}>{pt}</li>
                    ))}
                  </ul>
                </article>
              ))}
            </div>
          )}

          {portalFormat === 'slides' && (
            <div className="card p-6 sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
                <span className="rounded-full bg-brand-strong/10 px-3 py-1 text-xs font-bold text-success">
                  {currentSlide.slide}
                </span>
                <a
                  href="/docs/UAT_Student_Portal_Guide.pptx"
                  download="UAT_Student_Portal_Guide.pptx"
                  className="btn-maroon px-4 py-2 text-xs sm:text-sm"
                >
                  <Download size={15} aria-hidden />
                  Download PowerPoint (.pptx)
                </a>
              </div>

              <div className="my-6 rounded-2xl border border-line bg-canvas p-6 sm:p-8">
                <h3 className="text-xl font-bold text-heading sm:text-2xl">{currentSlide.heading}</h3>
                <p className="mt-2 text-sm text-fg-muted sm:text-base">{currentSlide.summary}</p>
                <ul className="mt-5 list-disc space-y-2.5 pl-5 text-sm font-medium text-fg sm:text-base">
                  {currentSlide.bullets.map((bullet) => (
                    <li key={bullet}>{bullet}</li>
                  ))}
                </ul>
              </div>

              <div className="flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setSlideIdx((i) => (i - 1 + portalSlideDeck.length) % portalSlideDeck.length)}
                  className="btn-outline px-4 py-2 text-xs sm:text-sm"
                >
                  <ChevronLeft size={16} aria-hidden />
                  Previous Slide
                </button>
                <div className="flex gap-1.5" aria-hidden>
                  {portalSlideDeck.map((s, idx) => (
                    <button
                      key={s.slide}
                      type="button"
                      onClick={() => setSlideIdx(idx)}
                      className={`h-2.5 rounded-full transition-all ${
                        idx === slideIdx ? 'w-7 bg-brand-strong' : 'w-2.5 bg-line'
                      }`}
                    />
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => setSlideIdx((i) => (i + 1) % portalSlideDeck.length)}
                  className="btn-outline px-4 py-2 text-xs sm:text-sm"
                >
                  Next Slide
                  <ChevronRight size={16} aria-hidden />
                </button>
              </div>
            </div>
          )}

          {portalFormat === 'video' && (
            <div className="card grid gap-6 p-5 sm:p-7 lg:grid-cols-[1.5fr_1fr]">
              <div>
                <div className="overflow-hidden rounded-2xl border border-line bg-black">
                  <video
                    key={currentVideo.id}
                    controls
                    preload="metadata"
                    poster={currentVideo.poster}
                    className="aspect-video w-full object-cover"
                  >
                    <source src={currentVideo.videoSrc} type="video/mp4" />
                    Your browser does not support video playback.
                  </video>
                </div>
                <h3 className="mt-4 text-lg font-bold text-heading">{currentVideo.title}</h3>
                <p className="mt-1 text-sm text-fg-muted">{currentVideo.description}</p>
              </div>

              <div className="space-y-3">
                <p className="eyebrow">Video Modules &amp; Chapters</p>
                {videoModules.map((vid) => {
                  const selected = vid.id === currentVideo.id
                  return (
                    <button
                      key={vid.id}
                      type="button"
                      onClick={() => setActiveVideoId(vid.id)}
                      className={`w-full rounded-2xl border p-4 text-left transition-colors ${
                        selected
                          ? 'border-brand bg-brand/10'
                          : 'border-line bg-canvas hover:border-link/60'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-fg">{vid.title}</span>
                        <span className="rounded-full bg-card px-2 py-0.5 text-xs font-semibold text-fg-muted">
                          {vid.duration}
                        </span>
                      </div>
                      <ul className="mt-2 space-y-1 text-xs text-fg-muted">
                        {vid.chapters.map((ch) => (
                          <li key={ch}>{ch}</li>
                        ))}
                      </ul>
                    </button>
                  )
                })}
              </div>
            </div>
          )}
        </section>

        {/* 3. Industrial Training (IT / SIWES) & IT Defense Experience Center */}
        <ScrollSection>
        <section aria-labelledby="it-defense" className="rounded-[28px] border border-line bg-sunken p-6 sm:p-10">
          <div className="flex flex-col gap-4 border-b border-line pb-6 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="eyebrow">SIWES &amp; Career Readiness</p>
              <h2 id="it-defense" className="mt-1 text-3xl font-bold tracking-tight text-heading">
                <TypewriterText text="Industrial Training (IT) & Defense Experiences" />
              </h2>
              <p className="mt-2 max-w-2xl text-fg-muted">
                Everything FBAS students need for a smooth SIWES attachment, technical report, defense slides, and honest insights from seniors who defended successfully.
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <a
                href="/docs/UAT_IT_SIWES_Defense_Guide.pptx"
                download="UAT_IT_SIWES_Defense_Guide.pptx"
                className="btn-maroon px-4 py-2 text-xs sm:text-sm"
              >
                <Download size={15} aria-hidden />
                IT Defense Slides (.pptx)
              </a>
              <button
                type="button"
                onClick={() => {
                  setPortalFormat('video')
                  setActiveVideoId('it-defense-prep')
                  document.getElementById('portal-learning')?.scrollIntoView({ behavior: 'smooth' })
                }}
                className="btn-outline px-4 py-2 text-xs sm:text-sm"
              >
                <PlayCircle size={15} aria-hidden />
                Watch IT Defense Video
              </button>
            </div>
          </div>

          <div className="mt-7 grid gap-5 md:grid-cols-3">
            <article className="card p-5">
              <h3 className="font-bold text-success">1. Logbook &amp; Placement</h3>
              <p className="mt-2 text-sm text-fg-muted">
                Collect your SIWES introductory letter early, complete ITF Form 8, and write clear weekly technical entries stamped by your industry supervisor.
              </p>
            </article>
            <article className="card p-5">
              <h3 className="font-bold text-success">2. Technical Report &amp; Slides</h3>
              <p className="mt-2 text-sm text-fg-muted">
                Keep defense slides visual (10–12 slides): company profile, exact tools you worked with, one real problem you solved, and challenges faced.
              </p>
            </article>
            <article className="card p-5">
              <h3 className="font-bold text-success">3. Defense Panel Readiness</h3>
              <p className="mt-2 text-sm text-fg-muted">
                Be ready to explain what you built or tested yourself, how it connects to your departmental coursework, and what safety steps you observed.
              </p>
            </article>
          </div>

          <div className="mt-8">
            <h3 className="mb-4 text-lg font-bold text-heading">
              Lessons from Past FBAS IT &amp; Defense Students
            </h3>
            <div className="grid gap-5 md:grid-cols-3">
              {itExperiences.map((exp) => (
                <blockquote key={exp.name} className="card flex flex-col justify-between p-5">
                  <p className="text-sm leading-relaxed text-fg">“{exp.quote}”</p>
                  <footer className="mt-4 border-t border-line pt-3">
                    <p className="text-sm font-bold text-success">{exp.name}</p>
                    <p className="text-xs font-semibold text-fg-muted">{exp.dept}</p>
                    <p className="text-xs text-fg-muted">{exp.placement}</p>
                  </footer>
                </blockquote>
              ))}
            </div>
          </div>
        </section>
        </ScrollSection>

        {/* 4. First-Week Progress Checklist */}
        <section aria-labelledby="checklist-heading" className="mx-auto max-w-3xl">
          <SectionHeading
            id="checklist-heading"
            title="First-Week Readiness Checklist"
            subtitle="Track your essential orientation steps right on this device."
            align="left"
          />

          <div className="card mb-6 p-6">
            <div className="mb-3 flex items-baseline justify-between">
              <p className="font-semibold">Your progress</p>
              <p className="text-sm font-semibold text-success" aria-live="polite">
                {completed} of {steps.length} done
              </p>
            </div>
            <div
              className="h-3 overflow-hidden rounded-full bg-line"
              role="progressbar"
              aria-valuenow={percent}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Checklist progress"
            >
              <div className="h-full rounded-full bg-brand-strong transition-all duration-500" style={{ width: `${percent}%` }} />
            </div>
            {completed === steps.length && (
              <p className="mt-4 font-semibold text-success">
                Well done. You are ready for your first week.
              </p>
            )}
          </div>

          <ol className="space-y-4">
            {steps.map((step, index) => {
              const isDone = done.includes(step.id)
              return (
                <li key={step.id} className={`card flex gap-4 p-5 sm:p-6 ${isDone ? 'ring-2 ring-success' : ''}`}>
                  <span className="icon-disc h-14 w-14">
                    <step.icon size={ICON.lg} aria-hidden />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-fg-muted">Step {index + 1}</p>
                    <h3 className="text-xl font-bold text-success">{step.title}</h3>
                    <p className="mt-1 text-fg-muted">{step.text}</p>
                    <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-2">
                      <Link to={step.to} className="link-underline">
                        {step.action} <ArrowRight size={ICON.sm} aria-hidden />
                      </Link>
                      <button
                        type="button"
                        onClick={() => toggle(step.id)}
                        aria-pressed={isDone}
                        className={`inline-flex min-h-11 items-center gap-2 font-semibold ${
                          isDone ? 'text-success' : 'text-fg-muted hover:text-link'
                        }`}
                      >
                        {isDone ? (
                          <CheckCircle2 size={ICON.lg} className="text-success" aria-hidden />
                        ) : (
                          <Circle size={ICON.lg} aria-hidden />
                        )}
                        {isDone ? 'Done' : 'Mark as Done'}
                      </button>
                    </div>
                  </div>
                </li>
              )
            })}
          </ol>
        </section>
      </div>
    </>
  )
}
