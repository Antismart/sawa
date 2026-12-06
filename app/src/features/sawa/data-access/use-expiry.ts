import { useEffect, useState } from 'react'

import type { SolanaClient } from '@/features/cluster/data-access/create-solana-client'
import { blocksLeft } from '@/features/sawa/data-access/submit'

const MS_PER_BLOCK = 400

interface Reading {
  deadline: number
  /** Seconds left at the first reading, for sizing a progress bar. */
  total: number
  /** The blockhash this reading belongs to; a new code starts fresh. */
  height: bigint
}

/**
 * Seconds until a signed swap's blockhash expires. Asks the chain every few seconds and ticks
 * locally in between, so the countdown moves smoothly.
 */
export function useExpiry(client: SolanaClient, lastValidBlockHeight: bigint | null | undefined) {
  const [reading, setReading] = useState<Reading | null>(null)
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    if (lastValidBlockHeight === null || lastValidBlockHeight === undefined) return
    let live = true
    const measure = () =>
      void blocksLeft(client, lastValidBlockHeight)
        .then((blocks) => {
          if (!live) return
          const ms = Math.max(0, blocks) * MS_PER_BLOCK
          setReading((prev) => ({
            deadline: Date.now() + ms,
            height: lastValidBlockHeight,
            total: prev && prev.height === lastValidBlockHeight ? prev.total : ms / 1000,
          }))
        })
        .catch(() => undefined)
    measure()
    const poll = setInterval(measure, 4000)
    const tick = setInterval(() => setNow(Date.now()), 1000)
    return () => {
      live = false
      clearInterval(poll)
      clearInterval(tick)
    }
  }, [client, lastValidBlockHeight])

  const current = reading && reading.height === lastValidBlockHeight ? reading : null
  const secondsLeft = current ? Math.max(0, Math.round((current.deadline - now) / 1000)) : null
  return { expired: secondsLeft === 0, secondsLeft, total: current?.total ?? null }
}
