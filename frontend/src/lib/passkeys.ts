import { useEffect, useState } from 'react'
import { ApiError, apiPost } from './api'
import type { Me } from './types'

export interface Passkey {
  id: number
  device: string
  created_at: string
  last_used_at: string | null
}

interface Options {
  challenge: string
  user?: { id: string; name: string; displayName: string }
  excludeCredentials?: { id: string; type: 'public-key' }[]
  allowCredentials?: { id: string; type: 'public-key' }[]
}

const toBytes = (text: string) =>
  Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (letter) => letter.charCodeAt(0))

const toText = (bytes: ArrayBuffer | null) =>
  bytes && btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')

const ready = (list: Options['allowCredentials']) => list?.map((item) => ({ ...item, id: toBytes(item.id) }))

/** True when this device has a fingerprint reader, face unlock or screen lock that browsers can use. */
export function useCanUsePasskeys(): boolean | null {
  const [can, setCan] = useState<boolean | null>(null)
  useEffect(() => {
    const check = window.PublicKeyCredential?.isUserVerifyingPlatformAuthenticatorAvailable?.()
    if (!check) setCan(false)
    else check.then(setCan, () => setCan(false))
  }, [])
  return can
}

/** What to show when it fails. Closing the phone's box is not worth an error, so that gives null. */
export function passkeyProblem(error: unknown): string | null {
  if (error instanceof ApiError) return error.message
  const name = error instanceof DOMException ? error.name : ''
  if (name === 'NotAllowedError' || name === 'AbortError') return null
  if (name === 'InvalidStateError') return 'This device is already set up.'
  return 'That did not work. Try again, or use your password.'
}

export async function addPasskey(password: string): Promise<void> {
  const options = (await apiPost<Options>('/auth/passkeys/add/', { password }))!
  const made = (await navigator.credentials.create({
    publicKey: {
      ...options,
      challenge: toBytes(options.challenge),
      user: { ...options.user!, id: toBytes(options.user!.id) },
      excludeCredentials: ready(options.excludeCredentials),
    } as unknown as PublicKeyCredentialCreationOptions,
  })) as PublicKeyCredential
  const answer = made.response as AuthenticatorAttestationResponse
  await apiPost('/auth/passkeys/add/finish/', {
    credential: {
      id: made.id,
      rawId: toText(made.rawId),
      type: made.type,
      response: { clientDataJSON: toText(answer.clientDataJSON), attestationObject: toText(answer.attestationObject) },
    },
  })
}

export async function signInWithPasskey(): Promise<Me | null> {
  const options = (await apiPost<Options>('/auth/passkey-login/start/'))!
  const found = (await navigator.credentials.get({
    publicKey: {
      ...options,
      challenge: toBytes(options.challenge),
      allowCredentials: ready(options.allowCredentials),
    } as unknown as PublicKeyCredentialRequestOptions,
  })) as PublicKeyCredential
  const answer = found.response as AuthenticatorAssertionResponse
  return apiPost<Me>('/auth/passkey-login/finish/', {
    credential: {
      id: found.id,
      rawId: toText(found.rawId),
      type: found.type,
      response: {
        clientDataJSON: toText(answer.clientDataJSON),
        authenticatorData: toText(answer.authenticatorData),
        signature: toText(answer.signature),
        userHandle: toText(answer.userHandle),
      },
    },
  })
}
