import { lazy, Suspense, useEffect } from 'react'
import { HashRouter, Route, Routes, useLocation } from 'react-router-dom'
import BottomNav from './components/BottomNav'
import Today from './pages/Today'
import { useSettings } from './lib/hooks'
import { startInAppReminders } from './lib/scheduler'

const Workout = lazy(() => import('./pages/Workout'))
const Program = lazy(() => import('./pages/Program'))
const Moves = lazy(() => import('./pages/Moves'))
const MoveDetail = lazy(() => import('./pages/MoveDetail'))
const Progress = lazy(() => import('./pages/Progress'))
const SettingsPage = lazy(() => import('./pages/Settings'))
const Reminders = lazy(() => import('./pages/Reminders'))

function Shell() {
  const loc = useLocation()
  const s = useSettings()
  const inWorkout = loc.pathname.startsWith('/latihan')
  useEffect(() => { window.scrollTo(0, 0) }, [loc.pathname])
  useEffect(() => { if (s?.programStarted) return startInAppReminders(s) }, [s])
  return (
    <>
      <div className="liquid-bg" aria-hidden />
      <main className={`mx-auto w-full max-w-[520px] px-4 ${inWorkout ? 'pb-8' : 'safe-bottom'}`}>
        <Suspense fallback={<p className="safe-top p-6 text-mute">Memuat…</p>}>
          <Routes>
            <Route path="/" element={<Today />} />
            <Route path="/latihan/:day" element={<Workout />} />
            <Route path="/program" element={<Program />} />
            <Route path="/gerakan" element={<Moves />} />
            <Route path="/gerakan/:id" element={<MoveDetail />} />
            <Route path="/progres" element={<Progress />} />
            <Route path="/pengaturan" element={<SettingsPage />} />
            <Route path="/reminder" element={<Reminders />} />
            <Route path="*" element={<Today />} />
          </Routes>
        </Suspense>
      </main>
      {!inWorkout && <BottomNav />}
    </>
  )
}

export default function App() {
  return <HashRouter><Shell /></HashRouter>
}
