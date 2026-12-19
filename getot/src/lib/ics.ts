import { PROGRAM_DAYS, sessionForDay, ruleForDay, planFor, weekOfDay, EXERCISES } from '../data/program'
import { addDays, hmToMin, minToHm, parseISODate, pad } from './dates'
import type { Settings } from './types'

export interface Reminder { day: number; key: string; time: string; title: string; desc: string; alarmMinBefore: number; durationMin: number }

/** Semua reminder 21 hari, berdasarkan jam di Pengaturan. */
export function buildReminders(s: Settings): Reminder[] {
  const out: Reminder[] = []
  const tS = hmToMin(s.trainStart), tE = hmToMin(s.trainEnd), sl = hmToMin(s.sleep)
  const wheyTxt = `${s.whey.servings === 1 ? '1 saji (45 g)' : '½ saji (22,5 g)'} dalam ${s.whey.waterMl} ml air dingin`
  for (let day = 1; day <= PROGRAM_DAYS; day++) {
    const ses = sessionForDay(day)
    const rule = ruleForDay(day)
    const wk = weekOfDay(day)
    const add = (key: string, min: number, title: string, desc: string, alarmMinBefore = 0, durationMin = 15) =>
      out.push({ day, key, time: minToHm(min), title, desc, alarmMinBefore, durationMin })
    add('wake', hmToMin(s.wake), 'Bangun + minum air', `Hari ${day}/21 · ${ses.name}. Minum 1-2 gelas air.`)
    add('breakfast', hmToMin('07:00'), 'Sarapan', 'Nasi 150 g, telur dadar 2, tempe 2, susu UHT 200 ml.')
    add('snack', hmToMin('10:30'), 'Snack pagi', 'Roti 2 lembar + selai kacang, pisang 1.')
    add('lunch', hmToMin('12:30'), 'Makan siang', 'Nasi 250 g, ayam dada 100 g, tumis sayur.')
    if (ses.training) {
      const list = ses.items.map((p, i) => `${EXERCISES[p.exerciseId].name} ${planFor(p, i, wk).sets}x${p.repMin === p.repMax ? p.repMin : `${p.repMin}-${p.repMax}`}`).join(', ')
      add('preworkout', tS - 30, 'Makan pra-latihan', 'Pisang 2. Latihan 30 menit lagi.')
      add('workout', tS, `Latihan ${ses.name}`, `Minggu ${wk} (${rule.phase}), RIR ${rule.rir}, tempo ${rule.tempo}. ${list}. Buka Jidni Getot lalu tekan MULAI LATIHAN.`, 15, Math.max(30, tE - tS))
      add('whey', tE + 30, 'Whey pasca-latihan', `${wheyTxt} + pisang 1. Protein total tetap 110-130 g/hari.`)
    } else {
      add('stretch', hmToMin('16:00'), ses.id === 'AR' ? 'Pemulihan aktif' : 'Pemulihan ringan', 'Peregangan atau jalan santai 20-30 menit.', 0, 30)
      add('whey', hmToMin('16:30'), 'Whey sore', `${wheyTxt} sebagai pengganti camilan sore.`)
    }
    add('dinner', hmToMin('19:30'), 'Makan malam', 'Nasi 300 g, ikan nila/lele 100 g, sayur bening.')
    for (const w of ['09:00', '11:30', '14:30', '20:30']) add(`water-${w}`, hmToMin(w), 'Minum air', 'Target 2,5-3 liter hari ini.', 0, 5)
    add('sleep', sl - 45, 'Siap-siap tidur', `Tidur jam ${s.sleep}. Target 7-9 jam.`)
  }
  return out
}

const esc = (t: string) => t.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n')
const fold = (line: string) => {
  // lipat baris > 75 oktet (RFC 5545)
  const out: string[] = []; let cur = line
  while (cur.length > 74) { out.push(cur.slice(0, 74)); cur = ' ' + cur.slice(74) }
  out.push(cur); return out.join('\r\n')
}
const stamp = (d: Date) => `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`
const local = (d: Date) => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}00`

const uidOf = (r: Reminder) => `jidni-getot-d${r.day}-${r.key}@jidni-getot`

/** Kalender .ics dengan VALARM. cancel=true menghasilkan METHOD:CANCEL untuk UID yang sama. */
/**
 * fromDay: lewati hari sebelum hari ini (mis. hari yang sudah selesai dijalankan).
 * Event yang jamnya sudah lewat dari `now` juga dilewati (kecuali berkas pembatalan).
 */
export function buildICS(s: Settings, opts: { cancel?: boolean; now?: Date; tzid?: string; fromDay?: number } = {}) {
  const now = opts.now ?? new Date()
  const tz = opts.tzid ?? (Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Jakarta')
  const start = parseISODate(s.startDate)
  const lines = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Jidni Getot//Capaian Harian//ID', 'CALSCALE:GREGORIAN',
    `METHOD:${opts.cancel ? 'CANCEL' : 'PUBLISH'}`, 'X-WR-CALNAME:Jidni Getot', `X-WR-TIMEZONE:${tz}`
  ]
  for (const r of buildReminders(s)) {
    if (!opts.cancel && opts.fromDay && r.day < opts.fromDay) continue
    const d = addDays(start, r.day - 1)
    const [h, m] = r.time.split(':').map(Number)
    // reminder tidur bisa lewat tengah malam? (jam tidur < 00:45) -> tetap di hari yang sama, cukup untuk kebutuhan ini
    d.setHours(h, m, 0, 0)
    if (!opts.cancel && opts.now && d.getTime() < now.getTime()) continue
    const end = new Date(d.getTime() + r.durationMin * 60000)
    lines.push('BEGIN:VEVENT', `UID:${uidOf(r)}`, `DTSTAMP:${stamp(now)}`,
      `DTSTART;TZID=${tz}:${local(d)}`, `DTEND;TZID=${tz}:${local(end)}`,
      `SUMMARY:${esc(`${r.title} · H${r.day}`)}`, `DESCRIPTION:${esc(r.desc)}`,
      `SEQUENCE:${opts.cancel ? 1 : 0}`, `STATUS:${opts.cancel ? 'CANCELLED' : 'CONFIRMED'}`)
    if (!opts.cancel) lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(r.title)}`, `TRIGGER:-PT${r.alarmMinBefore}M`, 'END:VALARM')
    lines.push('END:VEVENT')
  }
  lines.push('END:VCALENDAR')
  return lines.map(fold).join('\r\n') + '\r\n'
}

