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
  const response = await fetch(`${API_BASE}${path}`, {
    method,
    credentials: 'include',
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
  const response = await fetch(`${API_BASE}${path}`, {
    method: 'POST',
    credentials: 'include',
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
  const response = await fetch(`${API_BASE}${path}`, {
    method: 'PATCH',
    credentials: 'include',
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

/** Fetch a GET endpoint and track loading and error state. */
export function useApi<T>(path: string | null): ApiState<T> {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState<ApiError | Error | null>(null)
  const [loading, setLoading] = useState(path !== null)
  const [attempt, setAttempt] = useState(0)
  const [silentTick, setSilentTick] = useState(0)

  useEffect(() => {
    if (path === null) return
    const controller = new AbortController()
    const isSilent = silentTick > 0 && attempt === 0 ? true : false
    if (!isSilent) {
      setLoading(true)
      setError(null)
    }
    apiGet<T>(path, controller.signal)
      .then((result) => {
        setData(result)
        setError(null)
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return
        if (!isSilent) setError(err instanceof Error ? err : new Error('Unknown error'))
      })
      .finally(() => {
        if (!controller.signal.aborted && !isSilent) setLoading(false)
      })
    return () => controller.abort()
  }, [path, attempt, silentTick])

  return {
    data,
    error,
    loading,
    retry: () => {
      setSilentTick(0)
      setAttempt((n) => n + 1)
    },
    refreshSilent: () => setSilentTick((n) => n + 1),
  }
}
