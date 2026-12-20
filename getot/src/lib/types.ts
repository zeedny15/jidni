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
  voiceReply?: boolean       // Tanya Gizi menjawab dengan suara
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
  foods?: FoodEntry[]       // makanan yang dilaporkan lewat Tanya Gizi
  chat?: ChatMsg[]          // percakapan Tanya Gizi hari itu
}

/** Slot makan: id menu, atau null untuk camilan tambahan di luar menu. */
export type FoodSlot = 'breakfast' | 'snack' | 'lunch' | 'preworkout' | 'postworkout' | 'dinner' | null

export interface FoodEntry {
  id: string                // unik per entri
  foodId: string
  label: string             // mis. "Telur dadar 2 butir"
  qty: number               // jumlah unit
  kcal: number
  protein: number
  slot: FoodSlot
  ts: number
  group: number             // entri dari satu laporan (untuk "hapus yang terakhir")
}

export interface ChatMsg {
  role: 'me' | 'ai'; text: string; ts: number
  speech?: string                                   // versi singkat untuk dibacakan
  ai?: boolean                                      // dijawab asisten AI (Gemini)
  chart?: { p: number; k: number; addP?: number; addK?: number }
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
