import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import { db, defaultSettings, getSettings } from './db'
import { programDay, clampDay, dateForDay } from './dates'
import type { Settings } from './types'

export function useSettings(): Settings | undefined {
  const s = useLiveQuery(() => db.settings.get('main'), [])
  useEffect(() => { void getSettings() }, [])
  return s ? { ...defaultSettings(), ...s } : undefined
}

/** Hari program hari ini. raw bisa 0 (belum mulai) atau >21 (selesai). */
export function useToday(s?: Settings) {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 60000); return () => clearInterval(t) }, [])
  if (!s) return { raw: 1, day: 1, date: '' }
  const raw = programDay(s.startDate, now)
  const day = clampDay(raw)
  return { raw, day, date: dateForDay(s.startDate, day) }
}

export const usePrefersReducedMotion = () => {
  const [r, setR] = useState(() => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
  useEffect(() => {
    const m = window.matchMedia?.('(prefers-reduced-motion: reduce)'); if (!m) return
    const f = () => setR(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f)
  }, [])
  return r
}
