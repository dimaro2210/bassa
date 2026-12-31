import {
  ArrowLeft,
  ArrowUpRight,
  Award,
  BadgeCheck,
  Building2,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  CreditCard,
  FileUp,
  Landmark,
  Lock,
  LogIn,
  Megaphone,
  ShieldCheck,
  UserCheck,
  Users,
  Vote,
  X,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router-dom'
import Avatar from '../components/ui/Avatar'
import DuesDisclaimer from '../components/ui/DuesDisclaimer'
import PageHero from '../components/ui/PageHero'
import { EmptyState, ErrorState, SkeletonCards } from '../components/ui/States'
import { ApiError, apiGet, apiPost, apiPostForm, useApi } from '../lib/api'
import { formatDate } from '../lib/format'
import { ICON } from '../lib/icons'
import { useRealtimeRefresh } from '../lib/realtime'
import type {
  Announcement,
  BallotCandidate,
  CandidateApplicationRecord,
  DepartmentSummary,
  ElectionDetail,
  ElectionsHubResponse,
  ElectionSummary,
  ElectoralPosition,
} from '../lib/types'
import { useAuth } from '../lib/useAuth'

const inputClass =
  'min-h-11 w-full rounded-xl border border-line bg-canvas px-3.5 py-2 text-sm text-fg outline-none transition-colors placeholder:text-fg-muted focus:border-link'

const ELECTION_BADGES: Record<string, { kicker: string; accentClass: string; desc: string }> = {
  FACULTY: {
    kicker: 'EXECUTIVE COUNCIL',
    accentClass: 'ui-notice-banner--blush',
    desc: 'Faculty-wide executive seats for BASSA President, Vice President, Secretariat and Welfare.',
  },
  DEPARTMENTAL: {
    kicker: '10 DEPARTMENTS',
    accentClass: 'ui-notice-banner--graphite',
    desc: 'Select your department across Basic & Applied Sciences to vote or contest departmental offices.',
  },
  SENATE: {
    kicker: 'LEGISLATIVE',
    accentClass: 'ui-notice-banner--ice',
    desc: 'Faculty Senate representatives defending student welfare and constitutional governance.',
  },
  CLASS_REP: {
    kicker: 'LEVEL REPS',
    accentClass: 'ui-notice-banner--blush',
    desc: 'Course and level representatives coordinating academics from 100L to 400L.',
  },
}

function formatNaira(amount: string | number): string {
  const num = Number(amount)
  if (Number.isNaN(num)) return `NGN ${amount}`
  return `NGN ${num.toLocaleString('en-NG', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`
}

export default function Voting() {
  const { me, login, registerStudent, logout } = useAuth()
  const { data: hub, error: hubError, loading: hubLoading, retry: retryHub, refreshSilent: refreshHubSilent } = useApi<ElectionsHubResponse>('/elections/')
  const { data: departments } = useApi<DepartmentSummary[]>('/departments/')
  const { data: announcements, refreshSilent: refreshAnnouncementsSilent } = useApi<Announcement[]>('/announcements/?limit=3')

  const [selectedSlug, setSelectedSlug] = useState<string | null>(null)
  const [selectedDeptSlug, setSelectedDeptSlug] = useState<string | null>(null)
  const [electionDetail, setElectionDetail] = useState<ElectionDetail | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [detailError, setDetailError] = useState<string | null>(null)

  const [myApps, setMyApps] = useState<CandidateApplicationRecord[]>([])
  const [activeTab, setActiveTab] = useState<'elections' | 'applications'>('elections')

  // Inline Login / Student Signup Modal
  const [authModalOpen, setAuthModalOpen] = useState(false)
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login')
  const [authIdentifier, setAuthIdentifier] = useState('')
  const [authPassword, setAuthPassword] = useState('')
  const [regName, setRegName] = useState('')
  const [regMatric, setRegMatric] = useState('')
  const [regEmail, setRegEmail] = useState('')
  const [regDept, setRegDept] = useState('')
  const [regLevel, setRegLevel] = useState('100L')
  const [authError, setAuthError] = useState<string | null>(null)
  const [authSubmitting, setAuthSubmitting] = useState(false)

  // Voting feedback
  const [votingPosId, setVotingPosId] = useState<number | null>(null)
  const [voteFeedback, setVoteFeedback] = useState<{ posId: number; message: string; error?: boolean } | null>(null)

  // Candidate Application Modal
  const [applyPosition, setApplyPosition] = useState<ElectoralPosition | null>(null)
  const [appFullName, setAppFullName] = useState('')
  const [appMatric, setAppMatric] = useState('')
  const [appDept, setAppDept] = useState('')
  const [appClass, setAppClass] = useState('300L')
  const [appCgpa, setAppCgpa] = useState('')
  const [appOfficeStatus, setAppOfficeStatus] = useState<'NONE' | 'PAST' | 'CURRENT'>('NONE')
  const [appOfficeDetails, setAppOfficeDetails] = useState('')
  const [appReasons, setAppReasons] = useState('')
  const [appPhoto, setAppPhoto] = useState<File | null>(null)
  const [appDocument, setAppDocument] = useState<File | null>(null)
  const [appTestimonial, setAppTestimonial] = useState<File | null>(null)
  const [appAcceptedRules, setAppAcceptedRules] = useState(false)
  const [appPaymentMethod, setAppPaymentMethod] = useState<'PAYSTACK' | 'BANK_TRANSFER'>('BANK_TRANSFER')
  const [appTransferRef, setAppTransferRef] = useState('')
  const [appReceipt, setAppReceipt] = useState<File | null>(null)
  const [appSubmitting, setAppSubmitting] = useState(false)
  const [appError, setAppError] = useState<string | null>(null)
  const [appSuccess, setAppSuccess] = useState<CandidateApplicationRecord | null>(null)

  const loadElectionDetail = useCallback(async (slug: string) => {
    setDetailLoading(true)
    setDetailError(null)
    try {
      const detail = await apiGet<ElectionDetail>(`/elections/${encodeURIComponent(slug)}/`)
      setElectionDetail(detail)
    } catch {
      setDetailError('Could not load positions and candidates for this election.')
    } finally {
      setDetailLoading(false)
    }
  }, [])

  const loadMyApplications = useCallback(async () => {
    if (!me?.authenticated) {
      setMyApps([])
      return
    }
    try {
      const list = await apiGet<CandidateApplicationRecord[]>('/elections/my-applications/')
      setMyApps(list)
    } catch {
      // Ignore silent background load error
    }
  }, [me?.authenticated])

  useEffect(() => {
    let active = true
    if (!me?.authenticated) {
      Promise.resolve().then(() => {
        if (active) setMyApps([])
      })
      return () => {
        active = false
      }
    }
    apiGet<CandidateApplicationRecord[]>('/elections/my-applications/')
      .then((list) => {
        if (active) setMyApps(list)
      })
      .catch(() => undefined)
    return () => {
      active = false
    }
  }, [me?.authenticated])

  useEffect(() => {
    let active = true
    if (!selectedSlug) return () => {}
    apiGet<ElectionDetail>(`/elections/${encodeURIComponent(selectedSlug)}/`)
      .then((detail) => {
        if (active) {
          setElectionDetail(detail)
          setDetailError(null)
          setDetailLoading(false)
        }
      })
      .catch(() => {
        if (active) {
          setDetailError('Could not load positions and candidates for this election.')
          setDetailLoading(false)
        }
      })
    return () => {
      active = false
    }
  }, [selectedSlug, me?.authenticated])

  useRealtimeRefresh('announcement', refreshAnnouncementsSilent)
  useRealtimeRefresh('election', () => {
    refreshHubSilent()
    if (me?.authenticated) void loadMyApplications()
    if (selectedSlug) {
      apiGet<ElectionDetail>(`/elections/${encodeURIComponent(selectedSlug)}/`)
        .then((detail) => setElectionDetail(detail))
        .catch(() => undefined)
    }
  })

  // Prefill application fields when user opens the Apply modal
  function openApplyModal(position: ElectoralPosition) {
    if (!me?.authenticated) {
      setAuthModalOpen(true)
      return
    }
    setApplyPosition(position)
    setAppFullName(me.name || '')
    setAppMatric(me.student?.matric_number || '')
    setAppDept(position.department_slug || me.student?.department || '')
    setAppClass(me.student?.level || '300L')
    setAppCgpa('')
    setAppOfficeStatus('NONE')
    setAppOfficeDetails('')
    setAppReasons('')
    setAppPhoto(null)
    setAppDocument(null)
    setAppTestimonial(null)
    setAppAcceptedRules(false)
    setAppPaymentMethod(hub?.config.paystack_enabled ? 'PAYSTACK' : 'BANK_TRANSFER')
    setAppTransferRef('')
    setAppReceipt(null)
    setAppError(null)
    setAppSuccess(null)
  }

  async function handleAuthSubmit(event: FormEvent) {
    event.preventDefault()
    setAuthError(null)
    setAuthSubmitting(true)
    try {
      if (authMode === 'login') {
        if (!authIdentifier.trim() || !authPassword) {
          setAuthError('Enter your matric number or email and password.')
          return
        }
        await login(authIdentifier.trim(), authPassword)
      } else {
        if (!regName.trim() || !regMatric.trim() || !regEmail.trim() || !authPassword) {
          setAuthError('Complete all required student registration fields.')
          return
        }
        await registerStudent({
          full_name: regName.trim(),
          matric_number: regMatric.trim().toUpperCase(),
          email: regEmail.trim(),
          department: regDept,
          level: regLevel,
          password: authPassword,
        })
      }
      setAuthModalOpen(false)
      setAuthPassword('')
    } catch (err) {
      setAuthError(err instanceof ApiError ? err.message : 'Authentication failed. Try again.')
    } finally {
      setAuthSubmitting(false)
    }
  }

  async function handleCastVote(positionId: number, candidateId: number) {
    if (!me?.authenticated) {
      setAuthModalOpen(true)
      return
    }
    setVotingPosId(positionId)
    setVoteFeedback(null)
    try {
      const res = await apiPost<{
        position_id: number
        voted_candidate_id: number
        total_votes: number
        candidates: BallotCandidate[]
      }>(`/elections/positions/${positionId}/vote/`, { candidate_id: candidateId })

      if (res && electionDetail) {
        setElectionDetail({
          ...electionDetail,
          positions: electionDetail.positions.map((pos) =>
            pos.id === positionId
              ? {
                  ...pos,
                  voted_candidate_id: res.voted_candidate_id,
                  total_votes: res.total_votes,
                  candidates: res.candidates,
                }
              : pos,
          ),
        })
        setVoteFeedback({
          posId: positionId,
          message: electionDetail.show_results
            ? 'Your vote has been recorded and tallied. Voting for this office is now locked.'
            : 'Your vote has been recorded. Voting for this office is now locked. Results appear once the Electoral Commission publishes them.',
        })
      }
    } catch (err) {
      setVoteFeedback({
        posId: positionId,
        message: err instanceof ApiError ? err.message : 'Unable to record vote right now.',
        error: true,
      })
    } finally {
      setVotingPosId(null)
    }
  }

  async function handleApplySubmit(event: FormEvent) {
    event.preventDefault()
    if (!applyPosition) return
    setAppError(null)

    if (!appAcceptedRules) {
      setAppError('Please read and accept the electoral rules and commission decisions.')
      return
    }
    if (!appDocument || !appTestimonial) {
      setAppError('Both your supporting document and signed testimonial are required.')
      return
    }

    const fd = new FormData()
    fd.append('position', String(applyPosition.id))
    fd.append('full_name', appFullName.trim())
    fd.append('matric_number', appMatric.trim().toUpperCase())
    if (appDept) fd.append('department', appDept)
    fd.append('student_class', appClass)
    fd.append('cgpa', appCgpa.trim())
    fd.append('office_status', appOfficeStatus)
    fd.append('prior_office_details', appOfficeDetails.trim())
    fd.append('reasons_to_apply', appReasons.trim())
    fd.append('accepted_rules', 'true')
    fd.append('payment_method', appPaymentMethod)
    if (appTransferRef.trim()) fd.append('payment_reference', appTransferRef.trim())
    if (appPhoto) fd.append('photo', appPhoto)
    fd.append('supporting_document', appDocument)
    fd.append('testimonial', appTestimonial)
    if (appReceipt) fd.append('payment_receipt', appReceipt)

    setAppSubmitting(true)
    try {
      const res = await apiPostForm<{
        application: CandidateApplicationRecord
        paystack?: { authorization_url?: string } | null
      }>('/elections/applications/', fd)
      setAppSuccess(res.application)
      await loadMyApplications()
      if (res.paystack?.authorization_url) {
        window.open(res.paystack.authorization_url, '_blank', 'noopener,noreferrer')
      }
    } catch (err) {
      setAppError(err instanceof ApiError ? err.message : 'Failed to submit application.')
    } finally {
      setAppSubmitting(false)
    }
  }

  async function handleVerifyPaystack(reference: string) {
    try {
      await apiPost<CandidateApplicationRecord>('/elections/paystack/verify/', { reference })
      await loadMyApplications()
    } catch {
      // Status remains visible to user
    }
  }

  function selectElection(el: ElectionSummary) {
    setSelectedSlug(el.slug)
    setSelectedDeptSlug(null)
    setVoteFeedback(null)
  }

  const visiblePositions = useMemo(() => {
    if (!electionDetail) return []
    if (electionDetail.election_type === 'DEPARTMENTAL') {
      if (!selectedDeptSlug) return []
      return electionDetail.positions.filter((p) => p.department_slug === selectedDeptSlug)
    }
    return electionDetail.positions
  }, [electionDetail, selectedDeptSlug])

  const selectedDeptObj = useMemo(
    () => departments?.find((d) => d.slug === selectedDeptSlug) ?? null,
    [departments, selectedDeptSlug],
  )

  return (
    <div className="mx-auto flex max-w-[1460px] flex-col gap-5 px-2.5 py-3 sm:gap-7 sm:px-5 sm:py-5">
      <PageHero
        title="BASSA Electoral & Voting Portal"
        subtitle="Log in as a student with your Matric Number to vote once per office, inspect live system totals, or apply and pay form fees."
        image="/images/voting-ballot.webp"
        crumbs={[{ label: 'Voting' }]}
        className="rounded-[28px] border border-line shadow-card sm:rounded-[36px]"
      />

      {/* Voter Session & Navigation Bar */}
      <section
        aria-label="Voter authentication bar"
        className="flex flex-col gap-4 rounded-[28px] border border-line bg-card p-5 shadow-card sm:flex-row sm:items-center sm:justify-between sm:rounded-[32px] sm:p-6"
      >
        <div className="flex items-start gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-brand-strong text-white">
            <Vote size={ICON.lg} aria-hidden />
          </div>
          <div>
            {me?.authenticated ? (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-lg font-bold text-heading">{me.name}</h2>
                  {me.student?.matric_number && (
                    <span className="rounded-full bg-brand-strong/15 px-3 py-0.5 text-xs font-semibold text-success">
                      {me.student.matric_number}
                    </span>
                  )}
                  {me.student?.department_name && (
                    <span className="rounded-full border border-line px-2.5 py-0.5 text-xs font-medium text-fg-muted">
                      {me.student.department_name} · {me.student.level}
                    </span>
                  )}
                </div>
                <p className="mt-1 text-sm text-fg-muted">
                  Verified voter session active. Votes can be cast once per office and are tallied automatically.
                </p>
              </>
            ) : (
              <>
                <h2 className="text-lg font-bold text-heading">Student Voter Login Required to Vote or Apply</h2>
                <p className="mt-1 text-sm text-fg-muted">
                  Browse open races below, then sign in with your Matric Number (or register) to cast your ballot or submit a nomination.
                </p>
              </>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {me?.authenticated ? (
            <>
              <Link to="/executives" className="btn-outline text-sm">
                <Users size={16} aria-hidden />
                Current Executives
              </Link>
              <button
                type="button"
                onClick={() => logout()}
                className="btn-outline text-sm"
              >
                Log Out
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => {
                  setAuthMode('login')
                  setAuthModalOpen(true)
                }}
                className="btn-maroon text-sm"
              >
                <LogIn size={16} aria-hidden />
                Student Login
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthMode('register')
                  setAuthModalOpen(true)
                }}
                className="btn-outline text-sm"
              >
                Register Matric No.
              </button>
            </>
          )}
        </div>
      </section>

      {/* Official Faculty Dues Payment Disclaimer */}
      <DuesDisclaimer compact />

      {/* Top Portal Tabs + Student Voice Quick Link */}
      <div data-tour="voting-tabs" className="flex flex-wrap items-center justify-between gap-3 px-1">
        <div className="inline-flex rounded-2xl border border-line bg-card p-1.5 shadow-card">
          <button
            type="button"
            onClick={() => setActiveTab('elections')}
            className={`min-h-11 rounded-xl px-5 text-sm font-semibold transition-colors ${
              activeTab === 'elections' ? 'bg-brand-strong text-white' : 'text-fg-muted hover:text-fg'
            }`}
          >
            Elections &amp; Ballots
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('applications')}
            className={`min-h-11 rounded-xl px-5 text-sm font-semibold transition-colors ${
              activeTab === 'applications' ? 'bg-brand-strong text-white' : 'text-fg-muted hover:text-fg'
            }`}
          >
            My Applications &amp; Screening ({myApps.length})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            to="/voice?category=COMPLAINT&ref=voting"
            className="btn-outline px-4 py-2 text-xs sm:text-sm"
          >
            <Megaphone size={15} aria-hidden />
            Student Voice (Complaints &amp; Feedback)
          </Link>
          {hub?.config.faculty_account_number && (
            <div className="flex items-center gap-2 rounded-2xl border border-line bg-card px-4 py-2 text-xs text-fg-muted shadow-card">
              <Landmark size={15} className="shrink-0 text-heading" aria-hidden />
              <span>
                Nomination Fee Account: <strong className="text-fg">{hub.config.faculty_bank_name}</strong> ·{' '}
                {hub.config.faculty_account_number}
              </span>
            </div>
          )}
        </div>
      </div>

      {!me?.authenticated && (
        <div
          role="region"
          aria-label="Voter login reminder"
          className="flex flex-col gap-3 rounded-[24px] border-2 border-brand/40 bg-card p-4 shadow-card sm:flex-row sm:items-center sm:justify-between sm:p-5"
        >
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-strong text-white">
              <Lock size={18} aria-hidden />
            </span>
            <div>
              <p className="font-bold text-heading">Please Log In Before Casting Your Vote</p>
              <p className="text-xs text-fg-muted sm:text-sm">
                Students must authenticate with their UAT Matric Number to vote once per office, submit nomination forms, or post on Student Voice.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setAuthMode('login')
                setAuthModalOpen(true)
              }}
              className="btn-maroon px-5 py-2 text-xs sm:text-sm"
            >
              <LogIn size={15} aria-hidden />
              Log In to Vote
            </button>
            <Link to="/voice?category=COMPLAINT&ref=voting" className="btn-outline px-4 py-2 text-xs sm:text-sm">
              <Megaphone size={15} aria-hidden />
              Student Voice
            </Link>
          </div>
        </div>
      )}

      {activeTab === 'elections' ? (
        <section
          aria-label="Elections and voting section"
          className="announcements-static-section px-4 py-10 sm:px-8 sm:py-14"
        >
          <div className="relative z-[1] mx-auto max-w-[1260px]">
            {hubLoading && <SkeletonCards count={4} />}
            {hubError && <ErrorState onRetry={retryHub} />}

            {/* STEP 1: Election Types Hub */}
            {hub && !selectedSlug && (
              <>
                <div className="mb-8 text-center text-white">
                  <p className="mb-2 text-xs font-semibold uppercase tracking-[0.22em] text-white/75">
                    Select Election Category
                  </p>
                  <h2 className="text-3xl font-bold text-shadow-hero-sm sm:text-4xl">
                    Types of BASSA Elections
                  </h2>
                  <p className="mx-auto mt-2 max-w-2xl text-sm text-white/85 sm:text-base">
                    Choose an election category to inspect available positions, cast your one-time vote, or apply for an electoral office.
                  </p>
                </div>

                {hub.elections.length === 0 && (
                  <p className="card mx-auto max-w-md p-5 text-center text-sm text-fg-muted">
                    There are no elections yet. Check back when the Electoral Commission announces one.
                  </p>
                )}
                <ul className="grid gap-6 md:grid-cols-2 lg:grid-cols-2">
                  {hub.elections.map((el) => {
                    const meta = ELECTION_BADGES[el.election_type] ?? ELECTION_BADGES.FACULTY
                    return (
                      <li key={el.id} className="ui-notice-card">
                        <div className={`ui-notice-banner ${meta.accentClass}`}>
                          <div
                            className={`flex h-12 w-12 items-center justify-center rounded-2xl ${
                              meta.accentClass === 'ui-notice-banner--graphite'
                                ? 'border border-white/20 bg-white/10 text-white'
                                : 'bg-current/10'
                            }`}
                          >
                            {el.election_type === 'DEPARTMENTAL' ? (
                              <Building2 size={24} aria-hidden />
                            ) : (
                              <Vote size={24} aria-hidden />
                            )}
                          </div>
                          <div className="leading-none">
                            <span className="block font-mono text-xs font-semibold tracking-[0.24em] opacity-80">
                              {meta.kicker}
                            </span>
                            <span className="ui-notice-word mt-1.5 block font-black uppercase tracking-tight">
                              {el.election_type_label}
                            </span>
                          </div>
                        </div>

                        <div className="flex flex-1 flex-col justify-between px-3 pb-2.5 pt-4">
                          <div>
                            <div className="flex items-start justify-between gap-3">
                              <h3 className="text-lg font-bold text-fg">{el.title}</h3>
                              <span className="ui-notice-chip shrink-0">{el.session_label}</span>
                            </div>
                            <p className="mt-2 text-sm leading-relaxed text-fg-muted">
                              {el.description || meta.desc}
                            </p>
                          </div>

                          <div className="mt-4">
                            <div className="ui-notice-divider flex flex-wrap items-center gap-1.5 pt-3">
                              <span className="ui-notice-chip">
                                {el.voting_open ? 'Voting Open' : 'Voting Closed'}
                              </span>
                              <span className="ui-notice-chip">
                                {el.nominations_open ? 'Nominations Open' : 'Nominations Closed'}
                              </span>
                              <span className="ui-notice-chip">{el.total_votes_cast} votes cast</span>
                            </div>

                            <div className="ui-notice-divider mt-3 flex flex-wrap items-center justify-between gap-2 pt-3">
                              <div className="flex items-center gap-1.5">
                                <span className="ui-notice-chip">{el.position_count} offices</span>
                                <span className="ui-notice-chip">{el.candidate_count} candidates</span>
                              </div>
                              <button
                                type="button"
                                onClick={() => selectElection(el)}
                                className="ui-notice-cta"
                              >
                                {el.election_type === 'DEPARTMENTAL' ? 'Select Department' : 'Open Offices'}
                                <ArrowUpRight size={14} aria-hidden />
                              </button>
                            </div>
                          </div>
                        </div>
                      </li>
                    )
                  })}
                </ul>
              </>
            )}

            {/* STEP 2: Selected Election Details */}
            {selectedSlug && (
              <div>
                <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedSlug(null)
                        setSelectedDeptSlug(null)
                        setElectionDetail(null)
                      }}
                      className="ui-notice-cta"
                    >
                      <ArrowLeft size={15} aria-hidden />
                      All Election Types
                    </button>
                    {electionDetail?.election_type === 'DEPARTMENTAL' && selectedDeptSlug && (
                      <button
                        type="button"
                        onClick={() => setSelectedDeptSlug(null)}
                        className="ui-notice-cta"
                      >
                        <ArrowLeft size={15} aria-hidden />
                        All 10 Departments
                      </button>
                    )}
                  </div>

                  {electionDetail && (
                    <div className="flex flex-wrap gap-2">
                      <span className="ui-notice-chip">{electionDetail.session_label}</span>
                      <span className="ui-notice-chip">
                        {electionDetail.voting_open ? 'Voting Live' : 'Voting Closed'}
                      </span>
                      <span className="ui-notice-chip">
                        {electionDetail.nominations_open ? 'Applications Open' : 'Applications Closed'}
                      </span>
                    </div>
                  )}
                </div>

                {detailLoading && <SkeletonCards count={3} />}
                {detailError && <ErrorState onRetry={() => selectedSlug && loadElectionDetail(selectedSlug)} />}

                {electionDetail && (
                  <>
                    <div className="mb-8 text-white">
                      <h2 className="text-2xl font-bold text-shadow-hero-sm sm:text-3xl">
                        {selectedDeptObj ? `${selectedDeptObj.name} — ${electionDetail.title}` : electionDetail.title}
                      </h2>
                      <p className="mt-1.5 max-w-2xl text-sm text-white/85">{electionDetail.description}</p>
                    </div>

                    {/* Departmental Election Step A: Show all 10 Departments */}
                    {electionDetail.election_type === 'DEPARTMENTAL' && !selectedDeptSlug && departments && (
                      <div>
                        <p className="mb-4 text-sm font-semibold uppercase tracking-wider text-white/80">
                          Choose Your Department to View Offices &amp; Vote
                        </p>
                        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                          {departments.map((dept, i) => {
                            const deptPositions = electionDetail.positions.filter(
                              (p) => p.department_slug === dept.slug,
                            )
                            return (
                              <li key={dept.slug} className="ui-notice-card">
                                <div
                                  className={`ui-notice-banner min-h-[120px] ${
                                    i % 3 === 0
                                      ? 'ui-notice-banner--blush'
                                      : i % 3 === 1
                                        ? 'ui-notice-banner--graphite'
                                        : 'ui-notice-banner--ice'
                                  }`}
                                >
                                  <Building2 size={22} aria-hidden />
                                  <span className="text-lg font-black uppercase tracking-tight">
                                    {dept.name}
                                  </span>
                                </div>
                                <div className="flex flex-1 flex-col justify-between p-3">
                                  <p className="line-clamp-2 text-xs text-fg-muted">{dept.short_description}</p>
                                  <div className="ui-notice-divider mt-3 flex items-center justify-between pt-3">
                                    <span className="ui-notice-chip">{deptPositions.length} offices</span>
                                    <button
                                      type="button"
                                      onClick={() => setSelectedDeptSlug(dept.slug)}
                                      className="ui-notice-cta"
                                    >
                                      Open
                                      <ArrowUpRight size={14} aria-hidden />
                                    </button>
                                  </div>
                                </div>
                              </li>
                            )
                          })}
                        </ul>
                      </div>
                    )}

                    {/* Positions + Candidates Ballot + System Vote Tally + Apply */}
                    {(electionDetail.election_type !== 'DEPARTMENTAL' || selectedDeptSlug) && (
                      <div className="space-y-6">
                        {visiblePositions.length === 0 ? (
                          <EmptyState title="No offices have been listed for this selection yet." />
                        ) : (
                          visiblePositions.map((position) => {
                            const hasVoted = position.voted_candidate_id !== null
                            const feedback =
                              voteFeedback?.posId === position.id ? voteFeedback : null

                            return (
                              <article
                                key={position.id}
                                className="rounded-[28px] border border-line bg-card p-5 text-fg shadow-card sm:p-7"
                              >
                                <div className="flex flex-col gap-4 border-b border-line pb-5 sm:flex-row sm:items-center sm:justify-between">
                                  <div>
                                    <div className="flex flex-wrap items-center gap-2">
                                      <h3 className="text-xl font-bold text-heading sm:text-2xl">
                                        {position.title}
                                      </h3>
                                      <span className="ui-notice-chip">Min CGPA {position.min_cgpa}</span>
                                      <span className="ui-notice-chip">Level: {position.level_requirement}</span>
                                      <span className="ui-notice-chip">
                                        Form: {formatNaira(position.form_fee_naira)}
                                      </span>
                                    </div>
                                    <p className="mt-1.5 text-sm text-fg-muted">{position.description}</p>
                                  </div>

                                  <div className="flex flex-wrap items-center gap-2.5">
                                    <span className="ui-notice-chip">
                                      System Total: {position.total_votes} vote
                                      {position.total_votes === 1 ? '' : 's'}
                                    </span>
                                    {electionDetail.nominations_open && (
                                      <button
                                        type="button"
                                        onClick={() => openApplyModal(position)}
                                        className="btn-maroon px-4 py-2 text-xs sm:text-sm"
                                      >
                                        <Award size={15} aria-hidden />
                                        Apply for Office
                                      </button>
                                    )}
                                  </div>
                                </div>

                                {feedback && (
                                  <p
                                    role="status"
                                    className={`mt-4 rounded-xl border px-4 py-2.5 text-sm font-medium ${
                                      feedback.error
                                        ? 'border-signal/40 bg-signal/10 text-signal'
                                        : 'border-success/40 bg-brand/10 text-success'
                                    }`}
                                  >
                                    {feedback.message}
                                  </p>
                                )}

                                {hasVoted && (
                                  <p className="mt-4 inline-flex items-center gap-2 rounded-full border border-success/30 bg-brand/15 px-3.5 py-1.5 text-xs font-semibold text-success">
                                    <Lock size={13} aria-hidden />
                                    Ballot locked: you have already cast your single vote for {position.title}.
                                  </p>
                                )}

                                {position.candidates.length === 0 ? (
                                  <p className="mt-5 text-sm text-fg-muted">
                                    No screened &amp; paid candidates published for this position yet. Qualified students can apply above.
                                  </p>
                                ) : (
                                  <ul className="mt-5 grid gap-4 md:grid-cols-2">
                                    {position.candidates.map((cand) => {
                                      const isSelected = position.voted_candidate_id === cand.id
                                      const candVotes = cand.vote_count ?? 0
                                      const pct =
                                        position.total_votes > 0
                                          ? Math.round((candVotes / position.total_votes) * 100)
                                          : 0
                                      const showTally = electionDetail.show_results && cand.vote_count !== null

                                      return (
                                        <li
                                          key={cand.id}
                                          className={`flex flex-col justify-between rounded-2xl border p-4 transition-colors ${
                                            isSelected
                                              ? 'border-brand bg-brand/10'
                                              : 'border-line bg-canvas'
                                          }`}
                                        >
                                          <div>
                                            <div className="flex items-start justify-between gap-3">
                                              <div className="flex items-center gap-3">
                                                <Avatar
                                                  name={cand.full_name}
                                                  photoUrl={cand.photo_url}
                                                  zoomable
                                                  subtitle={[cand.department_name || 'Faculty Candidate', cand.student_class, `CGPA ${cand.cgpa}`].join(' · ')}
                                                />
                                                <div>
                                                  <h4 className="font-bold text-fg">{cand.full_name}</h4>
                                                  <p className="text-xs text-fg-muted">
                                                    {cand.department_name || 'Faculty Candidate'} · {cand.student_class} · CGPA {cand.cgpa}
                                                  </p>
                                                </div>
                                              </div>
                                              <span className="ui-notice-chip shrink-0">
                                                {cand.matric_number}
                                              </span>
                                            </div>

                                            {cand.office_status !== 'NONE' && cand.prior_office_details && (
                                              <p className="mt-2.5 inline-flex items-center gap-1.5 rounded-full bg-brand/15 px-2.5 py-1 text-xs font-medium text-success">
                                                <BadgeCheck size={12} aria-hidden />
                                                {cand.office_status === 'CURRENT' ? 'Current' : 'Past'} Office:{' '}
                                                {cand.prior_office_details}
                                              </p>
                                            )}

                                            <p className="mt-3 text-sm leading-relaxed text-fg-muted">
                                              &ldquo;{cand.reasons_to_apply}&rdquo;
                                            </p>
                                          </div>

                                          <div className="mt-4 border-t border-line pt-3">
                                            {showTally && (
                                              <div className="mb-3">
                                                <div className="mb-1 flex items-center justify-between text-xs text-fg-muted">
                                                  <span>System Tally</span>
                                                  <span className="font-semibold text-fg">
                                                    {candVotes} vote{candVotes === 1 ? '' : 's'} ({pct}%)
                                                  </span>
                                                </div>
                                                <div className="h-2 overflow-hidden rounded-full bg-line">
                                                  <div
                                                    className="h-full rounded-full bg-brand-strong transition-all duration-300"
                                                    style={{ width: `${pct}%` }}
                                                  />
                                                </div>
                                              </div>
                                            )}

                                            <div className="flex items-center justify-between gap-2">
                                              {isSelected ? (
                                                <span className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-success">
                                                  <CheckCircle2 size={16} aria-hidden />
                                                  Your Vote Recorded
                                                </span>
                                              ) : (
                                                <button
                                                  type="button"
                                                  disabled={
                                                    Boolean(me?.authenticated) &&
                                                    (!electionDetail.voting_open ||
                                                      hasVoted ||
                                                      votingPosId === position.id)
                                                  }
                                                  onClick={() => handleCastVote(position.id, cand.id)}
                                                  className="ui-notice-cta disabled:cursor-not-allowed disabled:opacity-50"
                                                >
                                                  {me?.authenticated ? (
                                                    <Vote size={14} aria-hidden />
                                                  ) : (
                                                    <LogIn size={14} aria-hidden />
                                                  )}
                                                  {!me?.authenticated
                                                    ? 'Log In to Vote'
                                                    : votingPosId === position.id
                                                      ? 'Recording Vote...'
                                                      : hasVoted
                                                        ? 'Vote Locked'
                                                        : !electionDetail.voting_open
                                                          ? 'Voting Closed'
                                                          : 'Vote Candidate'}
                                                </button>
                                              )}
                                            </div>
                                          </div>
                                        </li>
                                      )
                                    })}
                                  </ul>
                                )}
                              </article>
                            )
                          })
                        )}
                      </div>
                    )}
                  </>
                )}
              </div>
            )}
          </div>
        </section>
      ) : (
        /* My Applications & Screening Tracker */
        <section className="rounded-[28px] border border-line bg-card p-6 shadow-card sm:rounded-[36px] sm:p-8">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-2xl font-bold text-heading">My Candidate Applications</h2>
              <p className="text-sm text-fg-muted">
                Track backend electoral screening status and Faculty account nomination form payments.
              </p>
            </div>
            {me?.authenticated && (
              <button
                type="button"
                onClick={() => setActiveTab('elections')}
                className="btn-outline text-sm"
              >
                Browse Offices to Apply
              </button>
            )}
          </div>

          {!me?.authenticated ? (
            <div className="rounded-2xl border border-line bg-canvas p-6 text-center">
              <p className="text-fg-muted">Sign in with your Matric Number to view your submitted applications.</p>
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className="btn-maroon mt-4 text-sm"
              >
                Student Login
              </button>
            </div>
          ) : myApps.length === 0 ? (
            <EmptyState title="You haven't submitted any candidate applications yet.">
              Select an election type and position to submit your nomination form.
            </EmptyState>
          ) : (
            <ul className="grid gap-4 md:grid-cols-2">
              {myApps.map((app) => (
                <li key={app.id} className="rounded-2xl border border-line bg-canvas p-5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-link">
                        {app.election_title}
                      </p>
                      <h3 className="mt-1 text-lg font-bold text-heading">{app.position_title}</h3>
                      <p className="text-xs text-fg-muted">
                        {app.full_name} · {app.matric_number} · {app.student_class} · CGPA {app.cgpa}
                      </p>
                    </div>
                    <span className="rounded-full bg-brand-strong/15 px-3 py-1 text-xs font-semibold text-success">
                      {app.screening_status_label}
                    </span>
                  </div>

                  <div className="mt-4 flex flex-wrap gap-2 text-xs">
                    <span className="rounded-full border border-line px-2.5 py-1">
                      Payment: <strong>{app.payment_status_label}</strong> ({formatNaira(app.amount_naira)})
                    </span>
                    <span className="rounded-full border border-line px-2.5 py-1">
                      Ref: {app.payment_reference}
                    </span>
                  </div>

                  {app.screening_notes && (
                    <p className="mt-3 rounded-xl border border-line bg-card p-3 text-sm text-fg-muted">
                      <strong>Screening Note:</strong> {app.screening_notes}
                    </p>
                  )}

                  {app.payment_method === 'PAYSTACK' && app.payment_status !== 'PAID' && (
                    <button
                      type="button"
                      onClick={() => handleVerifyPaystack(app.payment_reference)}
                      className="btn-outline mt-3 text-xs"
                    >
                      Verify Paystack Payment
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {/* Student Voice Complaints & Comments Bridge on Voting Page */}
      <section
        aria-labelledby="voting-voice-heading"
        className="flex flex-col gap-4 rounded-[28px] border border-line bg-card p-6 shadow-card sm:flex-row sm:items-center sm:justify-between sm:rounded-[32px] sm:p-7"
      >
        <div className="flex items-start gap-4">
          <span className="icon-disc h-12 w-12 shrink-0">
            <Megaphone size={22} aria-hidden />
          </span>
          <div>
            <h2 id="voting-voice-heading" className="text-lg font-bold text-heading sm:text-xl">
              Have Electoral Complaints or Comments?
            </h2>
            <p className="mt-1 max-w-2xl text-sm text-fg-muted">
              Students can sign in and drop complaints, appeals, or comments about the electoral process anytime via Student Voice with a tracking ID.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Link to="/voice?category=COMPLAINT&ref=voting" className="btn-maroon px-5 py-2 text-xs sm:text-sm">
            <Megaphone size={15} aria-hidden />
            Open Student Voice
          </Link>
          <Link to="/voice/status" className="btn-outline px-4 py-2 text-xs sm:text-sm">
            Track Complaint Status
          </Link>
        </div>
      </section>

      {/* Active Electoral Announcements Feed */}
      {announcements && announcements.length > 0 && (
        <section className="rounded-[28px] border border-line bg-card p-6 shadow-card sm:rounded-[36px] sm:p-8">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-xl font-bold text-heading">Electoral Process Announcements</h2>
              <p className="text-sm text-fg-muted">Updates published directly from the BASSA admin panel.</p>
            </div>
            <Link to="/" className="inline-flex min-h-11 items-center text-sm font-semibold text-link hover:underline">
              View All on Home
            </Link>
          </div>
          <ul className="grid gap-4 md:grid-cols-3">
            {announcements.map((item) => (
              <li key={item.id} className="rounded-2xl border border-line bg-canvas p-4">
                <p className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-link">
                  <CalendarDays size={13} aria-hidden />
                  <time dateTime={item.published_at}>{formatDate(item.published_at)}</time>
                </p>
                <h3 className="font-bold text-fg">{item.title}</h3>
                <p className="mt-1 line-clamp-3 text-sm text-fg-muted">{item.body}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Student Auth Modal */}
      {authModalOpen && (
        <div
          className="fixed inset-0 z-[2000] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          onClick={() => setAuthModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="voter-auth-title"
            className="w-full max-w-md rounded-[28px] border border-line bg-card p-6 text-fg shadow-float sm:p-7"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 id="voter-auth-title" className="text-xl font-bold text-heading">
                  {authMode === 'login' ? 'Student & Executive Login' : 'Register Student Matric No.'}
                </h3>
                <p className="mt-1 text-xs text-fg-muted">
                  Sign in as a student to cast your single vote or contest an electoral office.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAuthModalOpen(false)}
                aria-label="Close login modal"
                className="flex h-11 w-11 items-center justify-center rounded-full border border-line text-fg hover:bg-line/30"
              >
                <X size={18} aria-hidden />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-1.5 rounded-xl border border-line bg-canvas p-1">
              <button
                type="button"
                onClick={() => {
                  setAuthMode('login')
                  setAuthError(null)
                }}
                className={`min-h-11 rounded-lg text-xs font-semibold ${
                  authMode === 'login' ? 'bg-brand-strong text-white' : 'text-fg-muted'
                }`}
              >
                Matric / Email Login
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthMode('register')
                  setAuthError(null)
                }}
                className={`min-h-11 rounded-lg text-xs font-semibold ${
                  authMode === 'register' ? 'bg-brand-strong text-white' : 'text-fg-muted'
                }`}
              >
                New Student Sign Up
              </button>
            </div>

            <form onSubmit={handleAuthSubmit} className="mt-4 space-y-3.5">
              {authError && (
                <p role="alert" className="rounded-xl border border-signal p-2.5 text-xs font-semibold text-signal">
                  {authError}
                </p>
              )}

              {authMode === 'login' ? (
                <div>
                  <label htmlFor="modal-identifier" className="mb-1 block text-xs font-semibold">
                    Matric Number or Email
                  </label>
                  <input
                    id="modal-identifier"
                    type="text"
                    required
                    placeholder="e.g. UAT26/03/04/0001 or firstname.surname@student.uat.edu.ng"
                    value={authIdentifier}
                    onChange={(e) => setAuthIdentifier(e.target.value)}
                    className={inputClass}
                  />
                </div>
              ) : (
                <>
                  <div>
                    <label htmlFor="modal-reg-name" className="mb-1 block text-xs font-semibold">
                      Full Name
                    </label>
                    <input
                      id="modal-reg-name"
                      type="text"
                      required
                      value={regName}
                      onChange={(e) => setRegName(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label htmlFor="modal-reg-matric" className="mb-1 block text-xs font-semibold">
                        Matric Number
                      </label>
                      <input
                        id="modal-reg-matric"
                        type="text"
                        required
                        placeholder="UAT26/03/04/0001"
                        value={regMatric}
                        onChange={(e) => setRegMatric(e.target.value)}
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label htmlFor="modal-reg-level" className="mb-1 block text-xs font-semibold">
                        Level
                      </label>
                      <select
                        id="modal-reg-level"
                        value={regLevel}
                        onChange={(e) => setRegLevel(e.target.value)}
                        className={inputClass}
                      >
                        {['100L', '200L', '300L', '400L', '500L'].map((lvl) => (
                          <option key={lvl} value={lvl}>
                            {lvl}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div>
                    <label htmlFor="modal-reg-dept" className="mb-1 block text-xs font-semibold">
                      Department
                    </label>
                    <select
                      id="modal-reg-dept"
                      value={regDept}
                      onChange={(e) => setRegDept(e.target.value)}
                      className={inputClass}
                    >
                      <option value="">Select department</option>
                      {departments?.map((d) => (
                        <option key={d.slug} value={d.slug}>
                          {d.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="modal-reg-email" className="mb-1 block text-xs font-semibold">
                      Email
                    </label>
                    <input
                      id="modal-reg-email"
                      type="email"
                      required
                      placeholder="firstname.surname@student.uat.edu.ng"
                      value={regEmail}
                      onChange={(e) => setRegEmail(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                </>
              )}

              <div>
                <label htmlFor="modal-auth-password" className="mb-1 block text-xs font-semibold">
                  Password
                </label>
                <input
                  id="modal-auth-password"
                  type="password"
                  required
                  value={authPassword}
                  onChange={(e) => setAuthPassword(e.target.value)}
                  className={inputClass}
                />
              </div>

              <button
                type="submit"
                disabled={authSubmitting}
                className="btn-maroon w-full text-sm disabled:opacity-60"
              >
                <UserCheck size={16} aria-hidden />
                {authSubmitting ? 'Please wait...' : authMode === 'login' ? 'Sign In & Continue' : 'Register & Sign In'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Candidate Application + Faculty Payment Modal */}
      {applyPosition && (
        <div
          className="fixed inset-0 z-[2000] flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm sm:p-5"
          onClick={() => setApplyPosition(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="apply-modal-title"
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-[28px] border border-line bg-card p-5 text-fg shadow-float sm:p-8"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-line pb-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-link">
                  Candidate Nomination &amp; Form Payment
                </p>
                <h3 id="apply-modal-title" className="mt-1 text-2xl font-bold text-heading">
                  Apply for {applyPosition.title}
                </h3>
                <p className="mt-1 text-xs text-fg-muted">
                  Fee: <strong>{formatNaira(applyPosition.form_fee_naira)}</strong> · Minimum CGPA:{' '}
                  <strong>{applyPosition.min_cgpa}</strong> · Level: {applyPosition.level_requirement}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setApplyPosition(null)}
                aria-label="Close application form"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-line text-fg hover:bg-line/30"
              >
                <X size={18} aria-hidden />
              </button>
            </div>

            {appSuccess ? (
              <div className="mt-6 space-y-4 rounded-2xl border border-brand-strong/40 bg-brand/10 p-5">
                <div className="flex items-center gap-2 text-success">
                  <CheckCircle2 size={22} aria-hidden />
                  <h4 className="text-lg font-bold">Application &amp; Payment Submitted</h4>
                </div>
                <p className="text-sm text-fg-muted">
                  Reference: <strong className="text-fg">{appSuccess.payment_reference}</strong>. Your
                  application for <strong>{appSuccess.position_title}</strong> has been received by the backend
                  and queued for screening ({appSuccess.screening_status_label}).
                </p>
                <div className="flex flex-wrap gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setApplyPosition(null)
                      setActiveTab('applications')
                    }}
                    className="btn-maroon text-sm"
                  >
                    Track Screening Status
                  </button>
                  <button
                    type="button"
                    onClick={() => setApplyPosition(null)}
                    className="btn-outline text-sm"
                  >
                    Close
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleApplySubmit} className="mt-5 space-y-4">
                {appError && (
                  <p role="alert" className="rounded-xl border-2 border-signal p-3 text-sm font-semibold text-signal">
                    {appError}
                  </p>
                )}

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="app-full-name" className="mb-1 block text-xs font-semibold">
                      Full Name *
                    </label>
                    <input
                      id="app-full-name"
                      type="text"
                      required
                      value={appFullName}
                      onChange={(e) => setAppFullName(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label htmlFor="app-matric" className="mb-1 block text-xs font-semibold">
                      Matric Number *
                    </label>
                    <input
                      id="app-matric"
                      type="text"
                      required
                      placeholder="UAT26/03/04/0001"
                      value={appMatric}
                      onChange={(e) => setAppMatric(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-3">
                  <div>
                    <label htmlFor="app-dept" className="mb-1 block text-xs font-semibold">
                      Department *
                    </label>
                    <select
                      id="app-dept"
                      value={appDept}
                      onChange={(e) => setAppDept(e.target.value)}
                      className={inputClass}
                    >
                      <option value="">Select department</option>
                      {departments?.map((d) => (
                        <option key={d.slug} value={d.slug}>
                          {d.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="app-class" className="mb-1 block text-xs font-semibold">
                      Class / Level *
                    </label>
                    <select
                      id="app-class"
                      value={appClass}
                      onChange={(e) => setAppClass(e.target.value)}
                      className={inputClass}
                    >
                      {['100L', '200L', '300L', '400L', '500L'].map((lvl) => (
                        <option key={lvl} value={lvl}>
                          {lvl}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="app-cgpa" className="mb-1 block text-xs font-semibold">
                      Current CGPA (min {applyPosition.min_cgpa}) *
                    </label>
                    <input
                      id="app-cgpa"
                      type="number"
                      step="0.01"
                      min="0"
                      max="5"
                      required
                      placeholder="3.85"
                      value={appCgpa}
                      onChange={(e) => setAppCgpa(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="app-office-status" className="mb-1 block text-xs font-semibold">
                      Past or Current Office Held *
                    </label>
                    <select
                      id="app-office-status"
                      value={appOfficeStatus}
                      onChange={(e) => setAppOfficeStatus(e.target.value as 'NONE' | 'PAST' | 'CURRENT')}
                      className={inputClass}
                    >
                      <option value="NONE">No past or current office</option>
                      <option value="PAST">Held a past office</option>
                      <option value="CURRENT">Currently holding an office</option>
                    </select>
                  </div>
                  {appOfficeStatus !== 'NONE' && (
                    <div>
                      <label htmlFor="app-office-details" className="mb-1 block text-xs font-semibold">
                        Office Name &amp; Session *
                      </label>
                      <input
                        id="app-office-details"
                        type="text"
                        required
                        placeholder="e.g. 300L Class Rep (2025/2026)"
                        value={appOfficeDetails}
                        onChange={(e) => setAppOfficeDetails(e.target.value)}
                        className={inputClass}
                      />
                    </div>
                  )}
                </div>

                <div>
                  <label htmlFor="app-reasons" className="mb-1 block text-xs font-semibold">
                    Reasons to Apply &amp; Manifesto *
                  </label>
                  <textarea
                    id="app-reasons"
                    rows={3}
                    required
                    placeholder="Explain why you are contesting and what positive change you will deliver..."
                    value={appReasons}
                    onChange={(e) => setAppReasons(e.target.value)}
                    className={inputClass}
                  />
                </div>

                {/* Uploads */}
                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="rounded-xl border border-line bg-canvas p-3">
                    <label htmlFor="app-document" className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold">
                      <FileUp size={14} aria-hidden /> Supporting Document *
                    </label>
                    <input
                      id="app-document"
                      type="file"
                      accept=".pdf,.jpg,.jpeg,.png,.webp"
                      required
                      onChange={(e) => setAppDocument(e.target.files?.[0] ?? null)}
                      className="w-full text-xs text-fg-muted"
                    />
                  </div>
                  <div className="rounded-xl border border-line bg-canvas p-3">
                    <label htmlFor="app-testimonial" className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold">
                      <ClipboardCheck size={14} aria-hidden /> Testimonial *
                    </label>
                    <input
                      id="app-testimonial"
                      type="file"
                      accept=".pdf,.jpg,.jpeg,.png,.webp"
                      required
                      onChange={(e) => setAppTestimonial(e.target.files?.[0] ?? null)}
                      className="w-full text-xs text-fg-muted"
                    />
                  </div>
                  <div className="rounded-xl border border-line bg-canvas p-3">
                    <label htmlFor="app-photo" className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold">
                      <UserCheck size={14} aria-hidden /> Candidate Photo
                    </label>
                    <input
                      id="app-photo"
                      type="file"
                      accept=".jpg,.jpeg,.png,.webp"
                      onChange={(e) => setAppPhoto(e.target.files?.[0] ?? null)}
                      className="w-full text-xs text-fg-muted"
                    />
                  </div>
                </div>

                {/* Official Rules & Acceptance */}
                <div className="rounded-2xl border border-line bg-canvas p-4">
                  <p className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-heading">
                    <ShieldCheck size={15} aria-hidden />
                    Electoral Rules &amp; Screening Decisions
                  </p>
                  <p className="max-h-28 overflow-y-auto whitespace-pre-line text-xs leading-relaxed text-fg-muted">
                    {applyPosition.rules || hub?.config.electoral_rules}
                  </p>
                  <label className="mt-3 flex min-h-11 cursor-pointer items-start gap-2.5 text-xs font-semibold">
                    <input
                      type="checkbox"
                      checked={appAcceptedRules}
                      onChange={(e) => setAppAcceptedRules(e.target.checked)}
                      className="mt-0.5 h-4 w-4 shrink-0"
                    />
                    <span>
                      I accept all BASSA electoral rules, document verification, and the Electoral Commission&apos;s screening decisions.
                    </span>
                  </label>
                </div>

                {/* Faculty Account Nomination Form Payment */}
                <div className="rounded-2xl border border-line bg-canvas p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="flex items-center gap-1.5 text-sm font-bold text-heading">
                      <CreditCard size={16} aria-hidden />
                      Nomination Form Payment ({formatNaira(applyPosition.form_fee_naira)})
                    </p>
                    <span className="text-xs font-medium text-success">Paid into Official Faculty Account</span>
                  </div>

                  {hub && !hub.config.faculty_account_number && (
                    <p className="mt-2.5 rounded-xl border border-line bg-card p-3 text-xs">
                      The Faculty account has not been published yet, so bank transfer is not available. Do not pay
                      into any account someone sends you.
                    </p>
                  )}
                  {hub?.config.faculty_account_number && (
                    <div className="mt-2.5 rounded-xl border border-line bg-card p-3 text-xs">
                      <p>
                        <strong>Bank:</strong> {hub.config.faculty_bank_name}
                      </p>
                      <p>
                        <strong>Account Name:</strong> {hub.config.faculty_account_name}
                      </p>
                      <p>
                        <strong>Account Number:</strong> {hub.config.faculty_account_number}
                      </p>
                    </div>
                  )}

                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setAppPaymentMethod('BANK_TRANSFER')}
                      className={`min-h-11 rounded-xl border px-3 text-xs font-semibold ${
                        appPaymentMethod === 'BANK_TRANSFER'
                          ? 'border-brand-strong bg-brand-strong text-white'
                          : 'border-line bg-card text-fg'
                      }`}
                    >
                      Faculty Bank Transfer
                    </button>
                    <button
                      type="button"
                      onClick={() => setAppPaymentMethod('PAYSTACK')}
                      className={`min-h-11 rounded-xl border px-3 text-xs font-semibold ${
                        appPaymentMethod === 'PAYSTACK'
                          ? 'border-brand-strong bg-brand-strong text-white'
                          : 'border-line bg-card text-fg'
                      }`}
                    >
                      Pay Online (Paystack)
                    </button>
                  </div>

                  {appPaymentMethod === 'BANK_TRANSFER' ? (
                    <div className="mt-3 grid gap-3 sm:grid-cols-2">
                      <div>
                        <label htmlFor="app-transfer-ref" className="mb-1 block text-xs font-semibold">
                          Transfer Reference *
                        </label>
                        <input
                          id="app-transfer-ref"
                          type="text"
                          placeholder="e.g. TRF-2026-88412"
                          value={appTransferRef}
                          onChange={(e) => setAppTransferRef(e.target.value)}
                          className={inputClass}
                        />
                      </div>
                      <div>
                        <label htmlFor="app-receipt" className="mb-1 block text-xs font-semibold">
                          Upload Transfer Receipt *
                        </label>
                        <input
                          id="app-receipt"
                          type="file"
                          accept=".pdf,.jpg,.jpeg,.png,.webp"
                          onChange={(e) => setAppReceipt(e.target.files?.[0] ?? null)}
                          className="w-full pt-2 text-xs text-fg-muted"
                        />
                      </div>
                    </div>
                  ) : (
                    <p className="mt-3 text-xs text-fg-muted">
                      {hub?.config.paystack_enabled
                        ? 'Submitting will initialize Paystack checkout directly to the Faculty settlement account.'
                        : 'Paystack live keys (PAYSTACK_PUBLIC_KEY / PAYSTACK_SECRET_KEY) are not configured on this server yet. Switch to Faculty Bank Transfer above to upload your receipt.'}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setApplyPosition(null)}
                    className="btn-outline text-sm"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={appSubmitting}
                    className="btn-maroon text-sm disabled:opacity-60"
                  >
                    {appSubmitting ? 'Submitting Application...' : 'Submit Application & Payment'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
