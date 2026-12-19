import { Link } from 'react-router-dom'
import { EXERCISES, MOVE_LIST, MUSCLE_LABEL } from '../data/program'
import { PageHeader } from '../components/ui'

export default function Moves() {
  return (
    <div className="space-y-3">
      <PageHeader kicker={`${MOVE_LIST.length} gerakan`} title="Gerakan 3D" />
      <ul className="grid grid-cols-1 gap-2 land:grid-cols-2">
        {MOVE_LIST.map((id, i) => {
          const ex = EXERCISES[id]
          return (
            <li key={id}>
              <Link to={`/gerakan/${id}`} className="glass flex min-h-[64px] items-center gap-3 p-3">
                <span className="num grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-white/5 text-lg">{String(i + 1).padStart(2, '0')}</span>
                <span className="flex-1">
                  <span className="block font-semibold">{ex.name}{ex.variant && <span className="chip ml-2 !py-0 text-[10px]">varian</span>}{ex.extra && <span className="chip-red ml-2 !py-0 text-[10px]">perut · tambahan</span>}</span>
                  <span className="text-xs text-mute">{ex.muscles.map(m => MUSCLE_LABEL[m]).join(' · ')}</span>
                </span>
                <span className="text-mute" aria-hidden>›</span>
              </Link>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
