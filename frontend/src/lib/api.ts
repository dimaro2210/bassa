import { useEffect, useState } from 'react'

// In development Vite proxies /api to Django (see vite.config.ts).
// In production set VITE_API_URL, for example https://api.bassa.uat.com/api
const API_BASE = (import.meta.env.VITE_API_URL as string | undefined) ?? '/api'

export class ApiError extends Error {
  status: number
  /** Field errors from Django REST Framework, for example { message: ['Too short'] }. */
  fields: Record<string, string[]>
  constructor(status: number, message: string, fields: Record<string, string[]> = {}) {
    super(message)
    this.status = status
    this.fields = fields
  }
}

// Answers already fetched in this tab. A page shows them at once and refreshes
// them in the background. Kept in memory only, and emptied whenever something
// is changed or the person logs in or out, so nobody sees another's data.
const MAX_CACHED = 60
const cache = new Map<string, unknown>()
let cacheGeneration = 0

export function clearApiCache(): void {
  cache.clear()
  cacheGeneration += 1
}

function remember(path: string, data: unknown): void {
  cache.delete(path)
  cache.set(path, data)
  if (cache.size > MAX_CACHED) cache.delete(cache.keys().next().value as string)
}

export async function apiGet<T>(path: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: { Accept: 'application/json' },
    credentials: 'include',
    signal,
  })
  if (!response.ok) {
    throw new ApiError(response.status, `Request failed (${response.status})`)
  }
  return (await response.json()) as T
}

function csrfToken(): string {
  const match = document.cookie.match(/(?:^|;\s*)csrftoken=([^;]+)/)
  return match ? decodeURIComponent(match[1]) : ''
}

/** Every change goes through here: send it, then drop cached answers. */
async function send(path: string, init: RequestInit): Promise<Response> {
  try {
    return await fetch(`${API_BASE}${path}`, { credentials: 'include', ...init })
  } finally {
    clearApiCache()
  }
}

async function parseErrorResponse(response: Response): Promise<never> {
  let detail = `Request failed (${response.status})`
  const fields: Record<string, string[]> = {}
  try {
    const data = (await response.json()) as Record<string, unknown>
    for (const [key, value] of Object.entries(data)) {
      if (key === 'detail' && typeof value === 'string') detail = value
      else if (Array.isArray(value)) fields[key] = value.map(String)
    }
  } catch {
    // No JSON body.
  }
  throw new ApiError(response.status, detail, fields)
}

async function apiJsonRequest<T>(method: 'POST' | 'PATCH' | 'DELETE', path: string, body?: unknown): Promise<T | null> {
  const response = await send(path, {
    method,
    headers: {
      Accept: 'application/json',
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      'X-CSRFToken': csrfToken(),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  if (!response.ok) return parseErrorResponse(response)
  return response.status === 204 ? null : ((await response.json()) as T)
}

/**
 * POST JSON with the Django session cookie and CSRF token. Throws ApiError
 * with the server's "detail" message when the request fails.
 */
export function apiPost<T>(path: string, body?: unknown): Promise<T | null> {
  return apiJsonRequest<T>('POST', path, body)
}

export function apiPatch<T>(path: string, body?: unknown): Promise<T | null> {
  return apiJsonRequest<T>('PATCH', path, body)
}

export async function apiDelete(path: string): Promise<void> {
  await apiJsonRequest<void>('DELETE', path)
}

export async function apiPostForm<T>(path: string, body: FormData): Promise<T> {
  const response = await send(path, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'X-CSRFToken': csrfToken(),
    },
    body,
  })
  if (!response.ok) return parseErrorResponse(response)
  return (await response.json()) as T
}

export async function apiPatchForm<T>(path: string, body: FormData): Promise<T> {
  const response = await send(path, {
    method: 'PATCH',
    headers: {
      Accept: 'application/json',
      'X-CSRFToken': csrfToken(),
    },
    body,
  })
  if (!response.ok) return parseErrorResponse(response)
  return (await response.json()) as T
}

export interface ApiState<T> {
  data: T | null
  error: ApiError | Error | null
  loading: boolean
  retry: () => void
  refreshSilent: () => void
}

interface Entry<T> {
  path: string | null
  data: T | null
  error: ApiError | Error | null
}

function initialEntry<T>(path: string | null): Entry<T> {
  return { path, data: path === null ? null : ((cache.get(path) as T | undefined) ?? null), error: null }
}

/** Fetch a GET endpoint and track loading and error state. Shows a cached answer first if there is one. */
export function useApi<T>(path: string | null): ApiState<T> {
  const [entry, setEntry] = useState<Entry<T>>(() => initialEntry<T>(path))
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (path === null) return
    const controller = new AbortController()
    const generation = cacheGeneration
    apiGet<T>(path, controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return
        if (generation === cacheGeneration) remember(path, data)
        setEntry({ path, data, error: null })
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return
        const error = err instanceof Error ? err : new Error('Unknown error')
        // Keep showing what is already on screen if only a background refresh failed.
        setEntry((prev) => (prev.path === path && prev.data !== null ? prev : { path, data: null, error }))
      })
    return () => controller.abort()
  }, [path, attempt])

  // A new path shows its own cached answer, never the previous path's data.
  const current = entry.path === path ? entry : initialEntry<T>(path)
  return {
    data: current.data,
    error: current.error,
    loading: path !== null && current.data === null && current.error === null,
    retry: () => {
      setEntry((prev) => ({ ...prev, error: null }))
      setAttempt((n) => n + 1)
    },
    refreshSilent: () => setAttempt((n) => n + 1),
  }
}
