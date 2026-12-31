import {
  ArrowRight,
  CircleAlert,
  EyeOff,
  Globe,
  ImagePlus,
  Lightbulb,
  Lock,
  MessageSquarePlus,
  Newspaper,
  Send,
  Sparkles,
  UserCheck,
  X,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { ChangeEvent, FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import EmailBassaForm from '../components/ui/EmailBassaForm'
import PageHero from '../components/ui/PageHero'
import PostCard from '../components/ui/PostCard'
import { SkeletonText } from '../components/ui/States'
import { ApiError, apiPostForm, useApi } from '../lib/api'
import { REFERENCES, isCategory } from '../lib/feedback'
import { useRealtimeRefresh } from '../lib/realtime'
import type { FeedbackCategory, FeedbackReceipt, PostPage } from '../lib/types'
import { firstName, useAuth } from '../lib/useAuth'

const MAX = 2000

const SOCIAL_MODES: {
  value: FeedbackCategory
  label: string
  hint: string
  icon: typeof Lightbulb
}[] = [
  { value: 'SUGGESTION', label: 'Suggestion', hint: 'Recommend an improvement', icon: MessageSquarePlus },
  { value: 'IDEA', label: 'Idea', hint: 'Pitch something new', icon: Lightbulb },
  { value: 'OTHER', label: 'Campus Post', hint: 'Share news or thoughts', icon: Sparkles },
  { value: 'COMPLAINT', label: 'Complaint', hint: 'Raise a concern privately or publicly', icon: CircleAlert },
]

function initialsFor(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'B'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
}

/** S15: Social-media style Student Voice composer with optional picture upload & Campus Blog publishing. */
export default function Voice() {
  const { me } = useAuth()
  const location = useLocation()
  const [params] = useSearchParams()
  const navigate = useNavigate()

  const presetCategory = params.get('category')
  const initialCategory: FeedbackCategory = isCategory(presetCategory) ? presetCategory : 'SUGGESTION'
  const reference = params.get('ref') ?? ''
  const referenceLabel = REFERENCES[reference]

  const [category, setCategory] = useState<FeedbackCategory>(initialCategory)
  const [title, setTitle] = useState('')
  const [message, setMessage] = useState('')
  const [anonymous, setAnonymous] = useState(false)
  const [shareToBlog, setShareToBlog] = useState(initialCategory !== 'COMPLAINT')
  const [imageFile, setImageFile] = useState<File | null>(null)
  const [imagePreview, setImagePreview] = useState<string | null>(null)
  const [website, setWebsite] = useState('')
  const [errorText, setErrorText] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const fileInputRef = useRef<HTMLInputElement>(null)
  const errorRef = useRef<HTMLDivElement>(null)

  const recentBlog = useApi<PostPage>('/blog/?page=1')
  useRealtimeRefresh('blog', recentBlog.refreshSilent)

  useEffect(() => {
    if (errorText) errorRef.current?.focus()
  }, [errorText])

  if (me === null) {
    return (
      <>
        <PageHero
          title="Student Voice"
          subtitle="Share your thoughts, suggestions, or campus photos with the Faculty community."
          image="/images/student-voice.webp"
          crumbs={[{ label: 'Student Voice' }]}
        />
        <section className="mx-auto max-w-2xl px-4 py-10 sm:py-14">
          <SkeletonText lines={5} />
        </section>
      </>
    )
  }

  if (!me.authenticated) {
    const nextUrl = `${location.pathname}${location.search}`
    return <Navigate to={`/login?next=${encodeURIComponent(nextUrl)}`} replace />
  }

  const fName = firstName(me) || 'there'
  const authorSub =
    me.student
      ? `${me.student.level} · ${me.student.department_name || 'Faculty of Basic & Applied Sciences'}`
      : me.branch_title || me.roles.join(' · ') || 'BASSA Member'

  function selectCategory(nextCat: FeedbackCategory) {
    setCategory(nextCat)
    if (nextCat === 'COMPLAINT') {
      setShareToBlog(false)
    } else {
      setShareToBlog(true)
    }
  }

  function handleImageSelect(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0] ?? null
    if (!file) return
    if (file.size > 5 * 1024 * 1024) {
      setErrorText('Please choose an image smaller than 5 MB.')
      e.target.value = ''
      return
    }
    setErrorText(null)
    setImageFile(file)
    const reader = new FileReader()
    reader.onload = () => setImagePreview(typeof reader.result === 'string' ? reader.result : null)
    reader.readAsDataURL(file)
  }

  function removeImage() {
    setImageFile(null)
    setImagePreview(null)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    setErrorText(null)

    if (message.trim().length < 10) {
      setErrorText('Write at least 10 characters so everyone can understand your post.')
      return
    }

    setSubmitting(true)
    try {
      const form = new FormData()
      form.append('category', category)
      if (title.trim()) form.append('title', title.trim())
      form.append('message', message.trim())
      form.append('is_anonymous', anonymous ? 'true' : 'false')
      form.append('share_to_blog', shareToBlog ? 'true' : 'false')
      if (!anonymous && me?.authenticated) {
        form.append('contact_name', me.name)
        if (me.email) form.append('contact_email', me.email)
      }
      if (referenceLabel) form.append('reference', reference)
      if (imageFile) form.append('image', imageFile)
      if (website) form.append('website', website)

      const receipt = await apiPostForm<FeedbackReceipt>('/feedback/', form)
      navigate('/voice/submitted', { state: receipt })
    } catch (err) {
      if (err instanceof ApiError && err.status === 429) {
        setErrorText('You have posted several times in a short period. Wait an hour, then try again.')
      } else if (err instanceof ApiError) {
        const firstField = Object.values(err.fields)[0]?.[0]
        setErrorText(firstField || err.message)
      } else {
        setErrorText("Couldn't publish your post. Check your connection and try again.")
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <>
      <PageHero
        title="Student Voice"
        subtitle="Post ideas, suggestions, campus moments, or complaints—share openly to the Campus Blog or privately with BASSA."
        image="/images/student-voice.webp"
        crumbs={[{ label: 'Student Voice' }]}
      />

      <section className="mx-auto max-w-3xl space-y-10 px-4 py-8 sm:py-12">
        {/* Top quick links bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <Link to="/blog" className="btn-outline px-4 py-2 text-xs sm:text-sm">
              <Newspaper size={15} aria-hidden />
              View Campus Blog
            </Link>
            <Link to="/account" className="btn-outline px-4 py-2 text-xs sm:text-sm">
              My Posts &amp; Suggestions
            </Link>
          </div>
          <Link
            to="/voice/status"
            className="inline-flex min-h-11 items-center text-sm font-semibold text-link hover:underline"
          >
            Track by ID <ArrowRight size={15} className="ml-1" aria-hidden />
          </Link>
        </div>

        {/* Social Media Style Post Composer Card */}
        <form data-tour="voice-composer" onSubmit={submit} noValidate className="card overflow-hidden border border-line p-0 shadow-float">
          {/* Author Header */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4 sm:px-6">
            <div className="flex items-center gap-3">
              {anonymous ? (
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-fg-muted/15 text-fg-muted ring-1 ring-line">
                  <EyeOff size={20} aria-hidden />
                </span>
              ) : me.avatar_url ? (
                <img
                  src={me.avatar_url}
                  alt={me.name}
                  className="h-12 w-12 shrink-0 rounded-full object-cover ring-2 ring-brand/40"
                />
              ) : (
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-brand-strong text-sm font-extrabold text-white">
                  {initialsFor(me.name)}
                </span>
              )}

              <div>
                <p className="text-sm font-bold text-fg sm:text-base">
                  {anonymous ? 'Anonymous Student' : me.name}
                </p>
                <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-fg-muted">
                  <span>{anonymous ? 'Hidden from profile & public feed author' : authorSub}</span>
                </div>
              </div>
            </div>

            {/* Audience badge */}
            <button
              type="button"
              onClick={() => setShareToBlog((prev) => !prev)}
              aria-pressed={shareToBlog}
              title="Toggle whether this post appears on the public Campus Blog"
              className={`inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold transition-colors ${
                shareToBlog
                  ? 'border-brand-strong bg-brand-strong/10 text-success'
                  : 'border-line bg-canvas text-fg-muted hover:text-fg'
              }`}
            >
              {shareToBlog ? <Globe size={13} aria-hidden /> : <Lock size={13} aria-hidden />}
              {shareToBlog ? 'Public · Campus Blog' : 'Private · BASSA Moderators'}
            </button>
          </div>

          <div className="space-y-4 p-5 sm:p-6">
            {errorText && (
              <div
                ref={errorRef}
                tabIndex={-1}
                role="alert"
                className="rounded-xl border-2 border-signal bg-signal/5 px-4 py-3 text-sm font-semibold text-signal"
              >
                {errorText}
              </div>
            )}

            {referenceLabel && (
              <p className="rounded-xl bg-canvas px-3.5 py-2 text-xs font-semibold text-fg-muted">
                Topic: <span className="text-fg">{referenceLabel}</span>
              </p>
            )}

            {/* Category Tag Pills */}
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Post type">
              {SOCIAL_MODES.map((opt) => {
                const Icon = opt.icon
                const active = category === opt.value
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => selectCategory(opt.value)}
                    title={opt.hint}
                    className={`inline-flex min-h-11 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors sm:text-sm ${
                      active
                        ? 'bg-uat-blue text-white shadow-sm'
                        : 'border border-line bg-canvas text-fg-muted hover:border-link/50 hover:text-fg'
                    }`}
                  >
                    <Icon size={14} aria-hidden />
                    {opt.label}
                  </button>
                )
              })}
            </div>

            {/* Optional headline */}
            <input
              type="text"
              maxLength={160}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Headline (optional) — e.g. Wi-Fi suggestion for the Science Library"
              aria-label="Optional headline"
              className="min-h-11 w-full rounded-xl border border-line bg-canvas px-4 py-2.5 text-sm font-semibold text-fg outline-none transition-colors placeholder:font-normal placeholder:text-fg-muted focus:border-link"
            />

            {/* Main borderless social post textarea */}
            <div>
              <textarea
                id="message"
                rows={4}
                maxLength={MAX}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder={`What's on your mind, ${fName}? Share a suggestion, campus story, or question...`}
                aria-label="Write your post"
                className="w-full resize-y bg-transparent text-base leading-relaxed text-fg outline-none placeholder:text-fg-muted sm:text-lg"
              />
              <div className="mt-1 flex items-center justify-between text-xs text-fg-muted">
                <span>
                  {shareToBlog
                    ? 'Everyone can read this on the Campus Blog, and it stays on your Profile.'
                    : 'Only BASSA moderators see private submissions.'}
                </span>
                <span className="tabular-nums">
                  {message.length} / {MAX}
                </span>
              </div>
            </div>

            {/* Picture Preview Card */}
            {imagePreview && (
              <div className="relative overflow-hidden rounded-2xl border border-line bg-canvas">
                <img
                  src={imagePreview}
                  alt="Selected upload preview"
                  className="max-h-96 w-full object-cover"
                />
                <button
                  type="button"
                  onClick={removeImage}
                  aria-label="Remove attached picture"
                  className="absolute right-3 top-3 flex h-11 w-11 items-center justify-center rounded-full bg-black/70 text-white backdrop-blur-md transition-colors hover:bg-black"
                >
                  <X size={17} aria-hidden />
                </button>
              </div>
            )}

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleImageSelect}
              className="hidden"
              aria-label="Attach a picture to your post"
            />

            {/* Spam trap */}
            <div aria-hidden className="absolute -left-[9999px] h-px w-px overflow-hidden">
              <label htmlFor="website">Website</label>
              <input id="website" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
            </div>
          </div>

          {/* Social Composer Bottom Action Bar */}
          <div data-tour="voice-actions" className="flex flex-wrap items-center justify-between gap-3 border-t border-line bg-canvas/60 px-5 py-3.5 sm:px-6">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-line bg-card px-3.5 py-2 text-xs font-bold text-fg transition-colors hover:border-brand-strong hover:text-success sm:text-sm"
              >
                <ImagePlus size={17} className="text-success" aria-hidden />
                {imageFile ? 'Change Picture' : 'Photo / Picture'}
              </button>

              <button
                type="button"
                role="switch"
                aria-checked={anonymous}
                onClick={() => setAnonymous((prev) => !prev)}
                className={`inline-flex min-h-11 items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-bold transition-colors sm:text-sm ${
                  anonymous
                    ? 'border-uat-blue bg-uat-blue/10 text-link'
                    : 'border-line bg-card text-fg-muted hover:text-fg'
                }`}
              >
                {anonymous ? <EyeOff size={16} aria-hidden /> : <UserCheck size={16} className="text-link" aria-hidden />}
                {anonymous ? 'Anonymous: On' : `As ${fName}`}
              </button>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="btn-maroon min-h-11 px-6 py-2 text-sm disabled:cursor-wait disabled:opacity-70"
            >
              <Send size={16} aria-hidden />
              {submitting ? 'Posting…' : shareToBlog ? 'Post & Submit' : 'Send to BASSA'}
            </button>
          </div>
        </form>

        {/* Live Community Feed Preview (Blog posts from peers & yourself) */}
        {recentBlog.data && recentBlog.data.results.length > 0 && (
          <section aria-labelledby="voice-feed-heading" className="space-y-5 pt-2">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 id="voice-feed-heading" className="text-2xl font-bold text-heading">
                  Recent Campus Blog Posts
                </h2>
                <p className="text-sm text-fg-muted">
                  Public suggestions, campus stories, and updates shared across the Faculty.
                </p>
              </div>
              <Link to="/blog" className="link-underline text-sm">
                See all in Blog <ArrowRight size={15} aria-hidden />
              </Link>
            </div>

            <ul className="grid gap-5 sm:grid-cols-2">
              {recentBlog.data.results.slice(0, 4).map((post) => (
                <li key={post.slug}>
                  <PostCard post={post} headingLevel="h3" />
                </li>
              ))}
            </ul>
          </section>
        )}

        <EmailBassaForm title="Prefer Email? Send Directly to uatbassa@gmail.com" />
      </section>
    </>
  )
}
