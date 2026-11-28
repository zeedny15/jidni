// Tombol "Paste": menghasilkan sintaks SPSS yang setara dengan pengaturan dialog.
import { Dataset } from '../data/types';
import { AnalysisSpec } from './specs';

export function toSyntax(spec: AnalysisSpec, ds: Dataset): string {
  const n = (id: string) => ds.variables.find((v) => v.id === id)?.name ?? '?';
  const ns = (ids: string[]) => ids.map(n).join(' ');
  const q = (v: number | string) => (typeof v === 'number' ? String(v) : `'${v}'`);
  switch (spec.proc) {
    case 'frequencies': {
      const st = Object.entries(spec.stats).filter(([, on]) => on).map(([k]) => ({ mean: 'MEAN', median: 'MEDIAN', mode: 'MODE', sum: 'SUM', sd: 'STDDEV', variance: 'VARIANCE', range: 'RANGE', min: 'MINIMUM', max: 'MAXIMUM', se: 'SEMEAN', skew: 'SKEWNESS SESKEW', kurt: 'KURTOSIS SEKURT', quartiles: 'QUARTILES' } as Record<string, string>)[k]);
      return `FREQUENCIES VARIABLES=${ns(spec.vars)}${spec.showTables ? '' : '\n  /FORMAT=NOTABLE'}${st.length ? `\n  /STATISTICS=${st.join(' ')}` : ''}${spec.chart === 'bar' ? '\n  /BARCHART FREQ' : spec.chart === 'pie' ? '\n  /PIECHART FREQ' : spec.chart === 'histogram' ? `\n  /HISTOGRAM${spec.normalCurve ? ' NORMAL' : ''}` : ''}\n  /ORDER=ANALYSIS.`;
    }
    case 'descriptives': return `DESCRIPTIVES VARIABLES=${ns(spec.vars)}${spec.saveZ ? ' /SAVE' : ''}\n  /STATISTICS=${Object.entries(spec.stats).filter(([, on]) => on).map(([k]) => ({ mean: 'MEAN', sum: 'SUM', sd: 'STDDEV', variance: 'VARIANCE', range: 'RANGE', min: 'MIN', max: 'MAX', se: 'SEMEAN', skew: 'SKEWNESS', kurt: 'KURTOSIS' } as Record<string, string>)[k]).join(' ')}.`;
    case 'explore': return `EXAMINE VARIABLES=${ns(spec.deps)}${spec.factors.length ? ` BY ${ns(spec.factors)}` : ''}\n  /PLOT ${[spec.boxplot === 'together' ? 'BOXPLOT' : '', spec.stemleaf ? 'STEMLEAF' : '', spec.histogram ? 'HISTOGRAM' : '', spec.normality ? 'NPPLOT' : ''].filter(Boolean).join(' ') || 'NONE'}\n  /COMPARE GROUPS\n  /STATISTICS DESCRIPTIVES\n  /CINTERVAL ${spec.ci}\n  /MISSING LISTWISE\n  /NOTOTAL.`;
    case 'qq': return `PPLOT\n  /VARIABLES=${ns(spec.vars)}\n  /TYPE=Q-Q\n  /DIST=NORMAL.`;
    case 'crosstabs': return `CROSSTABS\n  /TABLES=${ns(spec.rows)} BY ${ns(spec.cols)}\n  /FORMAT=AVALUE TABLES\n  /STATISTICS=${[spec.chisq ? 'CHISQ' : '', spec.phi ? 'PHI' : '', spec.risk ? 'RISK' : '', spec.mcnemar ? 'MCNEMAR' : ''].filter(Boolean).join(' ') || 'NONE'}\n  /CELLS=${[spec.observed ? 'COUNT' : '', spec.expected ? 'EXPECTED' : '', spec.rowPct ? 'ROW' : '', spec.colPct ? 'COLUMN' : '', spec.totalPct ? 'TOTAL' : '', spec.residuals ? 'ASRESID' : ''].filter(Boolean).join(' ')}\n  /COUNT ROUND CELL${spec.bar ? '\n  /BARCHART' : ''}.`;
    case 'means': return `MEANS TABLES=${ns(spec.deps)} BY ${ns(spec.indep)}\n  /CELLS=MEAN COUNT STDDEV${spec.anova ? '\n  /STATISTICS ANOVA' : ''}.`;
    case 'ttest1': return `T-TEST\n  /TESTVAL=${spec.testValue}\n  /MISSING=ANALYSIS\n  /VARIABLES=${ns(spec.vars)}\n  /CRITERIA=CI(.${String(spec.ci).padEnd(2, '0')}).`;
    case 'ttestInd': return `T-TEST GROUPS=${n(spec.group)}(${q(spec.g1)} ${q(spec.g2)})\n  /MISSING=ANALYSIS\n  /VARIABLES=${ns(spec.vars)}\n  /CRITERIA=CI(.${String(spec.ci).padEnd(2, '0')}).`;
    case 'ttestPaired': return `T-TEST PAIRS=${spec.pairs.map((p) => n(p[0])).join(' ')} WITH ${spec.pairs.map((p) => n(p[1])).join(' ')} (PAIRED)\n  /CRITERIA=CI(.${String(spec.ci).padEnd(2, '0')})\n  /MISSING=ANALYSIS.`;
    case 'oneway': return `ONEWAY ${ns(spec.deps)} BY ${n(spec.factor)}\n  /STATISTICS ${[spec.descriptive ? 'DESCRIPTIVES' : '', spec.homogeneity ? 'HOMOGENEITY' : '', spec.welch ? 'WELCH' : ''].filter(Boolean).join(' ')}${spec.meansPlot ? '\n  /PLOT MEANS' : ''}\n  /MISSING ANALYSIS${spec.posthoc.length ? `\n  /POSTHOC=${spec.posthoc.map((m) => ({ tukey: 'TUKEY', bonferroni: 'BONFERRONI', lsd: 'LSD', scheffe: 'SCHEFFE', gameshowell: 'GH' } as Record<string, string>)[m]).join(' ')} ALPHA(${spec.alpha})` : ''}.`;
    case 'corr': {
      const out: string[] = [];
      if (spec.pearson) out.push(`CORRELATIONS\n  /VARIABLES=${ns(spec.vars)}\n  /PRINT=${spec.tails === 'two' ? 'TWOTAIL' : 'ONETAIL'} ${spec.flag ? 'NOSIG' : 'SIG'}\n  /MISSING=PAIRWISE.`);
      if (spec.kendall || spec.spearman) out.push(`NONPAR CORR\n  /VARIABLES=${ns(spec.vars)}\n  /PRINT=${spec.kendall && spec.spearman ? 'BOTH' : spec.kendall ? 'KENDALL' : 'SPEARMAN'} ${spec.tails === 'two' ? 'TWOTAIL' : 'ONETAIL'} ${spec.flag ? 'NOSIG' : 'SIG'}\n  /MISSING=PAIRWISE.`);
      return out.join('\n');
    }
    case 'partial': return `PARTIAL CORR\n  /VARIABLES=${ns(spec.vars)} BY ${ns(spec.controls)}\n  /SIGNIFICANCE=${spec.tails === 'two' ? 'TWOTAIL' : 'ONETAIL'}${spec.zeroOrder ? '\n  /STATISTICS=CORR' : ''}\n  /MISSING=LISTWISE.`;
    case 'linreg': return `REGRESSION\n  /MISSING LISTWISE\n  /STATISTICS COEFF OUTS ${spec.ci ? `CI(${spec.ciLevel}) ` : ''}R ANOVA${spec.collinearity ? ' COLLIN TOL' : ''}${spec.descriptives ? '\n  /DESCRIPTIVES MEAN STDDEV CORR SIG N' : ''}\n  /CRITERIA=PIN(.05) POUT(.10)\n  /NOORIGIN\n  /DEPENDENT ${n(spec.dep)}\n  /METHOD=ENTER ${ns(spec.indeps)}${spec.plotZ ? '\n  /SCATTERPLOT=(*ZRESID ,*ZPRED)' : ''}${spec.plotHist || spec.plotPP ? `\n  /RESIDUALS${spec.durbin ? ' DURBIN' : ''}${spec.plotHist ? ' HISTOGRAM(ZRESID)' : ''}${spec.plotPP ? ' NORMPROB(ZRESID)' : ''}` : spec.durbin ? '\n  /RESIDUALS DURBIN' : ''}${spec.saveResid || spec.savePred ? `\n  /SAVE${spec.savePred ? ' PRED' : ''}${spec.saveResid ? ' RESID' : ''}` : ''}.`;
    case 'logistic': return `LOGISTIC REGRESSION VARIABLES ${n(spec.dep)}\n  /METHOD=ENTER ${ns(spec.covs)}${spec.categorical.map((c) => `\n  /CONTRAST (${n(c.id)})=Indicator${c.ref === 'first' ? '(1)' : ''}`).join('')}${spec.hosmer || spec.ciExp ? `\n  /PRINT=${[spec.hosmer ? 'GOODFIT' : '', spec.ciExp ? `CI(${spec.ciLevel})` : ''].filter(Boolean).join(' ')}` : ''}\n  /CRITERIA=PIN(0.05) POUT(0.10) ITERATE(20) CUT(${spec.cut}).`;
    case 'reliability': return `RELIABILITY\n  /VARIABLES=${ns(spec.items)}\n  /SCALE('${spec.scaleLabel || 'ALL VARIABLES'}') ALL\n  /MODEL=ALPHA${spec.itemDesc || spec.scaleDesc || spec.interItem ? `\n  /STATISTICS=${[spec.itemDesc ? 'DESCRIPTIVE' : '', spec.scaleDesc ? 'SCALE' : '', spec.interItem ? 'CORR' : ''].filter(Boolean).join(' ')}` : ''}${spec.ifDeleted ? '\n  /SUMMARY=TOTAL' : ''}.`;
    case 'npChisq': return `NPAR TESTS\n  /CHISQUARE=${ns(spec.vars)}\n  /EXPECTED=${spec.expected === 'equal' ? 'EQUAL' : spec.expected.join(' ')}\n  /MISSING ANALYSIS.`;
    case 'npKS': return `NPAR TESTS\n  /K-S(NORMAL)=${ns(spec.vars)}\n  /MISSING ANALYSIS.`;
    case 'np2ind': return `NPAR TESTS\n  /M-W= ${ns(spec.vars)} BY ${n(spec.group)}(${q(spec.g1)} ${q(spec.g2)})\n  /MISSING ANALYSIS.`;
    case 'npKind': return `NPAR TESTS\n  /K-W=${ns(spec.vars)} BY ${n(spec.group)}(${spec.min} ${spec.max})\n  /MISSING ANALYSIS.`;
    case 'np2rel': return `NPAR TESTS\n${[spec.wilcoxon ? 'WILCOXON' : '', spec.sign ? 'SIGN' : '', spec.mcnemar ? 'MCNEMAR' : ''].filter(Boolean).map((t) => `  /${t}=${spec.pairs.map((p) => n(p[0])).join(' ')} WITH ${spec.pairs.map((p) => n(p[1])).join(' ')} (PAIRED)`).join('\n')}\n  /MISSING ANALYSIS.`;
    case 'npKrel': return `NPAR TESTS\n  /FRIEDMAN=${ns(spec.vars)}\n  /MISSING LISTWISE.`;
    case 'graph': return spec.type === 'scatter' ? `GRAPH\n  /SCATTERPLOT(BIVAR)=${n(spec.x!)} WITH ${n(spec.y!)}${spec.group ? ` BY ${n(spec.group)}` : ''}\n  /MISSING=LISTWISE.` : spec.type === 'histogram' ? `GRAPH\n  /HISTOGRAM${spec.normal ? '(NORMAL)' : ''}=${n(spec.x!)}.` : spec.type === 'boxplot' ? `EXAMINE VARIABLES=${n(spec.y!)}${spec.x ? ` BY ${n(spec.x)}` : ''}\n  /PLOT=BOXPLOT\n  /STATISTICS=NONE\n  /NOTOTAL.` : `GRAPH\n  /${spec.type === 'pie' ? 'PIE' : 'BAR(SIMPLE)'}=${spec.summary === 'mean' && spec.y ? `MEAN(${n(spec.y)})` : 'COUNT'} BY ${n(spec.x!)}.`;
    case 'samplesize': return `* Besar sampel (${spec.method}) — dihitung dengan rumus Bab 13 METLIT JIDNI.\n* ${Object.entries(spec.params).map(([k, v]) => `${k}=${v}`).join(', ')}${spec.dropout ? `, dropout=${spec.dropout}` : ''}.`;
  }
}
