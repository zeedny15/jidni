import type { WheySettings } from '../data/whey'
import type { Intensity } from '../data/program'

export interface Settings {
  id: 'main'
  startDate: string          // YYYY-MM-DD, hari 1
  wake: string               // HH:MM
  trainStart: string
  trainEnd: string
  sleep: string
  glassMl: number
  whey: WheySettings
  wheyStockStart: number     // gram
  programStarted: boolean
  programStartedAt?: string
  icsGeneratedAt?: string
  notificationsAllowed?: boolean
  lastBackupAt?: string
  infoWheySeen?: boolean
  intensity: Intensity
}

export type CheckId =
  | 'wake' | 'breakfast' | 'snack' | 'lunch' | 'preworkout' | 'workout'
  | 'whey' | 'dinner' | 'water' | 'recovery' | 'sleep'

export interface DayLog {
  day: number
  date: string
  checks: Partial<Record<CheckId, boolean>>
  water: number             // jumlah gelas
  warmup: boolean[]
  weightAm?: number | null
  sleepHours?: number | null
  proteinManual?: number | null
  recovery?: number | null  // 1-5
  notes?: string
}

export interface SetLog {
  id?: number
  day: number
  exerciseId: string
  setNo: number
  weight: number            // kg per tangan
  reps: number              // atau detik
  rir: number
  ts: number
}

export interface SessionLog {
  day: number
  sessionId: string
  startedAt: number
  finishedAt?: number
  volume?: number
  durationSec?: number
  prs?: string[]
  idx?: number          // gerakan terakhir yang dibuka (lanjut setelah aplikasi ditutup)
  doneEx?: string[]     // gerakan yang ditandai selesai manual
  restEnd?: number      // timer istirahat yang sedang berjalan
}

export interface Measurement {
  day: number               // 1, 7, 14, 21
  date?: string
  weight?: number | null
  chest?: number | null
  shoulder?: number | null
  waist?: number | null
  armRelaxed?: number | null
  armFlexed?: number | null
  thigh?: number | null
}

export type Pose = 'depan' | 'samping' | 'belakang'
export interface Photo {
  id?: number
  day: number
  pose: Pose
  blob: Blob
  ts: number
}
