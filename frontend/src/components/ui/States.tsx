import { CloudOff, Inbox, RefreshCw } from 'lucide-react'
import type { ReactNode } from 'react'
import { ICON } from '../../lib/icons'

export function SkeletonCards({ count = 3 }: { count?: number }) {
  return (
    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true" aria-label="Loading">
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="rounded-card bg-card p-6 shadow-card">
          <div className="skeleton mb-4 h-14 w-14 rounded-full" />
          <div className="skeleton mb-3 h-6 w-2/3" />
          <div className="skeleton mb-2 h-4 w-full" />
          <div className="skeleton h-4 w-5/6" />
        </div>
      ))}
    </div>
  )
}

export function SkeletonText({ lines = 4 }: { lines?: number }) {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Loading">
      {Array.from({ length: lines }, (_, index) => (
        <div key={index} className="skeleton h-4" style={{ width: `${95 - index * 8}%` }} />
      ))}
    </div>
  )
}

interface ErrorStateProps {
  message?: string
  onRetry?: () => void
}

export function ErrorState({ message, onRetry }: ErrorStateProps) {
  return (
    <div role="alert" className="rounded-card bg-card p-8 text-center shadow-card">
      <CloudOff className="mx-auto mb-3 text-heading" size={ICON.xxl} aria-hidden />
      <p className="text-lg font-semibold text-fg">This content didn't load.</p>
      <p className="mt-1 text-fg-muted">
        {message ?? 'Check your internet connection, then try again.'}
      </p>
      {onRetry && (
        <button type="button" onClick={onRetry} className="btn-outline mt-5">
          <RefreshCw size={ICON.md} aria-hidden />
          Try Again
        </button>
      )}
    </div>
  )
}

interface EmptyStateProps {
  title: string
  children?: ReactNode
}

export function EmptyState({ title, children }: EmptyStateProps) {
  return (
    <div className="rounded-card border-2 border-dashed border-line bg-card p-8 text-center">
      <Inbox className="mx-auto mb-3 text-fg-muted" size={ICON.xxl} aria-hidden />
      <p className="text-lg font-semibold">{title}</p>
      {children && <div className="mt-2 text-fg-muted">{children}</div>}
    </div>
  )
}
