import { useState } from 'react'
import type { DgUser } from 'dgclient'
import { AlertCircle, ListChecks, Loader2, LogIn, Minus, Plus, ScanLine, ShoppingBasket, Trash2, WifiOff } from 'lucide-react'
import { Badge, Button, Card, CardContent } from '@/components/ui'
import { money } from '@/lib/format'
import { errorText, type Settings } from '@/lib/hooks'
import { useList, type Line } from '@/lib/use-list'

interface Props {
  user: DgUser | null
  settings: Settings
  list: ReturnType<typeof useList>
  online: boolean
  onSignIn: () => void
  onScan: () => void
}

function Summary({ lines, settings }: { lines: Line[]; settings: Settings }) {
  const units = lines.reduce((n, line) => n + line.qty, 0)
  const subtotal = lines.reduce((n, line) => n + line.priceCents * line.qty, 0)
  const tax = Math.round((subtotal * settings.taxRate) / 100)
  const total = subtotal + tax
  return (
    <Card className="border-primary/30 bg-primary/5">
      <CardContent className="p-5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-semibold">Summary</h2>
          <Badge>
            {units} {units === 1 ? 'item' : 'items'} · {lines.length} {lines.length === 1 ? 'product' : 'products'}
          </Badge>
        </div>
        <dl className="mt-4 space-y-1.5 text-sm">
          <div className="flex justify-between gap-2">
            <dt className="text-muted-foreground">Subtotal</dt>
            <dd className="tabular-nums">{money(subtotal, settings.currency)}</dd>
          </div>
          {settings.taxRate > 0 && (
            <div className="flex justify-between gap-2">
              <dt className="text-muted-foreground">Tax ({settings.taxRate}%)</dt>
              <dd className="tabular-nums">{money(tax, settings.currency)}</dd>
            </div>
          )}
          <div className="flex justify-between gap-2 border-t pt-2 text-base font-semibold">
            <dt>Total</dt>
            <dd className="tabular-nums">{money(total, settings.currency)}</dd>
          </div>
        </dl>
      </CardContent>
    </Card>
  )
}

export default function ListView({ user, settings, list, online, onSignIn, onScan }: Props) {
  const [problem, setProblem] = useState('')

  async function run(action: () => Promise<void>) {
    setProblem('')
    try {
      await action()
    } catch (e) {
      setProblem(errorText(e))
    }
  }

  if (!user) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center gap-3 p-8 text-center">
          <LogIn className="size-10 text-muted-foreground" />
          <h2 className="text-lg font-semibold">Sign in to keep your list</h2>
          <p className="max-w-sm text-sm text-muted-foreground">
            The price catalog is public, but your shopping list belongs to you: sign in and it follows you to every device.
          </p>
          <Button onClick={onSignIn}>
            <LogIn className="size-4" /> Sign in with dg
          </Button>
        </CardContent>
      </Card>
    )
  }

  const notice = !online
    ? 'You are offline. This is the last list saved on this device; reconnect to change it.'
    : list.stale
      ? list.error
      : ''

  if (list.loading && list.lines.length === 0) {
    return (
      <p className="flex items-center justify-center gap-2 py-10 text-sm text-muted-foreground" role="status">
        <Loader2 className="size-4 animate-spin" /> Loading your list…
      </p>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      {notice && (
        <p
          role="status"
          className="flex items-start gap-2 rounded-lg border bg-muted p-3 text-sm text-muted-foreground"
        >
          {online ? <AlertCircle className="mt-0.5 size-4 shrink-0" /> : <WifiOff className="mt-0.5 size-4 shrink-0" />}
          {notice}
        </p>
      )}

      {list.lines.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 p-8 text-center">
            <ShoppingBasket className="size-10 text-muted-foreground" />
            <h2 className="text-lg font-semibold">Your list is empty</h2>
            <p className="max-w-sm text-sm text-muted-foreground">Scan a barcode or QR code to add your first item.</p>
            <Button onClick={onScan}>
              <ScanLine className="size-4" /> Open scanner
            </Button>
          </CardContent>
        </Card>
      ) : (
        <>
          <Summary lines={list.lines} settings={settings} />

          <Card>
            <div className="flex items-center justify-between gap-2 border-b px-5 py-3">
              <h2 className="flex items-center gap-2 font-semibold">
                <ListChecks className="size-4" /> Shopping list
              </h2>
              <Button
                size="icon"
                variant="ghost"
                className="size-8 text-destructive"
                aria-label="Clear the whole list"
                title="Clear the whole list"
                disabled={!online}
                onClick={() => {
                  if (confirm('Clear the whole list?')) void run(list.clear)
                }}
              >
                <Trash2 className="size-4" />
              </Button>
            </div>
            <ul className="divide-y">
              {list.lines.map((line) => {
                const total = line.priceCents * line.qty
                return (
                  <li key={line.key} className="px-4 py-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate font-medium">{line.name}</p>
                        <p className="truncate text-xs text-muted-foreground" title={line.code ?? line.barcode}>
                          {line.code ?? line.barcode} · {money(line.priceCents, settings.currency)} each
                        </p>
                      </div>
                      <span className="shrink-0 font-semibold tabular-nums">{money(total, settings.currency)}</span>
                    </div>
                    <div className="mt-2 flex items-center justify-between">
                      <div className="flex items-center gap-1">
                        <Button
                          size="icon"
                          variant="outline"
                          className="size-8"
                          aria-label={`Decrease ${line.name}`}
                          title={`Decrease ${line.name}`}
                          disabled={!online}
                          onClick={() => void run(() => list.setQty(line.key, line.qty - 1))}
                        >
                          <Minus className="size-4" />
                        </Button>
                        <span className="w-8 text-center text-sm font-medium tabular-nums" aria-label={`Quantity of ${line.name}`}>
                          {line.qty}
                        </span>
                        <Button
                          size="icon"
                          variant="outline"
                          className="size-8"
                          aria-label={`Increase ${line.name}`}
                          title={`Increase ${line.name}`}
                          disabled={!online}
                          onClick={() => void run(() => list.setQty(line.key, line.qty + 1))}
                        >
                          <Plus className="size-4" />
                        </Button>
                      </div>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="size-8"
                        aria-label={`Remove ${line.name}`}
                        title={`Remove ${line.name}`}
                        disabled={!online}
                        onClick={() => void run(() => list.remove(line.key))}
                      >
                        <Trash2 className="size-4 text-destructive" />
                      </Button>
                    </div>
                  </li>
                )
              })}
            </ul>
          </Card>
        </>
      )}

      {problem && (
        <p role="alert" className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive">
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          {problem}
        </p>
      )}
    </div>
  )
}
