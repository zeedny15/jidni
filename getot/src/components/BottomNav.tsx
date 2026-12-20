import { NavLink } from 'react-router-dom'

const I = {
  today: <path d="M12 3v3M12 18v3M3 12h3M18 12h3M12 8a4 4 0 100 8 4 4 0 000-8z" />,
  program: <><rect x="3.5" y="5" width="17" height="15" rx="3" /><path d="M3.5 10h17M8 3v4M16 3v4" /></>,
  moves: <><path d="M3 12h3M18 12h3M6 8v8M18 8v8M9 12h6" /><path d="M9 9v6M15 9v6" /></>,
  ask: <><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5.5 11a6.5 6.5 0 0013 0M12 17.5V21" /></>,
  progress: <path d="M4 19V5M4 19h16M8 15l3-4 3 2 5-6" />,
  settings: <><circle cx="12" cy="12" r="3" /><path d="M12 2.8v2.4M12 18.8v2.4M4.2 7.4l2 1.2M17.8 15.4l2 1.2M4.2 16.6l2-1.2M17.8 8.6l2-1.2" /></>
}
const items = [
  { to: '/hari-ini', label: 'Hari Ini', icon: I.today },
  { to: '/program', label: 'Program', icon: I.program },
  { to: '/gerakan', label: 'Gerakan 3D', icon: I.moves },
  { to: '/tanya', label: 'Tanya Gizi', icon: I.ask },
  { to: '/progres', label: 'Progres', icon: I.progress },
  { to: '/pengaturan', label: 'Pengaturan', icon: I.settings }
]

export default function BottomNav() {
  return (
    <nav aria-label="Navigasi utama" className="fixed inset-x-0 bottom-0 z-40 flex justify-center px-3 pb-[calc(env(safe-area-inset-bottom)+10px)] land:inset-x-auto land:inset-y-0 land:left-0 land:items-center land:px-0 land:pb-0 land:pl-[calc(env(safe-area-inset-left)+10px)]">
      <ul className="glass-strong flex w-full max-w-[520px] justify-between rounded-[28px] px-1.5 py-1.5 land:w-[84px] land:flex-col land:gap-1 land:py-2">
        {items.map(it => (
          <li key={it.to} className="flex-1">
            <NavLink to={it.to} end
              className={({ isActive }) => `flex min-h-[56px] land:min-h-[52px] flex-col items-center justify-center gap-0.5 rounded-[22px] text-[10px] font-semibold leading-tight transition ${isActive ? 'bg-white/10 text-white shadow-[inset_0_1px_0_rgba(255,255,255,.15)]' : 'text-mute'}`}>
              {({ isActive }) => (<>
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke={isActive ? '#E10600' : 'currentColor'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{it.icon}</svg>
                <span>{it.label}</span>
              </>)}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}
