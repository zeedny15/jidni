import type { BlockId } from '../data/blocks'
import type { Lab } from './core'
export async function makeLab(id: BlockId): Promise<Lab> {
  const L = id === 'cardio' ? new (await import('./cardio')).CardioLab() : id === 'hema' ? new (await import('./hema')).HemaLab() : id === 'ent' ? new (await import('./ent')).EntLab() : id === 'eye' ? new (await import('./eye')).EyeLab() : id === 'derm' ? new (await import('./derm')).DermLab() : new (await import('./msk')).MskLab()
  await L.build(); L.refresh(); return L
}
