import { createRoot } from 'react-dom/client'
import './index.css'
import { App } from './ui/App'
import { G } from './game/game'
import { useGame } from './game/store'
createRoot(document.getElementById('root')!).render(<App />)
if (new URLSearchParams(location.search).has('test')) Object.assign(window, { G, S: useGame })
