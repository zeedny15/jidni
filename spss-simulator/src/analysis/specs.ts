import type { CurveModel } from '../engine/extra';
import type { PostHocMethod } from '../engine/compare';

export interface FreqSpec { proc: 'frequencies'; vars: string[]; showTables: boolean; stats: Record<'mean' | 'median' | 'mode' | 'sum' | 'sd' | 'variance' | 'range' | 'min' | 'max' | 'se' | 'skew' | 'kurt' | 'quartiles', boolean>; chart: 'none' | 'bar' | 'pie' | 'histogram'; normalCurve: boolean }
export interface DescSpec { proc: 'descriptives'; vars: string[]; stats: Record<'mean' | 'sum' | 'sd' | 'variance' | 'range' | 'min' | 'max' | 'se' | 'skew' | 'kurt', boolean>; saveZ: boolean }
export interface ExploreSpec { proc: 'explore'; deps: string[]; factors: string[]; display: 'both' | 'stats' | 'plots'; descriptives: boolean; ci: number; outliers: boolean; percentiles: boolean; boxplot: 'together' | 'none'; stemleaf: boolean; histogram: boolean; normality: boolean }
export interface CrossSpec { proc: 'crosstabs'; rows: string[]; cols: string[]; layers?: string[]; ordinal?: boolean; kappa?: boolean; eta?: boolean; cmh?: boolean; chisq: boolean; phi: boolean; risk: boolean; mcnemar: boolean; observed: boolean; expected: boolean; rowPct: boolean; colPct: boolean; totalPct: boolean; residuals: boolean; bar: boolean }
export interface MeansSpec { proc: 'means'; deps: string[]; indep: string[]; anova: boolean }
export interface T1Spec { proc: 'ttest1'; vars: string[]; testValue: number; ci: number }
export interface TIndSpec { proc: 'ttestInd'; vars: string[]; group: string; g1: number | string; g2: number | string; ci: number }
export interface TPairSpec { proc: 'ttestPaired'; pairs: [string, string][]; ci: number }
export interface OnewaySpec { proc: 'oneway'; deps: string[]; factor: string; descriptive: boolean; homogeneity: boolean; welch: boolean; posthoc: PostHocMethod[]; alpha: number; meansPlot: boolean }
export interface CorrSpec { proc: 'corr'; vars: string[]; pearson: boolean; kendall: boolean; spearman: boolean; tails: 'two' | 'one'; flag: boolean }
export interface PartialSpec { proc: 'partial'; vars: string[]; controls: string[]; tails: 'two' | 'one'; zeroOrder: boolean }
export interface LinRegSpec { proc: 'linreg'; dep: string; indeps: string[]; method?: 'enter' | 'stepwise' | 'forward' | 'backward'; r2change?: boolean; ci: boolean; ciLevel: number; descriptives: boolean; collinearity: boolean; durbin: boolean; plotZ: boolean; plotHist: boolean; plotPP: boolean; saveResid: boolean; savePred: boolean }
export interface LogitSpec { proc: 'logistic'; dep: string; covs: string[]; method?: 'enter' | 'forwardLR' | 'backwardLR'; categorical: { id: string; ref: 'first' | 'last' }[]; ciExp: boolean; ciLevel: number; hosmer: boolean; cut: number }
export interface RelSpec { proc: 'reliability'; items: string[]; model: 'alpha'; itemDesc: boolean; scaleDesc: boolean; ifDeleted: boolean; interItem: boolean; scaleLabel: string }
export interface NpChiSpec { proc: 'npChisq'; vars: string[]; expected: 'equal' | number[] }
export interface NpKSSpec { proc: 'npKS'; vars: string[] }
export interface Np2IndSpec { proc: 'np2ind'; vars: string[]; group: string; g1: number | string; g2: number | string; mw: boolean; exact: boolean }
export interface NpKIndSpec { proc: 'npKind'; vars: string[]; group: string; min: number; max: number; kw: boolean; pairwise: boolean }
export interface Np2RelSpec { proc: 'np2rel'; pairs: [string, string][]; wilcoxon: boolean; sign: boolean; mcnemar: boolean }
export interface NpKRelSpec { proc: 'npKrel'; vars: string[]; friedman: boolean }
export interface GraphSpec { proc: 'graph'; type: 'bar' | 'histogram' | 'boxplot' | 'scatter' | 'pie' | 'line' | 'errorbar' | 'clusteredBar'; x?: string; y?: string; group?: string; normal?: boolean; fitLine?: boolean; summary?: 'count' | 'mean' }
export interface QQSpec { proc: 'qq'; vars: string[] }
export interface SampleSizeSpec { proc: 'samplesize'; method: 'slovin' | 'proportion' | 'mean' | 'twoMeans' | 'twoProps'; params: Record<string, number>; dropout: number }
export interface GlmUniSpec { proc: 'glmUni'; dep: string; factors: string[]; covs: string[]; posthoc: ('tukey' | 'bonferroni' | 'lsd')[]; descriptives: boolean; homogeneity: boolean; emmeans: boolean; etaSq: boolean; params: boolean; profile: boolean }
export interface GlmRMSpec { proc: 'glmRM'; factorName: string; levels: string[]; between: string; descriptives: boolean; etaSq: boolean; pairwise: boolean; profile: boolean }
export interface KMSpec { proc: 'km'; time: string; status: string; event: number[]; factor: string; tests: ('logrank' | 'breslow' | 'tarone')[]; table: boolean; meanMedian: boolean; quartiles: boolean; plot: boolean }
export interface CoxSpec { proc: 'cox'; time: string; status: string; event: number[]; covs: string[]; ciExp: boolean; ciLevel: number; plot: boolean }
export interface ROCSpec { proc: 'roc'; tests: string[]; state: string; stateValue: number; largerPositive: boolean; se: boolean; coords: boolean; diagonal: boolean }
export interface FactorSpec { proc: 'factor'; vars: string[]; method: 'pca' | 'paf'; extract: 'eigen' | 'fixed'; minEigen: number; nFactors: number; rotation: 'none' | 'varimax'; kmo: boolean; corr: boolean; antiImage: boolean; scree: boolean; sortSize: boolean; suppress: number }
export interface KMeansSpec { proc: 'kmeans'; vars: string[]; k: number; maxIter: number; initial: boolean; anova: boolean; membership: boolean; saveCluster: boolean }
export interface CurveSpec { proc: 'curvefit'; dep: string; indep: string; models: CurveModel[]; plot: boolean; anova: boolean }
export interface NpBinomSpec { proc: 'npBinom'; vars: string[]; testProp: number; cut: number | null }
export interface NpRunsSpec { proc: 'npRuns'; vars: string[]; cut: 'median' | 'mean' | 'mode' | number }
export interface NpCochranSpec { proc: 'npCochran'; vars: string[]; test: 'cochran' | 'kendallW' }
export interface CaseSumSpec { proc: 'caseSummaries'; vars: string[]; group: string; limit: number; showCases: boolean; stats: ('n' | 'mean' | 'sd' | 'median' | 'min' | 'max' | 'sum')[] }
export interface CodebookSpec { proc: 'codebook'; vars: string[] }

export type AnalysisSpec =
  | FreqSpec | DescSpec | ExploreSpec | CrossSpec | MeansSpec | T1Spec | TIndSpec | TPairSpec | OnewaySpec | CorrSpec | PartialSpec
  | LinRegSpec | LogitSpec | RelSpec | NpChiSpec | NpKSSpec | Np2IndSpec | NpKIndSpec | Np2RelSpec | NpKRelSpec | GraphSpec | QQSpec | SampleSizeSpec
  | GlmUniSpec | GlmRMSpec | KMSpec | CoxSpec | ROCSpec | FactorSpec | KMeansSpec | CurveSpec | NpBinomSpec | NpRunsSpec | NpCochranSpec | CaseSumSpec | CodebookSpec;

export const PROC_TITLE: Record<AnalysisSpec['proc'], string> = {
  frequencies: 'Frequencies', descriptives: 'Descriptives', explore: 'Explore', crosstabs: 'Crosstabs', means: 'Means',
  ttest1: 'T-Test', ttestInd: 'T-Test', ttestPaired: 'T-Test', oneway: 'Oneway', corr: 'Correlations', partial: 'Partial Corr',
  linreg: 'Regression', logistic: 'Logistic Regression', reliability: 'Reliability', npChisq: 'NPar Tests', npKS: 'NPar Tests',
  np2ind: 'NPar Tests', npKind: 'NPar Tests', np2rel: 'NPar Tests', npKrel: 'NPar Tests', graph: 'Graph', qq: 'PPlot', samplesize: 'Sample Size',
  glmUni: 'Univariate Analysis of Variance', glmRM: 'General Linear Model', km: 'Kaplan-Meier', cox: 'Cox Regression', roc: 'ROC Curve', factor: 'Factor Analysis',
  kmeans: 'Quick Cluster', curvefit: 'Curve Fit', npBinom: 'NPar Tests', npRuns: 'NPar Tests', npCochran: 'NPar Tests', caseSummaries: 'Summarize', codebook: 'Codebook',
};
