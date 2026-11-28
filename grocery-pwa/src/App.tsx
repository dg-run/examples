import { useEffect, useRef, useState } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { AlertCircle, Download, ListChecks, LogIn, LogOut, Moon, RefreshCw, ScanLine, Sun, WifiOff, X } from 'lucide-react'
import { Badge, Button } from '@/components/ui'
import ListView from '@/components/list-view'
import ScannerView from '@/components/scanner-view'
import { useOnline, useTheme, useUser } from 'dgclient/react'
import { errorText, useInstallPrompt, useSettings } from '@/lib/hooks'
import { useList } from '@/lib/use-list'
import { cn } from '@/lib/utils'

type Tab = 'scan' | 'list'

const UPDATE_CHECK_MS = 30 * 60 * 1000

export default function App() {
  const { user, ready, signIn: dgSignIn, signOut: dgSignOut } = useUser()
  const online = useOnline()
  const settings = useSettings()
  const { dark, toggle: toggleTheme } = useTheme()
  const { canInstall, promptInstall } = useInstallPrompt()
  const list = useList()

  const [tab, setTab] = useState<Tab>(() =>
    new URLSearchParams(location.search).get('tab') === 'list' ? 'list' : 'scan',
  )
  const [authError, setAuthError] = useState('')
  const swRegistration = useRef<ServiceWorkerRegistration | null>(null)

  const {
    needRefresh: [needRefresh],
    offlineReady: [offlineReady, setOfflineReady],
    updateServiceWorker,
  } = useRegisterSW({
    immediate: true,
    onRegisteredSW(_url, registration) {
      swRegistration.current = registration ?? null
    },
  })

  // An installed app can stay open for days: ask for a new service worker when it comes back to the foreground.
  useEffect(() => {
    let checking = false
    const check = async () => {
      const registration = swRegistration.current
      if (!registration || checking || !navigator.onLine) return
      checking = true
      try {
        await registration.update()
      } catch {
        // offline or a transient error; the next check retries
      } finally {
        checking = false
      }
    }
    const onVisible = () => {
      if (document.visibilityState === 'visible') void check()
    }
    document.addEventListener('visibilitychange', onVisible)
    addEventListener('online', check)
    const timer = setInterval(() => void check(), UPDATE_CHECK_MS)
    return () => {
      document.removeEventListener('visibilitychange', onVisible)
      removeEventListener('online', check)
      clearInterval(timer)
    }
  }, [])

  const count = list.lines.reduce((n, line) => n + line.qty, 0)

  async function signIn() {
    setAuthError('')
    try {
      await dgSignIn()
    } catch (e) {
      setAuthError(errorText(e))
    }
  }

  async function signOut() {
    setAuthError('')
    try {
      await dgSignOut()
    } catch (e) {
      setAuthError(errorText(e))
    }
  }

  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-10 border-b bg-background/90 backdrop-blur">
        <div className="mx-auto flex max-w-2xl items-center gap-3 px-4 py-3">
          <div className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary text-primary-foreground">
            <ScanLine className="size-5" />
          </div>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-lg font-semibold leading-tight">{settings.storeName}</h1>
            <p className="truncate text-xs text-muted-foreground">Barcode and QR shopping list</p>
          </div>
          {!online && (
            <Badge className="gap-1" title="No connection">
              <WifiOff className="size-3" /> Offline
            </Badge>
          )}
          {canInstall && (
            <Button size="sm" variant="outline" onClick={() => void promptInstall()}>
              <Download className="size-4" /> Install
            </Button>
          )}
          <Button size="icon" variant="ghost" aria-label="Toggle theme" title="Toggle theme" onClick={toggleTheme}>
            {dark ? <Sun className="size-4" /> : <Moon className="size-4" />}
          </Button>
        </div>
      </header>

      <main className="mx-auto flex max-w-2xl flex-col gap-4 px-4 pb-28 pt-4">
        {needRefresh && (
          <div role="status" className="flex items-center justify-between gap-2 rounded-lg border bg-muted p-3 text-sm">
            <span>A new version is available.</span>
            <Button size="sm" onClick={() => void updateServiceWorker(true)}>
              <RefreshCw className="size-4" /> Reload
            </Button>
          </div>
        )}
        {offlineReady && (
          <div role="status" className="flex items-center justify-between gap-2 rounded-lg border bg-muted p-3 text-sm">
            <span>Ready to open offline.</span>
            <Button size="icon" variant="ghost" aria-label="Dismiss" onClick={() => setOfflineReady(false)}>
              <X className="size-4" />
            </Button>
          </div>
        )}

        <div className="flex items-center justify-between gap-2 rounded-lg border bg-muted/40 px-3 py-2 text-sm">
          {!ready ? (
            <span className="text-muted-foreground">Loading…</span>
          ) : user ? (
            <>
              <span className="min-w-0 truncate">
                Signed in as <strong className="font-medium">{user.email}</strong>
              </span>
              <Button size="sm" variant="ghost" onClick={() => void signOut()}>
                <LogOut className="size-4" /> Sign out
              </Button>
            </>
          ) : (
            <>
              <span className="min-w-0 truncate text-muted-foreground">Sign in to save your list and add prices.</span>
              <Button size="sm" onClick={() => void signIn()}>
                <LogIn className="size-4" /> Sign in
              </Button>
            </>
          )}
        </div>
        {authError && (
          <p role="alert" className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive">
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
            {authError}
          </p>
        )}

        {tab === 'scan' ? (
          <ScannerView user={user} settings={settings} onAdd={list.add} onSignIn={signIn} />
        ) : (
          <ListView
            user={user}
            settings={settings}
            list={list}
            online={online}
            onSignIn={signIn}
            onScan={() => setTab('scan')}
          />
        )}
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-10 border-t bg-background/95 backdrop-blur">
        <div className="mx-auto grid max-w-2xl grid-cols-2 pb-[env(safe-area-inset-bottom)]">
          <button
            type="button"
            onClick={() => setTab('scan')}
            aria-current={tab === 'scan' ? 'page' : undefined}
            className={cn(
              'flex flex-col items-center gap-1 py-2.5 text-xs font-medium transition-colors',
              tab === 'scan' ? 'text-primary' : 'text-muted-foreground hover:text-foreground',
            )}
          >
            <ScanLine className="size-5" />
            Scan
          </button>
          <button
            type="button"
            onClick={() => setTab('list')}
            aria-current={tab === 'list' ? 'page' : undefined}
            className={cn(
              'flex flex-col items-center gap-1 py-2.5 text-xs font-medium transition-colors',
              tab === 'list' ? 'text-primary' : 'text-muted-foreground hover:text-foreground',
            )}
          >
            <span className="relative">
              <ListChecks className="size-5" />
              {count > 0 && (
                <span className="absolute -end-2 -top-2 grid min-w-4 place-items-center rounded-full bg-primary px-1 text-[10px] leading-4 text-primary-foreground">
                  {count > 99 ? '99+' : count}
                </span>
              )}
            </span>
            List
          </button>
        </div>
      </nav>
    </div>
  )
}
