import { useEffect, useMemo, useRef } from 'react'
import { useCollection, useUser } from 'dgclient/react'
import type { Doc } from 'dgclient'
import { shoppingList, type ListItem } from './dg'
import { errorText } from './hooks'

export interface Line extends ListItem {
  key: string
}

const CACHE_PREFIX = 'grocery:list:'
const QUERY = { orderBy: 'createdAt', limit: 100 } as const

const cacheKey = (userId: string) => `${CACHE_PREFIX}${userId}`

/** The last list this device saw for the user, so an installed app can show it while offline. */
export function readCachedList(userId: string | null | undefined): Line[] {
  if (!userId) return []
  try {
    const raw = localStorage.getItem(cacheKey(userId))
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.filter((item): item is Line => {
      if (!item || typeof item !== 'object') return false
      const line = item as Partial<Line>
      return typeof line.key === 'string' && typeof line.barcode === 'string' && typeof line.name === 'string'
        && typeof line.priceCents === 'number' && typeof line.qty === 'number'
        && (line.code === undefined || typeof line.code === 'string')
    })
  } catch {
    return []
  }
}

function writeCachedList(userId: string, lines: Line[]) {
  try {
    localStorage.setItem(cacheKey(userId), JSON.stringify(lines))
  } catch {
    // private mode / storage full: the list still works online
  }
}

const fromDoc = (doc: Doc<ListItem>): Line => ({ key: doc.key, ...doc.data })

/**
 * The signed-in user's list, kept on screen by `useCollection` (`collection.live` underneath: it lists now, again after every change,
 * also from another tab or device, and after a reconnect; without a socket it polls). Its `put` / `patch` / `remove` refresh the list
 * when they are done. The cache is only for showing something while offline or loading, never for writing.
 */
export function useList() {
  const { user } = useUser()
  const userId = user?.id ?? null
  const { items, loading, error, put, patch, remove: removeDoc, reload } = useCollection(shoppingList, QUERY)

  const cache = useRef<{ id: string | null; lines: Line[] }>({ id: null, lines: [] })
  if (cache.current.id !== userId) cache.current = { id: userId, lines: readCachedList(userId) }

  const fresh = !!userId && !loading && !error // a real answer from the server
  const lines = useMemo(() => (fresh ? items.map(fromDoc) : cache.current.lines), [fresh, items])
  useEffect(() => {
    if (!fresh || !userId) return
    cache.current = { id: userId, lines }
    writeCachedList(userId, lines)
  }, [fresh, userId, lines])

  /** Add one unit. An existing line keeps its place and only its quantity (and current price) changes. */
  const add = async (product: { barcode: string; name: string; priceCents: number; code?: string }) => {
    const key = product.barcode
    const existing = await shoppingList.get(key)
    if (existing) {
      await patch(key, {
        name: product.name,
        priceCents: product.priceCents,
        qty: existing.data.qty + 1,
        ...(product.code ? { code: product.code } : {}),
      })
    } else {
      await put({
        barcode: key,
        name: product.name,
        priceCents: product.priceCents,
        qty: 1,
        ...(product.code ? { code: product.code } : {}),
      }, key)
    }
  }

  const setQty = async (key: string, qty: number) => {
    if (qty <= 0) await removeDoc(key)
    else await patch(key, { qty })
  }

  const remove = async (key: string) => {
    await removeDoc(key)
  }

  const clear = async () => {
    const page = await shoppingList.list({ limit: 100 })
    await Promise.all(page.items.map((doc) => shoppingList.delete(doc.key)))
    await reload()
  }

  return { lines, loading: !!user && loading, error: error ? errorText(error) : '', stale: !!error, reload, add, setQty, remove, clear }
}
