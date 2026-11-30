import { useCallback, useEffect, useMemo, useState } from 'react'
import type { DgError } from 'dgclient'
import { useConfig } from 'dgclient/react'
import { CURRENCIES, type Currency } from './format'

export interface Settings {
  storeName: string
  currency: Currency
  taxRate: number
}

/** What the manifest's `config` declares: the values used until the first fetch, and when a setting has another type. */
const DEFAULTS = { storeName: 'Grocer', currency: 'USD', taxRate: 0 }

/**
 * Remote config: settings declared in `public/manifest.webmanifest` under `config`, changed from My apps -> Config.
 * `useConfig` also opens the live connection, so a saved setting reaches this page within a second.
 */
export function useSettings(): Settings {
  const raw = useConfig(DEFAULTS)
  return useMemo(
    () => ({
      storeName: raw.storeName || DEFAULTS.storeName,
      currency: (CURRENCIES as readonly string[]).includes(raw.currency) ? (raw.currency as Currency) : 'USD',
      taxRate: raw.taxRate,
    }),
    [raw],
  )
}

interface InstallEvent extends Event {
  prompt(): Promise<void>
}

/** The browser's install prompt, where it offers one (Chrome, Edge, Android). Safari uses its own Share menu. */
export function useInstallPrompt() {
  const [event, setEvent] = useState<InstallEvent | null>(null)
  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault()
      setEvent(e as InstallEvent)
    }
    addEventListener('beforeinstallprompt', handler)
    return () => removeEventListener('beforeinstallprompt', handler)
  }, [])
  const promptInstall = useCallback(async () => {
    if (!event) return
    await event.prompt()
    setEvent(null)
  }, [event])
  return { canInstall: !!event, promptInstall }
}

/** A readable message for every failed SDK call (`DgError.code`) and for network failures. */
export function errorText(e: unknown): string {
  if (e instanceof TypeError) return 'Could not reach the app backend. Check your connection and try again.'
  const { code } = (e ?? {}) as Partial<DgError>
  switch (code) {
    case 'unauthorized':
      return 'Your session ended. Sign in again.'
    case 'forbidden':
      return 'You are not allowed to do that.'
    case 'quota_exceeded':
      return 'You have reached the data limit for this app.'
    case 'doc_too_large':
      return 'That item is too large to save.'
    case 'invalid_data':
      return 'Those values are not valid.'
    case 'invalid_query':
      return 'That search is not valid.'
    case 'not_found':
      return 'That item no longer exists.'
    default:
      return 'Something went wrong. The backend only exists on dg.run: upload the app (or use the dev proxy) to try it.'
  }
}
