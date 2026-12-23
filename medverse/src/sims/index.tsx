import type { FC } from 'react'
import { EcgSim, HemoSim } from './cardio'
import { BloodSim, CoagSim, SmearSim } from './hema'
import { AudioSim, EntExam, ForkSim, OtoSim } from './ent'
import { FieldSim, FundusSim, PupilSim, SlitSim, VaSim } from './eye'
import { DdxSim, LesionSim, MorphSim } from './derm'
import { FractureSim, JointSim, OrthoSim } from './msk'
const M: Record<string, FC> = { ecg: EcgSim, hemo: HemoSim, smear: SmearSim, blood: BloodSim, coag: CoagSim, oto: OtoSim, audio: AudioSim, fork: ForkSim, entexam: EntExam, slit: SlitSim, fundus: FundusSim, va: VaSim, field: FieldSim, pupil: PupilSim, lesion: LesionSim, morph: MorphSim, ddx: DdxSim, fracture: FractureSim, ortho: OrthoSim, joint: JointSim }
export default function Sim({ id }: { id: string }) { const C = M[id]; return <C /> }
