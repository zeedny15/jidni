import { lazy, Suspense, useEffect, useRef } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { useGame } from '../game/store'
import { G } from '../game/game'
import { Hud, Toasts, LiftPanel, CardPanel, PhotoPanel } from './Hud'
import { Loading, Title } from './Title'
import { Dialog } from './Dialog'
import { LabPanel } from './Lab'
import { Page } from './Pages'
import { QuizPanel } from './Quiz'
const Sim = lazy(() => import('../sims')), CaseSim = lazy(() => import('./CaseSim')), Exam = lazy(() => import('./Exam'))
export function App() {
  const c = useRef<HTMLCanvasElement>(null), { screen, page, panel, fade } = useGame(); useEffect(() => { G.boot(c.current!) }, [])
  const p = panel; return <><canvas ref={c} id="c" className="fixed inset-0 h-full w-full touch-none outline-none" aria-label="Dunia MEDVERSE" /><div className="pointer-events-none fixed inset-0 overflow-hidden">
    <AnimatePresence>{screen === 'title' && !page && !panel && <Title key="t" />}</AnimatePresence>{screen === 'play' && !page && !panel && <Hud />}
    {p && !page && <Suspense fallback={null}><div key={p.k + ('id' in p ? p.id : 'npc' in p ? p.npc : 'block' in p ? p.block : '')} className="absolute inset-0">{p.k === 'dialog' ? <Dialog npc={p.npc} /> : p.k === 'lab' ? <LabPanel id={p.id} /> : p.k === 'sim' ? <Sim id={p.id} /> : p.k === 'case' ? <CaseSim id={p.id} /> : p.k === 'osce' || p.k === 'soca' ? <Exam k={p.k} /> : p.k === 'quiz' ? <QuizPanel id={p.block} /> : p.k === 'lift' ? <LiftPanel /> : p.k === 'card' ? <CardPanel id={p.id} /> : <PhotoPanel />}</div></Suspense>}
    <AnimatePresence>{page && <div key={page} className="absolute inset-0"><Page id={page} /></div>}</AnimatePresence>{screen !== 'loading' && <Toasts />}
    <AnimatePresence>{fade && <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.38 }} className="absolute inset-0 bg-ink" />}</AnimatePresence><AnimatePresence>{screen === 'loading' && <motion.div exit={{ opacity: 0 }} transition={{ duration: 1 }} className="pointer-events-auto absolute inset-0"><Loading /></motion.div>}</AnimatePresence></div></>
}
