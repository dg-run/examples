import { useRef, useState, type FormEvent } from 'react'
import type { DgUser } from 'dgclient'
import { AlertCircle, Barcode, Camera, Check, Loader2, Plus, ScanLine, Search, Sparkles } from 'lucide-react'
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input } from '@/components/ui'
import { products, type Product } from '@/lib/dg'
import { codeKey, MAX_CODE_LENGTH } from '@/lib/codes'
import { money, parsePriceToCents } from '@/lib/format'
import { errorText, type Settings } from '@/lib/hooks'
import { SAMPLE_CATALOG } from '@/lib/sample-catalog'
import { useScanner } from '@/lib/use-scanner'

type LookupState = 'idle' | 'looking' | 'found' | 'missing'

interface Props {
  user: DgUser | null
  settings: Settings
  onAdd: (product: { barcode: string; name: string; priceCents: number; code?: string }) => Promise<void>
  onSignIn: () => void
}

export default function ScannerView({ user, settings, onAdd, onSignIn }: Props) {
  const scanner = useScanner((value) => void lookup(value))
  const [state, setState] = useState<LookupState>('idle')
  const [code, setCode] = useState('')
  const [key, setKey] = useState('')
  const [manual, setManual] = useState('')
  const [product, setProduct] = useState<Product | null>(null)
  const [added, setAdded] = useState(0)
  const [problem, setProblem] = useState('')
  const [busy, setBusy] = useState(false)
  const [name, setName] = useState('')
  const [price, setPrice] = useState('')
  const [catalogNote, setCatalogNote] = useState('')
  const lookupIdRef = useRef(0)
  const actionRef = useRef(false)

  /** Looks the scanned or typed code up in the public `products` collection. Works signed out too. */
  async function lookup(raw: string) {
    const text = raw.trim()
    if (!text) return
    // A write is in flight; the camera keeps running, but a new code waits until it finishes.
    if (actionRef.current) return
    if (text.length > MAX_CODE_LENGTH) {
      setProblem(`This code is too long (${MAX_CODE_LENGTH} characters max).`)
      return
    }
    const id = ++lookupIdRef.current
    let nextKey: string
    try {
      nextKey = await codeKey(text)
    } catch (e) {
      if (id !== lookupIdRef.current) return
      setState('idle')
      setProblem(errorText(e))
      return
    }
    if (id !== lookupIdRef.current) return
    setCode(text)
    setKey(nextKey)
    setState('looking')
    setProduct(null)
    setAdded(0)
    setProblem('')
    setCatalogNote('')
    try {
      const doc = await products.get(nextKey)
      if (id !== lookupIdRef.current) return
      if (doc) {
        setProduct(doc.data)
        setState('found')
      } else {
        setName('')
        setPrice('')
        setState('missing')
      }
    } catch (e) {
      if (id !== lookupIdRef.current) return
      setState('idle')
      setProblem(errorText(e))
    }
  }

  async function addFound() {
    if (!product || actionRef.current) return
    const id = lookupIdRef.current
    actionRef.current = true
    setBusy(true)
    setProblem('')
    try {
      await onAdd({
        barcode: key,
        name: product.name,
        priceCents: product.priceCents,
        code: code !== key ? code : undefined,
      })
      if (id !== lookupIdRef.current) return
      setAdded((n) => n + 1)
    } catch (e) {
      if (id !== lookupIdRef.current) return
      setProblem(errorText(e))
    } finally {
      actionRef.current = false
      setBusy(false)
    }
  }

  /** An unknown code: save it to the shared catalog and put one in the list. */
  async function createProduct(e: FormEvent) {
    e.preventDefault()
    if (actionRef.current) return
    const title = name.trim()
    const cents = parsePriceToCents(price)
    if (!title) {
      setProblem('Give the product a name.')
      return
    }
    if (cents === null) {
      setProblem('Enter a price such as 1.99.')
      return
    }
    if (!key) {
      setProblem('Scan or type a code first.')
      return
    }
    actionRef.current = true
    setBusy(true)
    setProblem('')
    try {
      const existing = await products.get(key)
      if (existing) {
        setProduct(existing.data)
        setState('found')
        return
      }
      const next: Product = { name: title, priceCents: cents, ...(code !== key ? { code } : {}) }
      await products.put(next, key)
      setProduct(next)
      setState('found')
      try {
        await onAdd({ barcode: key, name: next.name, priceCents: next.priceCents, code: next.code })
        setAdded(1)
      } catch (addError) {
        setProblem(errorText(addError))
      }
    } catch (e) {
      // Another user may have created this code at the same time: use their price.
      try {
        const doc = await products.get(key)
        if (doc) {
          setProduct(doc.data)
          setState('found')
          return
        }
      } catch {
        // keep the original error
      }
      setProblem(errorText(e))
    } finally {
      actionRef.current = false
      setBusy(false)
    }
  }

  async function loadSamples() {
    if (actionRef.current) return
    if (!user) {
      onSignIn()
      return
    }
    actionRef.current = true
    setBusy(true)
    setProblem('')
    setCatalogNote('')
    try {
      let created = 0
      for (const sample of SAMPLE_CATALOG) {
        const existing = await products.get(sample.barcode)
        if (!existing) {
          await products.put({ name: sample.name, priceCents: sample.priceCents, unit: sample.unit }, sample.barcode)
          created++
        }
      }
      setCatalogNote(created ? `Added ${created} sample products to the catalog.` : 'The sample products are already in the catalog.')
    } catch (e) {
      setProblem(errorText(e))
    } finally {
      actionRef.current = false
      setBusy(false)
    }
  }

  function scanNext() {
    setState('idle')
    setProduct(null)
    setCode('')
    setKey('')
    setManual('')
    setAdded(0)
    setProblem('')
    if (scanner.status !== 'scanning') void scanner.start()
  }

  function submitManual(e: FormEvent) {
    e.preventDefault()
    void lookup(manual)
  }

  const scanning = scanner.status === 'scanning'
  const starting = scanner.status === 'starting'

  return (
    <div className="flex flex-col gap-4">
      <Card className="overflow-hidden">
        <div className="relative aspect-[4/3] w-full bg-black">
          <video ref={scanner.videoRef} className="h-full w-full object-cover" autoPlay muted playsInline />
          {scanning ? (
            <>
              <div className="pointer-events-none absolute inset-0 grid place-items-center">
                <div className="relative h-2/3 w-4/5 overflow-hidden rounded-xl border-2 border-white/70">
                  <div className="scanline absolute inset-x-0 h-0.5 bg-emerald-400 shadow-[0_0_12px_2px_rgba(52,211,153,0.9)]" />
                </div>
              </div>
              <p className="absolute inset-x-0 bottom-3 text-center text-sm text-white/90">Point the camera at a barcode or QR code</p>
            </>
          ) : (
            <div className="absolute inset-0 grid place-items-center bg-black/70 p-6 text-center text-white">
              <div className="flex max-w-xs flex-col items-center gap-3">
                {scanner.status === 'error' ? <AlertCircle className="size-9 text-amber-300" /> : <Camera className="size-9 text-white/80" />}
                <p className="text-sm">
                  {starting ? 'Starting the camera…' : scanner.status === 'error' ? scanner.error : 'Scan a barcode or QR code with your camera.'}
                </p>
                <Button variant="secondary" onClick={() => void scanner.start()} disabled={starting}>
                  {starting ? <Loader2 className="size-4 animate-spin" /> : <Camera className="size-4" />}
                  {scanner.status === 'error' ? 'Try again' : 'Start camera'}
                </Button>
              </div>
            </div>
          )}
        </div>
        {scanning && (
          <div className="flex justify-center border-t p-2">
            <Button variant="ghost" size="sm" onClick={scanner.stop}>Stop camera</Button>
          </div>
        )}
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Or type a code</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={submitManual} className="flex gap-2">
            <Input
              value={manual}
              onChange={(e) => setManual(e.target.value)}
              autoComplete="off"
              placeholder="Barcode or QR text"
              aria-label="Barcode or QR text"
              maxLength={MAX_CODE_LENGTH}
            />
            <Button type="submit" disabled={!manual.trim() || state === 'looking' || busy}>
              <Search className="size-4" />
              Look up
            </Button>
          </form>
        </CardContent>
      </Card>

      {state === 'looking' && (
        <p className="flex items-center justify-center gap-2 py-4 text-sm text-muted-foreground" role="status">
          <Loader2 className="size-4 animate-spin" /> Looking up{code.length <= 32 ? ` ${code}` : ''}…
        </p>
      )}

      {state === 'found' && product && (
        <Card className="border-primary/30">
          <CardContent className="flex flex-col gap-4 p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-medium uppercase tracking-wide text-primary">Found in the catalog</p>
                <h2 className="mt-1 truncate text-lg font-semibold">{product.name}</h2>
                <p className="mt-1 line-clamp-2 break-all text-sm text-muted-foreground" title={code}>
                  {code}{product.unit ? ` · ${product.unit}` : ''}
                </p>
              </div>
              <div className="text-end">
                <p className="text-xl font-semibold tabular-nums">{money(product.priceCents, settings.currency)}</p>
                <p className="text-xs text-muted-foreground">each</p>
              </div>
            </div>
            {user ? (
              <div className="flex flex-wrap gap-2">
                <Button onClick={() => void addFound()} disabled={busy} className="flex-1">
                  {busy ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />}
                  {added ? 'Add another' : 'Add to list'}
                </Button>
                <Button variant="outline" onClick={scanNext} disabled={busy}>
                  <ScanLine className="size-4" /> Scan another
                </Button>
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                <p className="text-sm text-muted-foreground">Sign in to add this product to your list.</p>
                <Button onClick={onSignIn}>Sign in with dg</Button>
              </div>
            )}
            {added > 0 && (
              <p className="flex items-center gap-1.5 text-sm text-primary" role="status">
                <Check className="size-4" /> Added {added} to your list.
              </p>
            )}
          </CardContent>
        </Card>
      )}

      {state === 'missing' && (
        <Card>
          <CardContent className="flex flex-col gap-3 p-5">
            <div className="flex items-start gap-3">
              <Barcode className="mt-0.5 size-5 shrink-0 text-muted-foreground" />
              <div>
                <h2 className="font-semibold">No price yet</h2>
                <p className="text-sm text-muted-foreground">
                  Code <span className="break-all font-mono">{code}</span> is not in the catalog.
                </p>
              </div>
            </div>
            {user ? (
              <form onSubmit={createProduct} className="flex flex-col gap-2">
                <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Product name" aria-label="Product name" maxLength={80} />
                <div className="flex gap-2">
                  <Input
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    inputMode="decimal"
                    placeholder={`Price (${settings.currency})`}
                    aria-label="Price"
                    maxLength={10}
                  />
                  <Button type="submit" disabled={busy}>
                    {busy ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />}
                    Save &amp; add
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">
                  The price is shared with everyone using this app; only you can change this product later.
                </p>
              </form>
            ) : (
              <div className="flex flex-col gap-2">
                <p className="text-sm text-muted-foreground">Sign in to add this product and its price to the catalog.</p>
                <Button onClick={onSignIn}>Sign in with dg</Button>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {problem && (
        <p role="alert" className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive">
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          {problem}
        </p>
      )}

      <details className="rounded-lg border bg-muted/30 p-3 text-sm">
        <summary className="cursor-pointer select-none font-medium">No code handy? Try a sample</summary>
        <div className="mt-3 flex flex-wrap gap-2">
          {SAMPLE_CATALOG.slice(0, 6).map((sample) => (
            <Button key={sample.barcode} size="sm" variant="outline" disabled={busy} onClick={() => void lookup(sample.barcode)}>
              {sample.name}
            </Button>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Button size="sm" variant="secondary" onClick={() => void loadSamples()} disabled={busy}>
            <Sparkles className="size-3.5" /> Add sample products
          </Button>
          <Badge>public catalog</Badge>
        </div>
        {catalogNote && <p className="mt-2 text-xs text-muted-foreground" role="status">{catalogNote}</p>}
      </details>
    </div>
  )
}
