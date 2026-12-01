import { useStore } from '../../store';
import * as AD from './AnalysisDialogs';
import * as DD from './DataDialogs';
import * as XD from './AdvancedDialogs';
import * as TD from './TransformDialogs';

const MAP: Record<string, () => JSX.Element | null> = {
  frequencies: AD.FrequenciesDialog, descriptives: AD.DescriptivesDialog, explore: AD.ExploreDialog, crosstabs: AD.CrosstabsDialog, qq: AD.QQDialog,
  means: AD.MeansDialog, ttest1: AD.TTest1Dialog, ttestInd: AD.TTestIndDialog, ttestPaired: AD.TTestPairedDialog, oneway: AD.OnewayDialog,
  corr: AD.CorrDialog, partial: AD.PartialDialog, linreg: AD.LinRegDialog, logistic: AD.LogisticDialog, reliability: AD.ReliabilityDialog,
  np2ind: AD.Np2IndDialog, npKind: AD.NpKIndDialog, np2rel: AD.Np2RelDialog, npKrel: AD.NpKRelDialog, npChisq: AD.NpChisqDialog, npKS: AD.NpKSDialog,
  varType: DD.VarTypeDialog, valueLabels: DD.ValueLabelsDialog, missing: DD.MissingDialog,
  sortCases: DD.SortCasesDialog, selectCases: DD.SelectCasesDialog, splitFile: DD.SplitFileDialog, weightCases: DD.WeightCasesDialog,
  duplicates: DD.DuplicatesDialog, merge: DD.MergeDialog, compute: DD.ComputeDialog, recodeDiff: DD.RecodeDiffDialog, recodeSame: DD.RecodeSameDialog,
  autoRecode: DD.AutoRecodeDialog, find: DD.FindDialog, gotoCase: () => DD.GotoDialog({ kind: 'case' }), gotoVar: () => DD.GotoDialog({ kind: 'var' }),
  variablesInfo: DD.VariablesInfoDialog, openCase: DD.OpenCaseDialog, about: DD.AboutDialog, graph: DD.GraphDialog, samplesize: DD.SampleSizeDialog,
  testChooser: DD.TestChooserDialog,
  glmUni: XD.GlmUniDialog, glmRM: XD.GlmRMDialog, km: XD.KMDialog, cox: XD.CoxDialog, roc: XD.ROCDialog, factor: XD.FactorDialog, kmeans: XD.KMeansDialog,
  curvefit: XD.CurveFitDialog, npBinom: XD.NpBinomDialog, npRuns: XD.NpRunsDialog, caseSummaries: XD.CaseSummariesDialog, codebook: XD.CodebookDialog, chartBuilder: XD.ChartBuilderDialog, syntaxRef: XD.SyntaxRefDialog,
  countValues: TD.CountDialog, rankCases: TD.RankDialog, visualBin: TD.VisualBinDialog, replaceMissing: TD.ReplaceMissingDialog, transpose: TD.TransposeDialog, aggregate: TD.AggregateDialog, defineProps: TD.DefineVarPropsDialog, datasets: TD.DatasetsDialog, fileComments: TD.FileCommentsDialog,
};

export function DialogHost() {
  const dlg = useStore((s) => s.ui.dialog);
  if (!dlg) return null;
  const C = MAP[dlg.id];
  if (!C) return null;
  // key → state lokal dialog di-reset setiap kali dibuka untuk variabel berbeda
  return <C key={`${dlg.id}:${JSON.stringify(dlg.props ?? {})}`} />;
}
