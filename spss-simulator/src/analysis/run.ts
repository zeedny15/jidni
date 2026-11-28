import { Dataset } from '../data/types';
import { makeContexts, Ctx } from './context';
import { AnalysisSpec, PROC_TITLE } from './specs';
import { FormatSettings, OutputGroup, text } from './output';
import { RunResult, runDescriptives, runExplore, runFrequencies, runQQ } from './runDescriptive';
import { runMeans, runOneway, runT1, runTInd, runTPaired } from './runCompare';
import { runCorr, runCrosstabs, runGraph, runLinReg, runLogistic, runNp2Ind, runNp2Rel, runNpChisq, runNpKInd, runNpKRel, runNpKS, runPartial, runReliability, runSampleSize } from './runOther';
import { toSyntax } from './syntax';
import { uid } from '../data/types';

function dispatch(spec: AnalysisSpec, ctx: Ctx): RunResult {
  switch (spec.proc) {
    case 'frequencies': return runFrequencies(spec, ctx);
    case 'descriptives': return runDescriptives(spec, ctx);
    case 'explore': return runExplore(spec, ctx);
    case 'qq': return runQQ(spec, ctx);
    case 'crosstabs': return runCrosstabs(spec, ctx);
    case 'means': return runMeans(spec, ctx);
    case 'ttest1': return runT1(spec, ctx);
    case 'ttestInd': return runTInd(spec, ctx);
    case 'ttestPaired': return runTPaired(spec, ctx);
    case 'oneway': return runOneway(spec, ctx);
    case 'corr': return runCorr(spec, ctx);
    case 'partial': return runPartial(spec, ctx);
    case 'linreg': return runLinReg(spec, ctx);
    case 'logistic': return runLogistic(spec, ctx);
    case 'reliability': return runReliability(spec, ctx);
    case 'npChisq': return runNpChisq(spec, ctx);
    case 'npKS': return runNpKS(spec, ctx);
    case 'np2ind': return runNp2Ind(spec, ctx);
    case 'npKind': return runNpKInd(spec, ctx);
    case 'np2rel': return runNp2Rel(spec, ctx);
    case 'npKrel': return runNpKRel(spec, ctx);
    case 'graph': return runGraph(spec, ctx);
    case 'samplesize': return runSampleSize(spec);
  }
}

export interface RunOutcome { group: OutputGroup; mutate?: (ds: Dataset) => Dataset }

const SUBTITLE: Partial<Record<AnalysisSpec['proc'], string>> = {
  ttestInd: 'Independent-Samples T Test', ttestPaired: 'Paired-Samples T Test', ttest1: 'One-Sample T Test', np2ind: 'Mann-Whitney Test',
  npKind: 'Kruskal-Wallis Test', np2rel: 'Wilcoxon Signed Ranks Test', npKrel: 'Friedman Test', npChisq: 'Chi-Square Test', npKS: 'One-Sample Kolmogorov-Smirnov Test',
};

export function runAnalysis(spec: AnalysisSpec, ds: Dataset, f: FormatSettings): RunOutcome {
  const ctxs = spec.proc === 'samplesize' ? [{ ds, f, rows: [], weighted: false, warnings: [] } as Ctx] : makeContexts(ds, f);
  const group: OutputGroup = {
    id: uid('g'), procedure: PROC_TITLE[spec.proc], title: SUBTITLE[spec.proc] ?? PROC_TITLE[spec.proc], time: Date.now(), datasetName: ds.name,
    items: [], interp: [], spec, syntax: toSyntax(spec, ds),
  };
  const notes: string[] = [];
  if (ds.filterVar) notes.push(`Filter aktif: hanya kasus terpilih (${ds.variables.find((v) => v.id === ds.filterVar)?.name}) yang dianalisis.`);
  if (ds.weightVar) notes.push(`Weight Cases aktif: kasus dibobot dengan ${ds.variables.find((v) => v.id === ds.weightVar)?.name}.`);
  if (ds.splitVars.length) notes.push(`Split File aktif: output dipisah menurut ${ds.splitVars.map((id) => ds.variables.find((v) => v.id === id)?.name).join(', ')}.`);
  if (notes.length) group.items.push(text('Notes', notes.join('\n'), 'notes'));
  let mutate: RunOutcome['mutate'];
  for (const ctx of ctxs) {
    try {
      const r = dispatch(spec, ctx);
      if (ctx.splitLabel) {
        r.items.forEach((it) => (it.title = `${it.title}  [${ctx.splitLabel}]`));
        r.interp.forEach((it) => (it.title = `${it.title} — ${ctx.splitLabel}`));
      }
      if (ctx.warnings.length) group.items.push(text('Warnings', ctx.warnings.join('\n'), 'warning'));
      group.items.push(...r.items);
      group.interp.push(...r.interp);
      if (r.mutate && !ctx.splitLabel) mutate = r.mutate;
    } catch (e) {
      group.items.push(text('Error', `Analisis tidak dapat dijalankan${ctx.splitLabel ? ` untuk ${ctx.splitLabel}` : ''}: ${(e as Error).message}`, 'warning'));
    }
  }
  return { group, mutate };
}
