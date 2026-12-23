import { useMemo } from 'react'
import type { Img } from '../data/cases'
import { drawAudiogram, drawFundus, drawLesion, drawOto, drawSlit } from '../sim/draw'
import { A } from '../engine/avatar'
import { Cv } from '../ui/kit'
import { EcgSheet } from './cardio'
import { SmearView } from './hema'
import { Box } from './ui'
/** One clinical picture, drawn live or loaded from the computed radiographs. */
export function ClinImg({ img, tall }: { img: Img; tall?: boolean }) {
  const key = JSON.stringify(img), sq = useMemo(() => (c: CanvasRenderingContext2D, w: number, h: number) => { const S = Math.min(w, h), x = (w - S) / 2; c.fillStyle = '#080605'; c.fillRect(0, 0, w, h); c.save(); c.translate(x, (h - S) / 2); if (img.k !== 'lesion') { c.beginPath(); c.arc(S / 2, S / 2, S / 2, 0, 7); c.clip() } if (img.k === 'fundus') drawFundus(c, S, img.id as any); else if (img.k === 'oto') drawOto(c, S, img.id as any); else if (img.k === 'lesion') drawLesion(c, S, img.id as any); c.restore() }, [key]), H = tall ? 'h-[52vh]' : 'h-64'
  return <figure>{img.k === 'ecg' ? <EcgSheet id={img.id as any} terr={(img.terr as any) ?? 'none'} h={tall ? 'h-[52vh]' : 'h-72'} /> : img.k === 'xr' ? <Box cls={tall ? 'h-[60vh]' : 'h-72'}><img src={A(`xr/${img.id}.webp`)} alt="Radiograf" className="mx-auto h-full object-contain" /></Box> : img.k === 'audio' ? <Box cls={H}><Cv cls="h-full w-full" deps={[key]} aria-label="Audiogram" draw={(c, w, h) => drawAudiogram(c, w, h, { ac: img.ac, bc: img.bc }, true)} /></Box> : img.k === 'smear' ? <SmearView id={img.id as any} h={H} /> : img.k === 'slit' ? <Box cls={H}><Cv cls="h-full w-full" deps={[key]} aria-label="Segmen anterior mata" draw={(c, w, h) => drawSlit(c, w, h, img.id as any, 0, 0.5, false, 1)} /></Box> : <Box cls={H}><Cv cls="h-full w-full" deps={[key]} aria-label="Gambar klinis" draw={sq} /></Box>}{img.cap && <figcaption className="mt-1.5 text-[14px] text-sand">{img.cap}</figcaption>}</figure>
}
