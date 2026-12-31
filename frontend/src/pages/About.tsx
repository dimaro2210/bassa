import { ArrowUpRight, Eye, Mail, Quote, Target } from 'lucide-react'
import Avatar from '../components/ui/Avatar'
import EmailBassaForm from '../components/ui/EmailBassaForm'
import PageHero from '../components/ui/PageHero'
import { ScrollSection } from '../components/ui/ScrollMotion'
import SectionHeading from '../components/ui/SectionHeading'
import ShareButton from '../components/ui/ShareButton'
import { TikTokIcon, WhatsAppIcon } from '../components/ui/SocialIcons'
import { ErrorState, SkeletonText } from '../components/ui/States'
import { useApi } from '../lib/api'
import { formatDate } from '../lib/format'
import { ICON } from '../lib/icons'
import { tiktokHandle, useSiteContact } from '../lib/siteContact'
import type { FacultyResponse } from '../lib/types'

export default function About() {
  const contact = useSiteContact()
  const { data, error, loading, retry } = useApi<FacultyResponse>('/faculty/')
  const profile = data?.profile

  return (
    <>
      <PageHero
        title="About the Faculty"
        subtitle={profile?.name ?? 'Faculty of Basic and Applied Sciences'}
        image="/images/newds.webp"
        crumbs={[{ label: 'About' }]}
      />

      <div className="mx-auto max-w-[1100px] px-4 py-12 sm:py-16">
        {loading && <SkeletonText lines={6} />}
        {error && <ErrorState onRetry={retry} />}

        {data && (
          <>
            {profile?.overview && <ScrollSection>
              <section aria-labelledby="overview" className="mb-14">
                <SectionHeading id="overview" title="Overview" align="left" />
                <p className="max-w-prose text-lg leading-relaxed">{profile.overview}</p>
                <div className="mt-6 flex flex-wrap items-center gap-4">
                  <ShareButton title="About the Faculty | Bassa" />
                  <p className="text-sm text-fg-muted">
                    Last updated <time dateTime={profile.updated_at}>{formatDate(profile.updated_at)}</time>
                  </p>
                </div>
              </section>
            </ScrollSection>}

            {(profile?.vision || profile?.mission) && <ScrollSection>
              <section aria-label="Vision and mission" className="mb-14 grid gap-6 md:grid-cols-2">
              {[
                { title: 'Our Vision', text: profile?.vision, icon: Eye },
                { title: 'Our Mission', text: profile?.mission, icon: Target },
              ].filter((item) => item.text).map((item) => (
                <div key={item.title} className="card card-interactive p-8 text-center">
                  <span className="icon-disc mx-auto mb-5 h-20 w-20">
                    <item.icon size={ICON.xl} aria-hidden />
                  </span>
                  <h2 className="mb-3 text-2xl font-bold text-success">{item.title}</h2>
                  <p className="leading-relaxed text-fg-muted">{item.text}</p>
                </div>
              ))}
            </section>
            </ScrollSection>}

            {profile?.dean_name && profile.dean_message && <ScrollSection>
            <section aria-labelledby="dean" className="mb-14">
              <SectionHeading id="dean" title="Message from the Dean" align="left" />
              <figure className="card flex flex-col gap-6 p-6 sm:flex-row sm:p-10">
                <Avatar
                  name={profile.dean_name}
                  photoUrl={profile.dean_photo_url}
                  size="lg"
                  zoomable
                  subtitle={`Dean, ${profile.name}`}
                />
                <div>
                  <Quote className="mb-2 text-link" size={ICON.xl} aria-hidden />
                  <blockquote className="max-w-prose text-lg leading-relaxed">{profile.dean_message}</blockquote>
                  <figcaption className="mt-4 font-bold text-link">
                    {profile.dean_name}
                    <span className="block text-sm font-normal text-fg-muted">Dean, {profile.name}</span>
                  </figcaption>
                </div>
              </figure>
            </section>
            </ScrollSection>}

            <ScrollSection>
            <section aria-labelledby="channels" className="mb-14">
              <SectionHeading
                id="channels"
                title="Official Faculty Channels"
                subtitle="Follow Faculty announcements, campus updates, and official email support."
                align="left"
              />
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                {contact.whatsapp_group_url && (
                <a
                  href={contact.whatsapp_group_url}
                  target="_blank"
                  rel="noreferrer"
                  className="card card-interactive flex items-center justify-between gap-4 p-6"
                >
                  <div className="flex items-center gap-4">
                    <span className="icon-disc h-12 w-12 shrink-0">
                      <WhatsAppIcon size={ICON.lg} />
                    </span>
                    <div>
                      <h3 className="font-bold text-success">Faculty Group</h3>
                      <p className="text-sm text-fg-muted">BASSA WhatsApp chat</p>
                    </div>
                  </div>
                  <ArrowUpRight size={ICON.md} className="shrink-0 text-fg-muted" aria-hidden />
                </a>
                )}

                {contact.whatsapp_channel_url && (
                <a
                  href={contact.whatsapp_channel_url}
                  target="_blank"
                  rel="noreferrer"
                  className="card card-interactive flex items-center justify-between gap-4 p-6"
                >
                  <div className="flex items-center gap-4">
                    <span className="icon-disc h-12 w-12 shrink-0">
                      <WhatsAppIcon size={ICON.lg} />
                    </span>
                    <div>
                      <h3 className="font-bold text-success">WhatsApp Channel</h3>
                      <p className="text-sm text-fg-muted">Verified Faculty updates</p>
                    </div>
                  </div>
                  <ArrowUpRight size={ICON.md} className="shrink-0 text-fg-muted" aria-hidden />
                </a>
                )}

                {contact.tiktok_url && (
                <a
                  href={contact.tiktok_url}
                  target="_blank"
                  rel="noreferrer"
                  className="card card-interactive flex items-center justify-between gap-4 p-6"
                >
                  <div className="flex items-center gap-4">
                    <span className="icon-disc h-12 w-12 shrink-0">
                      <TikTokIcon size={ICON.lg} />
                    </span>
                    <div>
                      <h3 className="font-bold text-success">TikTok</h3>
                      <p className="text-sm text-fg-muted">{tiktokHandle(contact.tiktok_url)}</p>
                    </div>
                  </div>
                  <ArrowUpRight size={ICON.md} className="shrink-0 text-fg-muted" aria-hidden />
                </a>
                )}

                {contact.email && (
                <a
                  href={`mailto:${contact.email}`}
                  className="card card-interactive flex items-center justify-between gap-4 p-6"
                >
                  <div className="flex min-w-0 items-center gap-4">
                    <span className="icon-disc h-12 w-12 shrink-0">
                      <Mail size={ICON.lg} aria-hidden />
                    </span>
                    <div className="min-w-0">
                      <h3 className="font-bold text-success">Official Email</h3>
                      <p className="text-sm text-fg-muted">{contact.email}</p>
                    </div>
                  </div>
                  <ArrowUpRight size={ICON.md} className="shrink-0 text-fg-muted" aria-hidden />
                </a>
                )}
              </div>
              <div className="mt-8">
                <EmailBassaForm title="Email the Faculty Directly" />
              </div>
            </section>
            </ScrollSection>

            {data.history.length > 0 && <ScrollSection>
            <section aria-labelledby="history">
              <SectionHeading id="history" title="Our History" align="left" />
              <ol className="relative ml-3 border-l-4 border-brand/40">
                {data.history.map((event) => (
                  <li key={event.id} className="relative mb-8 pl-8 last:mb-0">
                    <span
                      className="absolute -left-[14px] top-1 h-6 w-6 rounded-full border-4 border-white bg-brand-strong shadow"
                      aria-hidden
                    />
                    <p className="text-xl font-bold text-heading">{event.year}</p>
                    <h3 className="text-lg font-semibold">{event.title}</h3>
                    {event.description && <p className="mt-1 text-fg-muted">{event.description}</p>}
                  </li>
                ))}
              </ol>
            </section>
            </ScrollSection>}
          </>
        )}
      </div>
    </>
  )
}
