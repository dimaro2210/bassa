import { AlertTriangle, Download, ExternalLink, FileText } from 'lucide-react'
import { Link } from 'react-router-dom'
import PageHero from '../components/ui/PageHero'
import SectionHeading from '../components/ui/SectionHeading'
import { EmptyState, ErrorState, SkeletonText } from '../components/ui/States'
import { ApiError, useApi } from '../lib/api'
import { formatDate } from '../lib/format'
import type { Constitution as ConstitutionData } from '../lib/types'
import { ICON } from '../lib/icons'

export default function Constitution() {
  const { data, error, loading, retry } = useApi<ConstitutionData>('/constitution/')
  const notPublished = error instanceof ApiError && error.status === 404

  return (
    <>
      <PageHero
        title="Constitution"
        subtitle="The rules that govern the Basic and Applied Sciences Student Association."
        image="/images/constitution-gavel.webp"
        crumbs={[{ label: 'Constitution' }]}
      />

      <div className="mx-auto max-w-[1100px] px-4 py-12 sm:py-16">
        {loading && <SkeletonText lines={6} />}
        {notPublished && <EmptyState title="The constitution has not been published yet." />}
        {error && !notPublished && <ErrorState onRetry={retry} />}

        {data && (
          <div className="grid gap-8 lg:grid-cols-[300px_1fr]">
            <aside className="space-y-6">
              <div className="card p-6">
                <span className="icon-disc mb-4 h-14 w-14">
                  <FileText size={ICON.lg} aria-hidden />
                </span>
                <h2 className="text-xl font-bold text-success">{data.title}</h2>
                <p className="mt-1 text-fg-muted">{data.version_label}</p>
                <p className="mt-1 text-sm">
                  Version date: <time dateTime={data.version_date}>{formatDate(data.version_date)}</time>
                </p>
                <div className="mt-5 flex flex-col gap-3">
                  {data.file_url ? (
                    <>
                      <a href={data.file_url} download className="btn-maroon">
                        <Download size={ICON.md} aria-hidden /> Download PDF
                      </a>
                      <a href={data.file_url} target="_blank" rel="noreferrer" className="btn-outline">
                        <ExternalLink size={ICON.md} aria-hidden /> Open in New Tab
                      </a>
                    </>
                  ) : (
                    <p className="text-sm text-fg-muted">The PDF will be available for download soon.</p>
                  )}
                  <Link
                    to="/voice?category=OTHER&ref=constitution"
                    className="inline-flex min-h-11 items-center gap-2 font-semibold text-link hover:underline"
                  >
                    <AlertTriangle size={ICON.md} aria-hidden /> Report an Error
                  </Link>
                </div>
              </div>

              {data.table_of_contents.length > 0 && (
                <nav aria-label="Table of contents" className="card p-6">
                  <p className="mb-3 eyebrow">Contents</p>
                  <ol className="space-y-1">
                    {data.table_of_contents.map((entry) => (
                      <li key={entry.title}>
                        {data.file_url ? (
                          <a
                            href={`${data.file_url}#page=${entry.page}`}
                            target="constitution-viewer"
                            className="flex min-h-11 items-center justify-between gap-3 rounded-lg px-2 text-link transition-colors duration-150 hover:bg-canvas"
                          >
                            <span>{entry.title}</span>
                            <span className="text-sm tabular-nums text-fg-muted">p. {entry.page}</span>
                          </a>
                        ) : (
                          <p className="flex min-h-11 items-center justify-between gap-3 px-2">
                            <span>{entry.title}</span>
                            <span className="text-sm tabular-nums text-fg-muted">p. {entry.page}</span>
                          </p>
                        )}
                      </li>
                    ))}
                  </ol>
                </nav>
              )}
            </aside>

            <section aria-label="Document">
              <SectionHeading title="Read the Constitution" align="left" />
              {data.file_url ? (
                <iframe
                  name="constitution-viewer"
                  src={data.file_url}
                  title={`${data.title} PDF`}
                  className="h-[75vh] w-full rounded-card border-0 bg-white shadow-card"
                />
              ) : (
                <EmptyState title="The PDF has not been uploaded yet.">
                  An administrator can upload it in the admin under Constitution versions.
                </EmptyState>
              )}
            </section>
          </div>
        )}
      </div>
    </>
  )
}
