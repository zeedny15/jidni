// Definisi menu bar ala IBM SPSS Statistics. Setiap item memiliki aksi nyata.
import { useStore } from '../store';
import * as A from './actions';

export interface MenuItem {
  label: string;
  dialog?: string;
  props?: Record<string, unknown>;
  action?: () => void;
  shortcut?: string;
  sub?: MenuItem[];
  sep?: boolean;
  checked?: () => boolean;
  disabled?: () => boolean;
  hint?: string;
}
const st = () => useStore.getState();
const sep: MenuItem = { label: '', sep: true };
const dlg = (label: string, dialog: string, props?: Record<string, unknown>, hint?: string): MenuItem => ({ label, dialog, props, hint });
const noData = () => st().dataset.variables.length === 0;

export const MENUS: { label: string; items: MenuItem[] }[] = [
  {
    label: 'File',
    items: [
      { label: 'New', sub: [{ label: 'Data', action: A.newData }, { label: 'Syntax', action: () => st().setUI({ win: 'syntax' }) }, { label: 'Output', action: () => { st().clearOutput(); st().setUI({ win: 'output' }); } }] },
      { label: 'Open', sub: [{ label: 'Data... (.sav, .csv, .xlsx, .jidni.json)', action: A.openFile, shortcut: 'Ctrl+O' }, { label: 'Sample Dataset (Tutorial SPSS)...', dialog: 'openCase' }, { label: 'Syntax (.sps)...', action: A.openSyntax }] },
      { label: 'Import Data', sub: [{ label: 'SPSS Statistics (.sav)...', action: A.openFile }, { label: 'Excel...', action: A.openFile }, { label: 'CSV Data...', action: A.openFile }] },
      sep,
      { label: 'Save', action: A.saveProject, shortcut: 'Ctrl+S' },
      { label: 'Save As... (.sav SPSS)', action: A.exportSAV, shortcut: 'Ctrl+Shift+S' },
      { label: 'Save Project (.jidni.json, data + output + syntax)', action: A.saveProject },
      { label: 'Save Syntax (.sps)', action: A.saveSyntax },
      { label: 'Export', sub: [{ label: 'SPSS Statistics (.sav)...', action: A.exportSAV }, { label: 'Excel (.xlsx)...', action: A.exportXLSX }, { label: 'CSV...', action: A.exportCSV }, { label: 'Output sebagai HTML...', action: () => A.exportOutputHTML() }] },
      sep,
      { label: 'Print Output...', action: () => { st().setUI({ win: 'output' }); setTimeout(() => window.print(), 300); } },
      sep,
      { label: 'Exit (ke Home)', action: () => st().go('home') },
    ],
  },
  {
    label: 'Edit',
    items: [
      { label: 'Undo', action: () => st().undo(), shortcut: 'Ctrl+Z', disabled: () => !st().past.length },
      { label: 'Redo', action: () => st().redo(), shortcut: 'Ctrl+Y', disabled: () => !st().future.length },
      sep,
      { label: 'Copy', action: () => { const s = st().ui.selected; A.copySelection(s.row, s.col, s.row, s.col); }, shortcut: 'Ctrl+C' },
      { label: 'Paste', action: () => { const s = st().ui.selected; A.pasteAt(s.row, s.col); }, shortcut: 'Ctrl+V' },
      { label: 'Clear', action: () => { const { dataset, ui, commit } = st(); const v = dataset.variables[ui.selected.col]; if (v && dataset.rows[ui.selected.row]) commit({ ...dataset, rows: dataset.rows.map((r, i) => (i === ui.selected.row ? { ...r, [v.id]: null } : r)) }); }, shortcut: 'Del' },
      sep,
      { label: 'Insert Variable', action: A.insertVariableAtSelection },
      { label: 'Insert Cases', action: A.insertCaseAtSelection },
      { label: 'Delete Variable', action: A.deleteSelectedVariable, disabled: noData },
      { label: 'Delete Case', action: A.deleteSelectedCase },
      sep,
      { label: 'Find...', dialog: 'find', shortcut: 'Ctrl+F', disabled: noData },
      { label: 'Replace...', dialog: 'find', props: { replace: true }, shortcut: 'Ctrl+H', disabled: noData },
      { label: 'Go to Case...', dialog: 'gotoCase' },
      { label: 'Go to Variable...', dialog: 'gotoVar', disabled: noData },
      sep,
      { label: 'Options...', action: () => st().go('settings') },
    ],
  },
  {
    label: 'View',
    items: [
      { label: 'Value Labels', action: () => st().setUI({ valueLabels: !st().ui.valueLabels }), checked: () => st().ui.valueLabels },
      { label: 'Data View', action: () => st().setUI({ win: 'data', editorTab: 'data' }), checked: () => st().ui.win === 'data' && st().ui.editorTab === 'data' },
      { label: 'Variable View', action: () => st().setUI({ win: 'data', editorTab: 'variable' }), checked: () => st().ui.win === 'data' && st().ui.editorTab === 'variable' },
      sep,
      { label: 'Output Viewer', action: () => st().setUI({ win: 'output' }) },
      { label: 'Syntax Editor', action: () => st().setUI({ win: 'syntax' }) },
      { label: 'Interpretation Assistant', action: () => st().setSettings({ showInterp: !st().settings.showInterp }), checked: () => st().settings.showInterp },
      { label: 'Sidebar Navigasi', action: () => st().setUI({ sidebarOpen: !st().ui.sidebarOpen }), checked: () => st().ui.sidebarOpen },
      sep,
      { label: 'Status Bar', action: () => st().setUI({ statusBar: st().ui.statusBar === false }), checked: () => st().ui.statusBar !== false },
      { label: 'Toolbars', action: () => st().setUI({ toolbar: st().ui.toolbar === false }), checked: () => st().ui.toolbar !== false },
      { label: 'Grid Lines', action: () => st().setUI({ gridLines: st().ui.gridLines === false }), checked: () => st().ui.gridLines !== false },
      { label: 'Variables in output', sub: (['labels', 'names', 'both'] as const).map((m) => ({ label: { labels: 'Labels', names: 'Names', both: 'Labels and Names' }[m], action: () => st().setSettings({ varDisplay: m }), checked: () => (st().settings.varDisplay ?? 'labels') === m })) },
    ],
  },
  {
    label: 'Data',
    items: [
      dlg('Define Variable Properties...', 'defineProps'),
      dlg('Sort Cases...', 'sortCases'),
      dlg('Select Cases...', 'selectCases'),
      dlg('Split File...', 'splitFile'),
      dlg('Weight Cases...', 'weightCases'),
      sep,
      { label: 'Merge Files', sub: [dlg('Add Cases...', 'merge', { mode: 'cases' }), dlg('Add Variables...', 'merge', { mode: 'vars' })] },
      dlg('Identify Duplicate Cases...', 'duplicates'),
      sep,
      dlg('Transpose...', 'transpose'),
      dlg('Aggregate...', 'aggregate'),
    ].map((i) => ({ ...i, disabled: i.sep ? undefined : noData })),
  },
  {
    label: 'Transform',
    items: [
      dlg('Compute Variable...', 'compute'),
      dlg('Count Values within Cases...', 'countValues'),
      sep,
      dlg('Recode into Same Variables...', 'recodeSame'),
      dlg('Recode into Different Variables...', 'recodeDiff'),
      dlg('Automatic Recode...', 'autoRecode'),
      dlg('Visual Binning...', 'visualBin'),
      sep,
      dlg('Rank Cases...', 'rankCases'),
      dlg('Replace Missing Values...', 'replaceMissing'),
    ].map((i) => ({ ...i, disabled: i.sep ? undefined : noData })),
  },
  {
    label: 'Analyze',
    items: [
      { label: 'Reports', sub: [dlg('Codebook...', 'codebook'), dlg('Case Summaries...', 'caseSummaries')] },
      { label: 'Descriptive Statistics', sub: [dlg('Frequencies...', 'frequencies'), dlg('Descriptives...', 'descriptives'), dlg('Explore...', 'explore'), dlg('Crosstabs...', 'crosstabs'), sep, dlg('Q-Q Plots...', 'qq')] },
      { label: 'Compare Means', sub: [dlg('Means...', 'means'), dlg('One-Sample T Test...', 'ttest1'), dlg('Independent-Samples T Test...', 'ttestInd'), dlg('Paired-Samples T Test...', 'ttestPaired'), dlg('One-Way ANOVA...', 'oneway')] },
      { label: 'General Linear Model', sub: [dlg('Univariate...', 'glmUni'), dlg('Repeated Measures...', 'glmRM')] },
      { label: 'Correlate', sub: [dlg('Bivariate...', 'corr'), dlg('Partial...', 'partial')] },
      { label: 'Regression', sub: [dlg('Linear...', 'linreg'), dlg('Curve Estimation...', 'curvefit'), sep, dlg('Binary Logistic...', 'logistic')] },
      { label: 'Classify', sub: [dlg('K-Means Cluster...', 'kmeans')] },
      { label: 'Dimension Reduction', sub: [dlg('Factor...', 'factor')] },
      { label: 'Scale', sub: [dlg('Reliability Analysis...', 'reliability')] },
      { label: 'Nonparametric Tests', sub: [{ label: 'Legacy Dialogs', sub: [dlg('Chi-square...', 'npChisq'), dlg('Binomial...', 'npBinom'), dlg('Runs...', 'npRuns'), dlg('1-Sample K-S...', 'npKS'), dlg('2 Independent Samples...', 'np2ind'), dlg('K Independent Samples...', 'npKind'), dlg('2 Related Samples...', 'np2rel'), dlg('K Related Samples...', 'npKrel')] }] },
      { label: 'Survival', sub: [dlg('Kaplan-Meier...', 'km'), dlg('Cox Regression...', 'cox')] },
      sep,
      dlg('ROC Curve...', 'roc'),
      dlg('Power Analysis / Sample Size...', 'samplesize'),
    ],
  },
  {
    label: 'Graphs',
    items: [dlg('Chart Builder...', 'chartBuilder'), sep, { label: 'Legacy Dialogs', sub: [dlg('Bar...', 'graph', { type: 'bar' }), dlg('Clustered Bar...', 'graph', { type: 'clusteredBar' }), dlg('Line...', 'graph', { type: 'line' }), dlg('Pie...', 'graph', { type: 'pie' }), sep, dlg('Boxplot...', 'graph', { type: 'boxplot' }), dlg('Error Bar...', 'graph', { type: 'errorbar' }), dlg('Histogram...', 'graph', { type: 'histogram' }), dlg('Scatter/Dot...', 'graph', { type: 'scatter' })] }],
  },
  {
    label: 'Utilities',
    items: [dlg('Variables...', 'variablesInfo'), dlg('Data File Comments...', 'fileComments'), dlg('Statistics Coach (Pilih Uji)...', 'testChooser'), sep, { label: 'Clear Output', action: () => st().clearOutput() }, { label: 'Reset Weight/Filter/Split', action: () => { const d = st().dataset; st().commit({ ...d, weightVar: null, filterVar: null, splitVars: [], splitMode: null }); st().toast('Weight, filter, dan split dimatikan.', 'success'); } }],
  },
  {
    label: 'Extensions',
    items: [dlg('Kalkulator Besar Sampel (Bab 13)...', 'samplesize'), dlg('Pemilih Uji Statistik (Bab 14)...', 'testChooser'), { label: 'Dataset Tutorial SPSS...', dialog: 'openCase' }],
  },
  {
    label: 'Window',
    items: [{ label: 'Data Editor', action: () => st().setUI({ win: 'data' }) }, { label: 'Output Viewer', action: () => st().setUI({ win: 'output' }) }, { label: 'Syntax Editor', action: () => st().setUI({ win: 'syntax' }) }, sep, dlg('DataSet (Switch / Close)...', 'datasets')],
  },
  {
    label: 'Help',
    items: [{ label: 'Materi Tutorial SPSS', action: () => st().go('materi') }, { label: 'Topics (Learning Materials)', action: () => st().go('learn') }, { label: 'Tutorial Center', action: () => st().go('tutorials') }, dlg('Statistics Coach...', 'testChooser'), dlg('Command Syntax Reference...', 'syntaxRef'), sep, dlg('About METLIT JIDNI...', 'about')],
  },
];
