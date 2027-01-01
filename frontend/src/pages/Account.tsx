import {
  Activity,
  Award,
  BadgeCheck,
  Building2,
  Calendar,
  Camera,
  CheckCircle2,
  ExternalLink,
  GraduationCap,
  ImagePlus,
  KeyRound,
  LogOut,
  Mail,
  Megaphone,
  Newspaper,
  Palette,
  Phone,
  RotateCcw,
  Save,
  Settings2,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  UserPen,
  Vote,
} from 'lucide-react'
import { useRef, useState } from 'react'
import type { ChangeEvent, FormEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import Avatar from '../components/ui/Avatar'
import { SkeletonCards, SkeletonText } from '../components/ui/States'
import { adminUrl } from '../lib/adminSite'
import { ApiError, apiPatchForm, apiPost, useApi } from '../lib/api'
import { formatDate } from '../lib/format'
import { ICON } from '../lib/icons'
import { useRealtimeRefresh } from '../lib/realtime'
import type { DepartmentSummary, ProfileSummaryResponse } from '../lib/types'
import { useAuth } from '../lib/useAuth'

const DEFAULT_COVER_IMAGE = '/images/campus.webp'
type ProfileTab = 'overview' | 'posts' | 'edit' | 'activity' | 'security'

const inputClass =
  'min-h-12 w-full rounded-xl border-2 border-line bg-card px-4 text-sm text-fg outline-none transition-colors focus:border-link sm:text-base'

export default function Account() {
  const { me, refreshMe, logout } = useAuth()
  const navigate = useNavigate()
  const [tab, setTab] = useState<ProfileTab>('overview')
  const [signOutError, setSignOutError] = useState<string | null>(null)

  const summary = useApi<ProfileSummaryResponse>(me?.authenticated ? '/auth/profile/' : null)
  const departments = useApi<DepartmentSummary[]>(me?.authenticated ? '/departments/' : null)
  useRealtimeRefresh(['voice', 'blog', 'election', 'showcase'], summary.refreshSilent)

  // Edit Profile form state (null = inherit live values from `me`)
  const [draftName, setDraftName] = useState<string | null>(null)
  const [draftHandle, setDraftHandle] = useState<string | null>(null)
  const [draftBio, setDraftBio] = useState<string | null>(null)
  const [draftPhone, setDraftPhone] = useState<string | null>(null)
  const [draftWhatsapp, setDraftWhatsapp] = useState<string | null>(null)
  const [draftLevel, setDraftLevel] = useState<string | null>(null)
  const [draftDepartment, setDraftDepartment] = useState<string | null>(null)
  const [avatarFile, setAvatarFile] = useState<File | null>(null)
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null)
  const [coverFile, setCoverFile] = useState<File | null>(null)
  const [coverPreview, setCoverPreview] = useState<string | null>(null)
  const [removeCover, setRemoveCover] = useState(false)
  const [uploadingCover, setUploadingCover] = useState(false)
  const [savingProfile, setSavingProfile] = useState(false)
  const [profileNotice, setProfileNotice] = useState<{ error?: boolean; text: string } | null>(null)
  const quickCoverInputRef = useRef<HTMLInputElement>(null)

  const fullName = draftName ?? (me?.authenticated ? me.name : '')
  const handle = draftHandle ?? (me?.authenticated ? me.handle ?? '' : '')
  const bio = draftBio ?? (me?.authenticated ? me.bio ?? '' : '')
  const phone = draftPhone ?? (me?.authenticated ? me.phone ?? '' : '')
  const whatsapp = draftWhatsapp ?? (me?.authenticated ? me.whatsapp ?? '' : '')
  const level = draftLevel ?? (me?.authenticated && me.student ? me.student.level : '100L')
  const departmentSlug = draftDepartment ?? (me?.authenticated && me.student ? me.student.department ?? '' : '')

  // Change Password form state
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [savingPassword, setSavingPassword] = useState(false)
  const [passwordNotice, setPasswordNotice] = useState<{ error?: boolean; text: string } | null>(null)

  function handleAvatarSelect(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0] ?? null
    setAvatarFile(file)
    if (!file) {
      setAvatarPreview(null)
      return
    }
    const reader = new FileReader()
    reader.onload = () => setAvatarPreview(typeof reader.result === 'string' ? reader.result : null)
    reader.readAsDataURL(file)
  }

  function handleCoverSelect(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0] ?? null
    setCoverFile(file)
    setRemoveCover(false)
    if (!file) {
      setCoverPreview(null)
      return
    }
    const reader = new FileReader()
    reader.onload = () => setCoverPreview(typeof reader.result === 'string' ? reader.result : null)
    reader.readAsDataURL(file)
  }

  async function handleQuickCoverUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setUploadingCover(true)
    setProfileNotice(null)
    try {
      const form = new FormData()
      form.append('cover_image', file)
      await apiPatchForm('/auth/profile/', form)
      await refreshMe()
      summary.retry()
      setCoverFile(null)
      setCoverPreview(null)
      setRemoveCover(false)
    } catch (err) {
      setSignOutError(err instanceof ApiError ? err.message : 'Could not update cover image.')
    } finally {
      setUploadingCover(false)
      e.target.value = ''
    }
  }

  async function handleQuickCoverReset() {
    setUploadingCover(true)
    setSignOutError(null)
    try {
      const form = new FormData()
      form.append('remove_cover', 'true')
      await apiPatchForm('/auth/profile/', form)
      await refreshMe()
      summary.retry()
      setCoverFile(null)
      setCoverPreview(null)
      setRemoveCover(false)
    } catch (err) {
      setSignOutError(err instanceof ApiError ? err.message : 'Could not reset cover image.')
    } finally {
      setUploadingCover(false)
    }
  }

  if (me === null) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-16">
        <SkeletonText lines={5} />
      </div>
    )
  }

  if (!me.authenticated) return <Navigate to="/login?next=/account" replace />

  async function signOut() {
    setSignOutError(null)
    try {
      await logout()
      navigate('/', { replace: true })
    } catch {
      setSignOutError("Couldn't log you out. Check your connection, then try again.")
    }
  }

  async function saveProfile(e: FormEvent) {
    e.preventDefault()
    setProfileNotice(null)
    setSavingProfile(true)
    try {
      const form = new FormData()
      form.append('full_name', fullName.trim())
      form.append('handle', handle.trim())
      form.append('bio', bio.trim())
      form.append('phone', phone.trim())
      form.append('whatsapp', whatsapp.trim())
      if (me?.authenticated && me.student) {
        form.append('level', level)
        if (departmentSlug) form.append('department', departmentSlug)
      }
      if (avatarFile) {
        form.append('avatar', avatarFile)
      }
      if (coverFile) {
        form.append('cover_image', coverFile)
      } else if (removeCover) {
        form.append('remove_cover', 'true')
      }
      await apiPatchForm('/auth/profile/', form)
      await refreshMe()
      summary.retry()
      setAvatarFile(null)
      setAvatarPreview(null)
      setCoverFile(null)
      setCoverPreview(null)
      setRemoveCover(false)
      setDraftName(null)
      setDraftHandle(null)
      setDraftBio(null)
      setDraftPhone(null)
      setDraftWhatsapp(null)
      setDraftLevel(null)
      setDraftDepartment(null)
      setProfileNotice({ text: 'Your profile has been updated.' })
    } catch (err) {
      setProfileNotice({
        error: true,
        text: err instanceof ApiError ? err.message : 'Could not save your profile changes.',
      })
    } finally {
      setSavingProfile(false)
    }
  }

  async function handlePasswordChange(e: FormEvent) {
    e.preventDefault()
    setPasswordNotice(null)
    if (newPassword.length < 8) {
      setPasswordNotice({ error: true, text: 'New password must be at least 8 characters.' })
      return
    }
    if (newPassword !== confirmPassword) {
      setPasswordNotice({ error: true, text: 'Your new passwords do not match.' })
      return
    }
    setSavingPassword(true)
    try {
      await apiPost('/auth/change-password/', {
        current_password: currentPassword,
        new_password: newPassword,
      })
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      setPasswordNotice({ text: 'Password updated successfully.' })
    } catch (err) {
      setPasswordNotice({
        error: true,
        text: err instanceof ApiError ? err.message : 'Could not update password.',
      })
    } finally {
      setSavingPassword(false)
    }
  }

  const displayAvatar = avatarPreview || me.avatar_url || null
  const displayCover = coverPreview || (removeCover ? DEFAULT_COVER_IMAGE : me.cover_url || DEFAULT_COVER_IMAGE)
  const s = summary.data?.summary
  const roleSubtitle =
    me.branch_title ||
    (me.student ? `${me.student.level} · ${me.student.department_name || 'Faculty of Basic & Applied Sciences'}` : me.roles.join(' · ') || 'BASSA Member')

  return (
    <div className="mx-auto max-w-[1260px] space-y-8 px-4 py-6 sm:px-8 sm:py-10">
      {/* Top Profile Banner Card */}
        <section aria-label="Profile header" className="card overflow-hidden p-0">
          <div className="relative h-40 overflow-hidden bg-brand-strong sm:h-52">
            <img
              src={displayCover}
              alt=""
              className="absolute inset-0 h-full w-full object-cover"
            />
            <div className="hero-overlay absolute inset-0 opacity-75" />

            <input
              ref={quickCoverInputRef}
              type="file"
              accept="image/*"
              onChange={handleQuickCoverUpload}
              className="hidden"
              aria-label="Upload background cover photo"
            />

            <div className="relative z-10 flex h-full flex-col justify-between p-4">
              <div className="flex flex-wrap justify-end gap-2">
                {me.must_change_password && (
                  <a href={adminUrl} className="btn-white px-4 py-2 text-xs sm:text-sm">
                    <KeyRound size={15} aria-hidden />
                    Finish admin setup
                  </a>
                )}
                {me.can_open_control && !me.must_change_password && (
                  <a href={adminUrl} className="btn-white px-4 py-2 text-xs sm:text-sm">
                    <Settings2 size={15} aria-hidden />
                    Open admin panel
                  </a>
                )}
              </div>

              <div className="flex flex-wrap justify-end gap-2">
                {me.cover_url && (
                  <button
                    type="button"
                    disabled={uploadingCover}
                    onClick={handleQuickCoverReset}
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-black/55 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur-md transition-colors hover:bg-black/75 disabled:opacity-60"
                  >
                    <RotateCcw size={13} aria-hidden />
                    Default Cover
                  </button>
                )}
                <button
                  type="button"
                  disabled={uploadingCover}
                  onClick={() => quickCoverInputRef.current?.click()}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-black/55 px-3.5 py-1.5 text-xs font-semibold text-white backdrop-blur-md transition-colors hover:bg-black/75 disabled:opacity-60"
                >
                  <ImagePlus size={14} aria-hidden />
                  {uploadingCover ? 'Uploading…' : 'Change Cover'}
                </button>
              </div>
            </div>
          </div>

          <div className="px-6 pb-6 sm:px-8 sm:pb-8">
            <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
                <div className="relative z-10 -mt-12 inline-block self-start rounded-full bg-card p-1.5 shadow-float sm:-mt-16">
                  <Avatar
                    name={me.name}
                    photoUrl={displayAvatar}
                    size="lg"
                    zoomable
                    subtitle={roleSubtitle}
                  />
                  <button
                    type="button"
                    onClick={() => setTab('edit')}
                    aria-label="Change profile photo"
                    title="Edit profile & photo"
                    className="absolute bottom-1 right-1 flex h-11 w-11 items-center justify-center rounded-full bg-brand-strong text-white shadow-md ring-2 ring-card transition-transform hover:scale-105"
                  >
                    <Camera size={16} aria-hidden />
                  </button>
                </div>

                <div className="space-y-1.5 pt-1 sm:pt-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="text-2xl font-extrabold text-heading sm:text-3xl">{me.name}</h1>
                    <BadgeCheck size={22} className="text-success" aria-label="Verified account" />
                  </div>
                  <p className="text-sm font-medium text-fg-muted">
                    {me.username ? `@${me.username} · ` : ''}
                    {roleSubtitle}
                  </p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    {me.roles.map((role) => (
                      <span
                        key={role}
                        className="rounded-full bg-brand-strong px-3 py-0.5 text-xs font-bold text-white"
                      >
                        {role}
                      </span>
                    ))}
                    {me.student?.matric_number && (
                      <span className="rounded-full border border-line bg-canvas px-3 py-0.5 font-mono text-xs font-bold text-link">
                        {me.student.matric_number}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-2.5 sm:pt-3">
                {me.handle && (
                  <Link to={`/people/${me.handle}`} className="btn-outline px-4 py-2 text-xs sm:text-sm">
                    View public profile
                  </Link>
                )}
                <button
                  type="button"
                  onClick={() => setTab('edit')}
                  className="btn-outline px-4 py-2 text-xs sm:text-sm"
                >
                  <UserPen size={15} aria-hidden />
                  Edit Profile
                </button>
                <button
                  type="button"
                  onClick={signOut}
                  className="btn-maroon px-4 py-2 text-xs sm:text-sm"
                >
                  <LogOut size={15} aria-hidden />
                  Log Out
                </button>
              </div>
            </div>

            {signOutError && (
              <p role="alert" className="mt-4 text-sm font-semibold text-signal">
                {signOutError}
              </p>
            )}
            {me.email_verified === false && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-signal bg-signal/5 p-4 text-sm">
                <p className="font-semibold text-signal">
                  Your student email ({me.email}) is not verified yet. Verify your 6-digit code to unlock voting and nominations.
                </p>
                <Link to="/login?next=/account" className="btn-maroon px-4 py-2 text-xs">
                  Verify Email Now
                </Link>
              </div>
            )}
          </div>
        </section>

        {/* Main 2-column Workspace */}
        <div className="grid gap-6 lg:grid-cols-[minmax(280px,0.9fr)_1.7fr]">
          {/* Left Column: Digital ID Card & Quick Hub Links */}
          <aside className="space-y-6">
            {/* Digital Member ID Card */}
            <section aria-label="Digital BASSA ID Card" className="card space-y-4 border-t-4 border-t-brand-strong p-6">
              <div className="flex items-center justify-between">
                <span className="eyebrow">BASSA Digital Pass</span>
                <ShieldCheck size={ICON.md} className="text-success" aria-hidden />
              </div>

              <dl className="space-y-3 text-sm">
                <div className="flex items-start gap-2.5">
                  <Mail size={16} className="mt-0.5 shrink-0 text-link" aria-hidden />
                  <div className="min-w-0">
                    <dt className="text-xs font-bold uppercase text-fg-muted">Email</dt>
                    <dd className="break-all font-medium text-fg">{me.email || 'Not set'}</dd>
                  </div>
                </div>

                {me.student && (
                  <>
                    <div className="flex items-start gap-2.5">
                      <GraduationCap size={16} className="mt-0.5 shrink-0 text-link" aria-hidden />
                      <div>
                        <dt className="text-xs font-bold uppercase text-fg-muted">Matric Number</dt>
                        <dd className="font-mono font-bold text-fg">{me.student.matric_number}</dd>
                      </div>
                    </div>
                    <div className="flex items-start gap-2.5">
                      <Building2 size={16} className="mt-0.5 shrink-0 text-link" aria-hidden />
                      <div>
                        <dt className="text-xs font-bold uppercase text-fg-muted">Department &amp; Level</dt>
                        <dd className="font-medium text-fg">
                          {me.student.department_name || 'FBAS'} · {me.student.level}
                        </dd>
                      </div>
                    </div>
                  </>
                )}

                {me.phone && (
                  <div className="flex items-start gap-2.5">
                    <Phone size={16} className="mt-0.5 shrink-0 text-link" aria-hidden />
                    <div>
                      <dt className="text-xs font-bold uppercase text-fg-muted">Phone</dt>
                      <dd className="font-medium text-fg">{me.phone}</dd>
                    </div>
                  </div>
                )}

                {me.date_joined && (
                  <div className="flex items-start gap-2.5">
                    <Calendar size={16} className="mt-0.5 shrink-0 text-link" aria-hidden />
                    <div>
                      <dt className="text-xs font-bold uppercase text-fg-muted">Member Since</dt>
                      <dd className="font-medium text-fg">{formatDate(me.date_joined)}</dd>
                    </div>
                  </div>
                )}
              </dl>
            </section>

            {/* Quick Hub Shortcuts */}
            <section aria-label="Quick shortcuts" className="card space-y-3 p-6">
              <h3 className="text-sm font-bold uppercase tracking-wider text-heading">Quick Actions</h3>
              <div className="grid gap-2">
                {[
                  { to: '/start', label: 'Student Hub & Downloads', icon: Sparkles },
                  { to: '/publications', label: 'Public Information Wall', icon: Newspaper },
                  { to: '/voting', label: 'Voting & Elections', icon: Vote },
                  { to: '/showcase', label: 'Apps & Creatives', icon: Palette },
                  { to: '/alert', label: 'Safety Alert (Report)', icon: ShieldAlert },
                  { to: '/voice', label: 'Student Voice', icon: Megaphone },
                ].map((item) => (
                  <Link
                    key={item.to}
                    to={item.to}
                    className="flex min-h-11 items-center gap-3 rounded-xl border border-line bg-canvas px-3.5 text-sm font-semibold text-fg transition-colors hover:border-link/60 hover:text-link"
                  >
                    <item.icon size={16} className="shrink-0 text-link" aria-hidden />
                    {item.label}
                  </Link>
                ))}
              </div>
            </section>
          </aside>

          {/* Right Column: Tabbed Workspace */}
          <div className="space-y-6">
            <div role="tablist" aria-label="Profile sections" className="flex flex-wrap gap-2 rounded-2xl border border-line bg-card p-2 shadow-card">
              {(
                [
                  { id: 'overview', label: 'Overview', icon: Award },
                  { id: 'posts', label: 'My Posts & Voice', icon: Megaphone },
                  { id: 'edit', label: 'Edit Profile', icon: UserPen },
                  { id: 'activity', label: 'My Activity', icon: Activity },
                  { id: 'security', label: 'Security', icon: KeyRound },
                ] as const
              ).map((item) => {
                const active = tab === item.id
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setTab(item.id)}
                    className={`inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl px-4 text-xs font-bold transition-colors sm:text-sm ${
                      active ? 'bg-brand-strong text-white' : 'text-fg-muted hover:bg-canvas hover:text-fg'
                    }`}
                  >
                    <item.icon size={15} aria-hidden />
                    {item.label}
                  </button>
                )
              })}
            </div>

            {tab === 'overview' && (
              <div className="space-y-6">
                {/* Bio Card */}
                <section className="card space-y-3 p-6">
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="text-lg font-bold text-heading">About Me</h3>
                    <button type="button" onClick={() => setTab('edit')} className="inline-flex min-h-11 items-center px-2 text-sm font-bold text-link hover:underline">
                      Edit Bio
                    </button>
                  </div>
                  <p className="whitespace-pre-line text-sm leading-relaxed text-fg-muted sm:text-base">
                    {me.bio?.trim()
                      ? me.bio
                      : 'Add a short bio, phone number, or profile photo so your department peers and BASSA colleagues know who you are.'}
                  </p>
                </section>

                {/* Stats Grid */}
                {summary.loading ? (
                  <SkeletonCards count={4} />
                ) : (
                  <section aria-label="Account stats" className="grid gap-4 sm:grid-cols-2">
                    <div className="card p-5">
                      <p className="eyebrow">Votes Cast</p>
                      <p className="mt-1 text-3xl font-black text-heading">{s?.votes_cast ?? 0}</p>
                      <p className="mt-1 text-xs text-fg-muted">Ballots recorded in BASSA elections</p>
                    </div>
                    <div className="card p-5">
                      <p className="eyebrow">Candidate Applications</p>
                      <p className="mt-1 text-3xl font-black text-heading">{s?.applications_count ?? 0}</p>
                      <p className="mt-1 text-xs text-fg-muted">Submitted electoral nominations</p>
                    </div>
                    <div className="card p-5">
                      <p className="eyebrow">Showcase Entries</p>
                      <p className="mt-1 text-3xl font-black text-heading">
                        {(s?.projects_count ?? 0) + (s?.creatives_count ?? 0)}
                      </p>
                      <p className="mt-1 text-xs text-fg-muted">Apps &amp; Creative profiles submitted</p>
                    </div>
                    <div className="card p-5">
                      <p className="eyebrow">Posts &amp; Suggestions</p>
                      <p className="mt-1 text-3xl font-black text-success">
                        {(s?.voice_count ?? 0) + (s?.blog_posts_count ?? 0)}
                      </p>
                      <p className="mt-1 text-xs text-fg-muted">
                        Blog posts &amp; Student Voice entries you shared
                      </p>
                    </div>
                  </section>
                )}

                {/* Quick preview of user's own recent posts & suggestions right on Overview */}
                {summary.data &&
                  ((summary.data.voice_posts?.length ?? 0) > 0 || (summary.data.blog_posts?.length ?? 0) > 0) && (
                    <section className="card space-y-4 p-6">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-lg font-bold text-heading">Recent Posts &amp; Suggestions</h3>
                        <button
                          type="button"
                          onClick={() => setTab('posts')}
                          className="inline-flex min-h-11 items-center px-2 text-sm font-bold text-link hover:underline"
                        >
                          View All →
                        </button>
                      </div>
                      <ul className="space-y-2.5">
                        {summary.data.voice_posts?.slice(0, 3).map((vp) => (
                          <li key={`ov-vp-${vp.id}`} className="flex items-start justify-between gap-3 rounded-xl bg-canvas p-3.5 text-sm">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="rounded-full bg-uat-blue/10 px-2.5 py-0.5 text-xs font-bold text-link">
                                  {vp.category_label}
                                </span>
                                <span className="text-xs text-fg-muted">{formatDate(vp.created_at)}</span>
                              </div>
                              <p className="mt-1 line-clamp-2 font-medium text-fg">{vp.message}</p>
                            </div>
                            <span className="shrink-0 rounded-full bg-card px-2.5 py-0.5 text-xs font-bold text-success ring-1 ring-line">
                              {vp.status_label}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </section>
                  )}

                {me.can_open_control && (
                  <section className="card flex flex-col gap-4 border-l-4 border-l-brand-strong p-6 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <h3 className="text-lg font-bold text-heading">
                        You are an admin
                      </h3>
                      <p className="mt-0.5 text-sm text-fg-muted">
                        Your admin tools are on their own page, separate from the main site.
                      </p>
                    </div>
                    <a href={adminUrl} className="btn-maroon shrink-0">
                      <Settings2 size={16} aria-hidden />
                      Open admin panel
                    </a>
                  </section>
                )}
              </div>
            )}

            {tab === 'posts' && (
              <div className="space-y-6">
                <section className="card space-y-4 p-6">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="text-lg font-bold text-heading">My Student Voice Suggestions &amp; Posts</h3>
                      <p className="text-xs text-fg-muted">
                        Suggestions, ideas, and posts you submitted under your account (with replies from BASSA).
                      </p>
                    </div>
                    <Link to="/voice" className="btn-maroon px-4 py-2 text-xs sm:text-sm">
                      <Megaphone size={15} aria-hidden />
                      New Post / Suggestion
                    </Link>
                  </div>

                  {summary.data?.voice_posts && summary.data.voice_posts.length > 0 ? (
                    <ul className="space-y-3">
                      {summary.data.voice_posts.map((vp) => (
                        <li key={vp.id} className="rounded-2xl border border-line bg-canvas p-4 text-sm">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="rounded-full bg-uat-blue px-2.5 py-0.5 text-xs font-bold text-white">
                                {vp.category_label}
                              </span>
                              <span className="font-mono text-xs font-semibold text-fg-muted">{vp.tracking_id}</span>
                              <span className="text-xs text-fg-muted">· {formatDate(vp.created_at)}</span>
                            </div>
                            <span className="rounded-full bg-brand-strong/15 px-2.5 py-0.5 text-xs font-bold text-success">
                              {vp.status_label}
                            </span>
                          </div>

                          <p className="mt-2.5 whitespace-pre-line text-fg">{vp.message}</p>

                          {vp.image_url && (
                            <img
                              src={vp.image_url}
                              alt="Attached post image"
                              className="mt-3 max-h-60 w-full rounded-xl object-cover ring-1 ring-line"
                            />
                          )}

                          {vp.public_response && (
                            <div className="mt-3 rounded-xl border border-brand-strong/30 bg-card p-3">
                              <p className="text-xs font-bold uppercase tracking-wider text-success">
                                BASSA Response
                              </p>
                              <p className="mt-1 text-xs text-fg sm:text-sm">{vp.public_response}</p>
                            </div>
                          )}

                          {vp.blog_slug && (
                            <div className="mt-3">
                              <Link
                                to={`/blog/${vp.blog_slug}`}
                                className="inline-flex items-center gap-1 text-xs font-bold text-link hover:underline"
                              >
                                View on Campus Blog <ExternalLink size={13} aria-hidden />
                              </Link>
                            </div>
                          )}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-sm text-fg-muted">
                      You have not shared any signed-in suggestions or posts yet.
                    </p>
                  )}
                </section>

                <section className="card space-y-4 p-6">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="text-lg font-bold text-heading">My Campus Blog Posts</h3>
                      <p className="text-xs text-fg-muted">
                        All Campus Blog articles and community posts published under your name.
                      </p>
                    </div>
                    <Link to="/blog" className="inline-flex min-h-11 items-center px-2 text-sm font-bold text-link hover:underline">
                      Browse Campus Blog
                    </Link>
                  </div>

                  {summary.data?.blog_posts && summary.data.blog_posts.length > 0 ? (
                    <ul className="space-y-3">
                      {summary.data.blog_posts.map((bp) => (
                        <li key={bp.id} className="flex flex-col gap-3 rounded-2xl border border-line bg-canvas p-4 sm:flex-row sm:items-center">
                          {bp.cover_url && (
                            <img
                              src={bp.cover_url}
                              alt=""
                              className="h-20 w-full shrink-0 rounded-xl object-cover ring-1 ring-line sm:w-28"
                            />
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-xs font-bold uppercase tracking-wider text-heading">
                                {bp.category_name}
                              </span>
                              <span className="rounded-full bg-card px-2 py-0.5 text-xs font-bold text-link ring-1 ring-line">
                                {bp.status_label}
                              </span>
                            </div>
                            <p className="mt-1 truncate text-base font-bold text-fg">{bp.title}</p>
                            <p className="mt-0.5 line-clamp-2 text-xs text-fg-muted">{bp.excerpt}</p>
                          </div>
                          <Link to={`/blog/${bp.slug}`} className="btn-outline shrink-0 px-3.5 py-2 text-xs">
                            Read Post
                          </Link>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-sm text-fg-muted">
                      No Campus Blog posts under your account yet. Post in Student Voice with “Public · Campus Blog” enabled!
                    </p>
                  )}
                </section>
              </div>
            )}

            {tab === 'edit' && (
              <form onSubmit={saveProfile} className="card space-y-5 p-6 sm:p-8">
                <h3 className="text-xl font-bold text-heading">Edit Profile Details</h3>

                {profileNotice && (
                  <p
                    role="status"
                    className={`rounded-xl border-2 px-4 py-3 text-sm font-semibold ${
                      profileNotice.error
                        ? 'border-signal text-signal'
                        : 'border-brand-strong bg-brand-strong/10 text-success'
                    }`}
                  >
                    {profileNotice.text}
                  </p>
                )}

                <div className="flex flex-col gap-4 rounded-2xl border border-line bg-canvas p-4 sm:flex-row sm:items-center">
                  <Avatar name={fullName || me.name} photoUrl={displayAvatar} size="md" />
                  <div className="flex-1 space-y-1.5">
                    <label htmlFor="prof-avatar" className="block text-sm font-semibold">
                      Profile Photo <span className="font-normal text-fg-muted">(JPG, PNG, WebP · max 5 MB)</span>
                    </label>
                    <input
                      id="prof-avatar"
                      type="file"
                      accept="image/*"
                      onChange={handleAvatarSelect}
                      className="block w-full text-xs text-fg file:mr-3 file:rounded-lg file:border-0 file:bg-brand-strong file:px-3 file:py-2 file:font-semibold file:text-white"
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-4 rounded-2xl border border-line bg-canvas p-4 sm:flex-row sm:items-center">
                  <img
                    src={displayCover}
                    alt="Cover preview"
                    className="h-20 w-full shrink-0 rounded-xl object-cover ring-1 ring-line sm:w-36"
                  />
                  <div className="flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label htmlFor="prof-cover" className="block text-sm font-semibold">
                        Background Cover Image <span className="font-normal text-fg-muted">(max 8 MB)</span>
                      </label>
                      {(me.cover_url || coverPreview) && (
                        <button
                          type="button"
                          onClick={() => {
                            setCoverFile(null)
                            setCoverPreview(null)
                            setRemoveCover(true)
                          }}
                          className="text-xs font-semibold text-signal hover:underline"
                        >
                          Use default cover
                        </button>
                      )}
                    </div>
                    <input
                      id="prof-cover"
                      type="file"
                      accept="image/*"
                      onChange={handleCoverSelect}
                      className="block w-full text-xs text-fg file:mr-3 file:rounded-lg file:border-0 file:bg-uat-blue file:px-3 file:py-2 file:font-semibold file:text-white"
                    />
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="prof-name" className="mb-1.5 block text-sm font-semibold">
                      Full Name
                    </label>
                    <input
                      id="prof-name"
                      required
                      value={fullName}
                      onChange={(e) => setDraftName(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label htmlFor="prof-handle" className="mb-1.5 block text-sm font-semibold">
                      Your @name
                    </label>
                    <input
                      id="prof-handle"
                      required
                      maxLength={31}
                      autoCapitalize="none"
                      autoComplete="off"
                      value={handle}
                      onChange={(e) => setDraftHandle(e.target.value)}
                      aria-describedby="prof-handle-hint"
                      className={inputClass}
                    />
                    <p id="prof-handle-hint" className="mt-1 text-sm text-fg-muted">
                      People type @{handle.replace(/^@/, '') || 'name'} to mention you. Letters, numbers and underscores.
                    </p>
                  </div>
                  <div>
                    <label htmlFor="prof-phone" className="mb-1.5 block text-sm font-semibold">
                      Phone Number
                    </label>
                    <input
                      id="prof-phone"
                      type="tel"
                      value={phone}
                      onChange={(e) => setDraftPhone(e.target.value)}
                      placeholder="+234 800 000 0000"
                      className={inputClass}
                    />
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="prof-wa" className="mb-1.5 block text-sm font-semibold">
                      WhatsApp Number
                    </label>
                    <input
                      id="prof-wa"
                      type="tel"
                      value={whatsapp}
                      onChange={(e) => setDraftWhatsapp(e.target.value)}
                      placeholder="+234 800 000 0000"
                      className={inputClass}
                    />
                  </div>
                  {me.student && (
                    <div>
                      <label htmlFor="prof-level" className="mb-1.5 block text-sm font-semibold">
                        Academic Level
                      </label>
                      <select
                        id="prof-level"
                        value={level}
                        onChange={(e) => setDraftLevel(e.target.value)}
                        className={inputClass}
                      >
                        {['100L', '200L', '300L', '400L', '500L'].map((lvl) => (
                          <option key={lvl} value={lvl}>
                            {lvl}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>

                {me.student && departments.data && (
                  <div>
                    <label htmlFor="prof-dept" className="mb-1.5 block text-sm font-semibold">
                      Department
                    </label>
                    <select
                      id="prof-dept"
                      value={departmentSlug}
                      onChange={(e) => setDraftDepartment(e.target.value)}
                      className={inputClass}
                    >
                      <option value="">Select department</option>
                      {departments.data.map((d) => (
                        <option key={d.slug} value={d.slug}>
                          {d.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div>
                  <label htmlFor="prof-bio" className="mb-1.5 block text-sm font-semibold">
                    Bio / About
                  </label>
                  <textarea
                    id="prof-bio"
                    rows={4}
                    maxLength={500}
                    value={bio}
                    onChange={(e) => setDraftBio(e.target.value)}
                    placeholder="Share your academic interests, skills, or BASSA role..."
                    className={`${inputClass} py-3`}
                  />
                </div>

                <button type="submit" disabled={savingProfile} className="btn-maroon">
                  <Save size={16} aria-hidden />
                  {savingProfile ? 'Saving Changes…' : 'Save Profile'}
                </button>
              </form>
            )}

            {tab === 'activity' && (
              <div className="space-y-6">
                <section className="card space-y-3 p-6">
                  <div className="flex items-center justify-between">
                    <h3 className="text-lg font-bold text-heading">Electoral Nominations</h3>
                    <Link to="/voting" className="inline-flex min-h-11 items-center px-2 text-sm font-bold text-link hover:underline">
                      Open Voting Portal
                    </Link>
                  </div>
                  {summary.data && summary.data.applications.length > 0 ? (
                    <ul className="space-y-2.5">
                      {summary.data.applications.map((app) => (
                        <li key={app.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-canvas p-3.5 text-sm">
                          <div>
                            <p className="font-bold text-fg">{app.position_title}</p>
                            <p className="text-xs text-fg-muted">{app.election_title}</p>
                          </div>
                          <div className="flex gap-2 text-xs">
                            <span className="rounded-full bg-card px-2.5 py-0.5 font-semibold text-fg">{app.payment_status}</span>
                            <span className="rounded-full bg-brand-strong/15 px-2.5 py-0.5 font-bold text-success">{app.screening_status}</span>
                          </div>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-sm text-fg-muted">You have not submitted any candidate applications yet.</p>
                  )}
                </section>

                <section className="card space-y-3 p-6">
                  <div className="flex items-center justify-between">
                    <h3 className="text-lg font-bold text-heading">My Apps &amp; Creative Submissions</h3>
                    <Link to="/showcase" className="inline-flex min-h-11 items-center px-2 text-sm font-bold text-link hover:underline">
                      Open Showcase
                    </Link>
                  </div>
                  {summary.data && (summary.data.projects.length > 0 || summary.data.creatives.length > 0) ? (
                    <ul className="space-y-2.5">
                      {summary.data.projects.map((p) => (
                        <li key={`proj-${p.id}`} className="flex items-center justify-between gap-3 rounded-xl bg-canvas p-3.5 text-sm">
                          <div>
                            <p className="font-bold text-fg">{p.title}</p>
                            <p className="text-xs text-fg-muted">App · {p.category_label}</p>
                          </div>
                          <span className="rounded-full bg-card px-2.5 py-0.5 text-xs font-bold text-link">{p.status_label}</span>
                        </li>
                      ))}
                      {summary.data.creatives.map((c) => (
                        <li key={`cre-${c.id}`} className="flex items-center justify-between gap-3 rounded-xl bg-canvas p-3.5 text-sm">
                          <div>
                            <p className="font-bold text-fg">{c.brand_name}</p>
                            <p className="text-xs text-fg-muted">Creative · {c.craft_label}</p>
                          </div>
                          <span className="rounded-full bg-card px-2.5 py-0.5 text-xs font-bold text-link">{c.status_label}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-sm text-fg-muted">No apps or creative profiles submitted yet.</p>
                  )}
                </section>
              </div>
            )}

            {tab === 'security' && (
              <form onSubmit={handlePasswordChange} className="card space-y-5 p-6 sm:p-8">
                <div className="flex items-start gap-3">
                  <CheckCircle2 size={22} className="mt-0.5 shrink-0 text-success" aria-hidden />
                  <div>
                    <h3 className="text-xl font-bold text-heading">Password &amp; Account Security</h3>
                    <p className="mt-0.5 text-sm text-fg-muted">
                      Update your login password anytime. Passwords are hashed using Argon2.
                    </p>
                  </div>
                </div>

                {passwordNotice && (
                  <p
                    role="status"
                    className={`rounded-xl border-2 px-4 py-3 text-sm font-semibold ${
                      passwordNotice.error
                        ? 'border-signal text-signal'
                        : 'border-brand-strong bg-brand-strong/10 text-success'
                    }`}
                  >
                    {passwordNotice.text}
                  </p>
                )}

                <div>
                  <label htmlFor="sec-cur" className="mb-1.5 block text-sm font-semibold">
                    Current Password
                  </label>
                  <input
                    id="sec-cur"
                    type="password"
                    required
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="sec-new" className="mb-1.5 block text-sm font-semibold">
                      New Password
                    </label>
                    <input
                      id="sec-new"
                      type="password"
                      required
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label htmlFor="sec-confirm" className="mb-1.5 block text-sm font-semibold">
                      Confirm New Password
                    </label>
                    <input
                      id="sec-confirm"
                      type="password"
                      required
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                </div>

                <button type="submit" disabled={savingPassword} className="btn-maroon">
                  <KeyRound size={16} aria-hidden />
                  {savingPassword ? 'Updating Password…' : 'Update Password'}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
  )
}
