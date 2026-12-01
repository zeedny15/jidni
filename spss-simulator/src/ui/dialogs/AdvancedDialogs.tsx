// Dialog prosedur lanjutan: GLM, Survival, ROC, Factor, K-Means, Curve Estimation, Binomial/Runs, Reports.
import { useState } from 'react';
import { useStore } from '../../store';
import { Check, Dlg, Fieldset, Radio, VarSelector, isNum, useDraft } from './Dialog';
import { AnalysisSpec } from '../../analysis/specs';
import { CURVE_LABEL, CurveModel } from '../../engine/extra';
import { err, numOnly, useRunner, useSub } from './AnalysisDialogs';

const num = (s: unknown) => Number(String(s).replace(',', '.').trim());
const parseList = (s: string) => s.split(/[\s;,]+/).map((x) => num(x)).filter((x) => Number.isFinite(x));
const SideBtn = ({ id, label, onClick, disabled }: { id: string; label: string; onClick: () => void; disabled?: boolean }) => (
  <button type="button" className="btn" onClick={onClick} disabled={disabled} data-tut={`btn:${id}:${label}`}>{label}</button>
);

// ======================= GLM Univariate =======================
export function GlmUniDialog() {
  const id = 'glmUni';
  const [d, set, reset] = useDraft(id, () => ({ dep: '', factors: [] as string[], covs: [] as string[], tukey: false, bonferroni: false, lsd: false, descriptives: false, homogeneity: false, emmeans: false, etaSq: false, params: false, profile: false }));
  const r = useRunner(id);
  const sub = useSub(d, set);
  const spec = (): AnalysisSpec | null => (!d.dep ? err('Masukkan variabel outcome numerik ke Dependent Variable.') : !d.factors.length && !d.covs.length ? err('Masukkan minimal satu Fixed Factor atau Covariate.') : d.factors.length > 3 ? err('Simulator mendukung maksimal 3 fixed factor.') : {
    proc: 'glmUni', dep: d.dep, factors: d.factors, covs: d.covs, posthoc: (['tukey', 'bonferroni', 'lsd'] as const).filter((m) => d[m]), descriptives: d.descriptives, homogeneity: d.homogeneity, emmeans: d.emmeans, etaSq: d.etaSq, params: d.params, profile: d.profile,
  });
  return (
    <>
      <Dlg id={id} title="Univariate" width={640} onOk={() => r.ok(spec())} onPaste={() => r.paste(spec())} onReset={reset}>
        <div className="flex gap-3">
          <div className="flex-1"><VarSelector id={id} value={d} onChange={(k, v) => set({ [k]: v })} sourceRows={13}
            targets={[{ key: 'dep', label: 'Dependent Variable:', multi: false, accept: numOnly }, { key: 'factors', label: 'Fixed Factor(s):', multi: true, rows: 4 }, { key: 'covs', label: 'Covariate(s):', multi: true, rows: 3, accept: numOnly }]} /></div>
          <div className="flex flex-col gap-2 w-[100px]">
            <SideBtn id={id} label="Plots..." onClick={() => sub.open('plots')} disabled={!d.factors.length} />
            <SideBtn id={id} label="Post Hoc..." onClick={() => sub.open('posthoc')} disabled={!d.factors.length} />
            <SideBtn id={id} label="EM Means..." onClick={() => sub.open('emm')} disabled={!d.factors.length} />
            <SideBtn id={id} label="Options..." onClick={() => sub.open('opt')} />
          </div>
        </div>
      </Dlg>
      {sub.sub === 'plots' && (
        <Dlg id={`${id}.plots`} title="Univariate: Profile Plots" sub width={380} onOk={sub.cont} onCancel={sub.cancel} helpKey={id}>
          <Check label={`Profile plot: ${useStore.getState().dataset.variables.filter((v) => d.factors.slice(0, 2).includes(v.id)).map((v) => v.name).join('*')}`} checked={d.profile} onChange={(v) => set({ profile: v })} tut={`chk:${id}:profile`} />
          <p className="text-[11.5px] text-gray-600 mt-1">Faktor pertama = Horizontal Axis, faktor kedua = Separate Lines.</p>
        </Dlg>
      )}
      {sub.sub === 'posthoc' && (
        <Dlg id={`${id}.posthoc`} title="Univariate: Post Hoc Multiple Comparisons for Observed Means" sub width={420} onOk={sub.cont} onCancel={sub.cancel} helpKey={id}>
          <Fieldset title="Equal Variances Assumed"><div className="flex gap-6"><Check label="LSD" checked={d.lsd} onChange={(v) => set({ lsd: v })} /><Check label="Bonferroni" checked={d.bonferroni} onChange={(v) => set({ bonferroni: v })} /><Check label="Tukey" checked={d.tukey} onChange={(v) => set({ tukey: v })} tut={`chk:${id}:tukey`} /></div></Fieldset>
          <p className="text-[11.5px] text-gray-600">Post hoc diterapkan untuk semua fixed factor dengan ≥ 3 level.</p>
        </Dlg>
      )}
      {sub.sub === 'emm' && (
        <Dlg id={`${id}.emm`} title="Univariate: Estimated Marginal Means" sub width={380} onOk={sub.cont} onCancel={sub.cancel} helpKey={id}>
          <Check label="Display Means for: semua faktor dan interaksinya" checked={d.emmeans} onChange={(v) => set({ emmeans: v })} tut={`chk:${id}:emmeans`} />
        </Dlg>
      )}
      {sub.sub === 'opt' && (
        <Dlg id={`${id}.opt`} title="Univariate: Options" sub width={420} onOk={sub.cont} onCancel={sub.cancel} helpKey={id}>
          <Fieldset title="Display">
            <div className="grid grid-cols-2 gap-1">
              <Check label="Descriptive statistics" checked={d.descriptives} onChange={(v) => set({ descriptives: v })} tut={`chk:${id}:descriptives`} />
              <Check label="Homogeneity tests" checked={d.homogeneity} onChange={(v) => set({ homogeneity: v })} tut={`chk:${id}:homogeneity`} />
              <Check label="Estimates of effect size" checked={d.etaSq} onChange={(v) => set({ etaSq: v })} tut={`chk:${id}:etaSq`} />
              <Check label="Parameter estimates" checked={d.params} onChange={(v) => set({ params: v })} />
            </div>
          </Fieldset>
        </Dlg>
      )}
    </>
  );
}

// ======================= GLM Repeated Measures =======================
export function GlmRMDialog() {
  const id = 'glmRM';
  const [d, set, reset] = useDraft(id, () => ({ factorName: 'waktu', nLevels: '3', defined: false, levels: [] as string[], between: '', descriptives: true, etaSq: true, pairwise: false, profile: false }));
  const r = useRunner(id);
  const sub = useSub(d, set);
  const k = Math.round(num(d.nLevels));
  const ds = useStore((s) => s.dataset);
  if (!d.defined) {
    const define = () => {
      if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(String(d.factorName))) return void err('Within-Subject Factor Name harus diawali huruf tanpa spasi.');
      if (!(k >= 2 && k <= 12)) return void err('Number of Levels harus 2–12.');
      set({ defined: true });
    };
    return (
      <Dlg id={`${id}.define`} title="Repeated Measures Define Factor(s)" width={380} okLabel="Define" onOk={define} onReset={reset} helpKey={id}>
        <div className="grid grid-cols-[170px_1fr] gap-2 items-center">
          <span>Within-Subject Factor Name:</span><input className="inp" value={d.factorName} onChange={(e) => set({ factorName: e.target.value })} data-tut={`inp:${id}:factorName`} />
          <span>Number of Levels:</span><input className="inp w-16" value={d.nLevels} onChange={(e) => set({ nLevels: e.target.value })} data-tut={`inp:${id}:nLevels`} />
        </div>
        <p className="text-[11.5px] text-gray-600 mt-2">Contoh: faktor “waktu” dengan 3 level = pre, post, follow-up (data format wide, satu kolom per waktu).</p>
      </Dlg>
    );
  }
  const spec = (): AnalysisSpec | null => (d.levels.length !== k ? err(`Isi tepat ${k} variabel ke Within-Subjects Variables (${d.factorName}).`) : { proc: 'glmRM', factorName: String(d.factorName), levels: d.levels, between: d.between, descriptives: d.descriptives, etaSq: d.etaSq, pairwise: d.pairwise, profile: d.profile });
  return (
    <>
      <Dlg id={id} title="Repeated Measures" width={640} onOk={() => r.ok(spec())} onPaste={() => r.paste(spec())} onReset={reset}>
        <div className="flex gap-3">
          <div className="flex-1"><VarSelector id={id} value={d} onChange={(key, v) => set({ [key]: v })} sourceRows={12}
            targets={[{ key: 'levels', label: `Within-Subjects Variables (${d.factorName}):`, multi: true, rows: Math.min(8, k), accept: numOnly, display: (v) => `${v.name}(${d.levels.indexOf(v.id) + 1})` }, { key: 'between', label: 'Between-Subjects Factor(s):', multi: false }]} />
            <div className="text-[11.5px] text-gray-600 mt-1 ml-[38px]">{d.levels.length}/{k} level terisi. Urutan variabel = urutan level.</div></div>
          <div className="flex flex-col gap-2 w-[100px]">
            <button type="button" className="btn" onClick={() => set({ defined: false })}>Define...</button>
            <SideBtn id={id} label="Plots..." onClick={() => sub.open('plots')} />
            <SideBtn id={id} label="EM Means..." onClick={() => sub.open('emm')} />
            <SideBtn id={id} label="Options..." onClick={() => sub.open('opt')} />
          </div>
        </div>
      </Dlg>
      {sub.sub === 'plots' && <Dlg id={`${id}.plots`} title="Repeated Measures: Profile Plots" sub width={380} onOk={sub.cont} onCancel={sub.cancel} helpKey={id}><Check label={`${d.factorName}${d.between ? `*${ds.variables.find((v) => v.id === d.between)?.name}` : ''}`} checked={d.profile} onChange={(v) => set({ profile: v })} /></Dlg>}
      {sub.sub === 'emm' && <Dlg id={`${id}.emm`} title="Repeated Measures: Estimated Marginal Means" sub width={380} onOk={sub.cont} onCancel={sub.cancel} helpKey={id}><Check label="Compare main effects (Confidence interval adjustment: Bonferroni)" checked={d.pairwise} onChange={(v) => set({ pairwise: v })} tut={`chk:${id}:pairwise`} /></Dlg>}
      {sub.sub === 'opt' && <Dlg id={`${id}.opt`} title="Repeated Measures: Options" sub width={380} onOk={sub.cont} onCancel={sub.cancel} helpKey={id}><Fieldset title="Display"><Check label="Descriptive statistics" checked={d.descriptives} onChange={(v) => set({ descriptives: v })} /><Check label="Estimates of effect size" checked={d.etaSq} onChange={(v) => set({ etaSq: v })} /></Fieldset></Dlg>}
    </>
  );
}

// ======================= Survival =======================
function EventDlg({ id, value, onChange, onOk, onCancel }: { id: string; value: string; onChange: (s: string) => void; onOk: () => void; onCancel: () => void }) {
  return (
    <Dlg id={`${id}.event`} title="Define Event for Status Variable" sub width={360} onOk={onOk} onCancel={onCancel} helpKey={id}>
      <div className="flex items-center gap-2">Value(s) Indicating Event Has Occurred — Single value / list: <input className="inp w-24" value={value} onChange={(e) => onChange(e.target.value)} data-tut={`inp:${id}:event`} autoFocus /></div>
      <p className="text-[11.5px] text-gray-600 mt-2">Contoh: 1 = meninggal/kambuh (event), 0 = tersensor.</p>
    </Dlg>
  );
}

export function KMDialog() {
  const id = 'km';
  const [d, set, reset] = useDraft(id, () => ({ time: '', status: '', event: '', factor: '', logrank: true, breslow: false, tarone: false, table: true, meanMedian: true, quartiles: false, plot: true }));
  const r = useRunner(id);
  const sub = useSub(d, set);
  const spec = (): AnalysisSpec | null => {
    if (!d.time || !d.status) return err('Isi Time dan Status.');
    const ev = parseList(String(d.event));
    if (!ev.length) return err('Klik Define Event... dan isi nilai event.');
    return { proc: 'km', time: d.time, status: d.status, event: ev, factor: d.factor, tests: (['logrank', 'breslow', 'tarone'] as const).filter((t) => d[t]), table: d.table, meanMedian: d.meanMedian, quartiles: d.quartiles, plot: d.plot };
  };
  return (
    <>
      <Dlg id={id} title="Kaplan-Meier" width={620} onOk={() => r.ok(spec())} onPaste={() => r.paste(spec())} onReset={reset}>
        <div className="flex gap-3">
          <div className="flex-1"><VarSelector id={id} value={d} onChange={(k, v) => set({ [k]: v })} sourceRows={11}
            targets={[{ key: 'time', label: 'Time:', multi: false, accept: numOnly }, { key: 'status', label: 'Status:', multi: false, accept: numOnly, display: (v) => `${v.name}(${d.event || '?'})`, extra: <button type="button" className="btn mt-1" disabled={!d.status} onClick={() => sub.open('event')} data-tut={`btn:${id}:Define Event...`}>Define Event...</button> }, { key: 'factor', label: 'Factor:', multi: false }]} /></div>
          <div className="flex flex-col gap-2 w-[120px]">
            <SideBtn id={id} label="Compare Factor..." onClick={() => sub.open('cmp')} disabled={!d.factor} />
            <SideBtn id={id} label="Options..." onClick={() => sub.open('opt')} />
          </div>
        </div>
      </Dlg>
      {sub.sub === 'event' && <EventDlg id={id} value={String(d.event)} onChange={(v) => set({ event: v })} onOk={sub.cont} onCancel={sub.cancel} />}
      {sub.sub === 'cmp' && <Dlg id={`${id}.cmp`} title="Kaplan-Meier: Compare Factor Levels" sub width={360} onOk={sub.cont} onCancel={sub.cancel} helpKey={id}><Fieldset title="Test Statistics"><Check label="Log rank" checked={d.logrank} onChange={(v) => set({ logrank: v })} tut={`chk:${id}:logrank`} /><Check label="Breslow" checked={d.breslow} onChange={(v) => set({ breslow: v })} /><Check label="Tarone-Ware" checked={d.tarone} onChange={(v) => set({ tarone: v })} /></Fieldset><p className="text-[11.5px]">Pooled over strata — Overall comparison.</p></Dlg>}
      {sub.sub === 'opt' && <Dlg id={`${id}.opt`} title="Kaplan-Meier: Options" sub width={380} onOk={sub.cont} onCancel={sub.cancel} helpKey={id}><Fieldset title="Statistics"><Check label="Survival table(s)" checked={d.table} onChange={(v) => set({ table: v })} /><Check label="Mean and median survival" checked={d.meanMedian} onChange={(v) => set({ meanMedian: v })} /><Check label="Quartiles" checked={d.quartiles} onChange={(v) => set({ quartiles: v })} /></Fieldset><Fieldset title="Plots"><Check label="Survival" checked={d.plot} onChange={(v) => set({ plot: v })} tut={`chk:${id}:plot`} /></Fieldset></Dlg>}
    </>
  );
}

export function CoxDialog() {
  const id = 'cox';
  const [d, set, reset] = useDraft(id, () => ({ time: '', status: '', event: '', covs: [] as string[], ciExp: true, ciLevel: 95, plot: false }));
  const r = useRunner(id);
  const sub = useSub(d, set);
  const spec = (): AnalysisSpec | null => {
    if (!d.time || !d.status) return err('Isi Time dan Status.');
    const ev = parseList(String(d.event));
    if (!ev.length) return err('Klik Define Event... dan isi nilai event.');
    if (!d.covs.length) return err('Masukkan Covariates.');
    return { proc: 'cox', time: d.time, status: d.status, event: ev, covs: d.covs, ciExp: d.ciExp, ciLevel: d.ciLevel, plot: d.plot };
  };
  return (
    <>
      <Dlg id={id} title="Cox Regression" width={620} onOk={() => r.ok(spec())} onPaste={() => r.paste(spec())} onReset={reset}>
        <div className="flex gap-3">
          <div className="flex-1"><VarSelector id={id} value={d} onChange={(k, v) => set({ [k]: v })} sourceRows={11}
            targets={[{ key: 'time', label: 'Time:', multi: false, accept: numOnly }, { key: 'status', label: 'Status:', multi: false, accept: numOnly, display: (v) => `${v.name}(${d.event || '?'})`, extra: <button type="button" className="btn mt-1" disabled={!d.status} onClick={() => sub.open('event')} data-tut={`btn:${id}:Define Event...`}>Define Event...</button> }, { key: 'covs', label: 'Block 1 of 1 — Covariates:', multi: true, rows: 5, accept: numOnly }]} />
            <div className="mt-2 ml-[38px] flex items-center gap-2">Method: <select className="inp"><option>Enter</option></select></div></div>
          <div className="flex flex-col gap-2 w-[100px]">
            <SideBtn id={id} label="Plots..." onClick={() => sub.open('plots')} />
            <SideBtn id={id} label="Options..." onClick={() => sub.open('opt')} />
          </div>
        </div>
      </Dlg>
      {sub.sub === 'event' && <EventDlg id={id} value={String(d.event)} onChange={(v) => set({ event: v })} onOk={sub.cont} onCancel={sub.cancel} />}
      {sub.sub === 'plots' && <Dlg id={`${id}.plots`} title="Cox Regression: Plots" sub width={340} onOk={sub.cont} onCancel={sub.cancel} helpKey={id}><Check label="Survival (at mean of covariates)" checked={d.plot} onChange={(v) => set({ plot: v })} /></Dlg>}
      {sub.sub === 'opt' && <Dlg id={`${id}.opt`} title="Cox Regression: Options" sub width={360} onOk={sub.cont} onCancel={sub.cancel} helpKey={id}><div className="flex items-center gap-2"><Check label="CI for exp(B):" checked={d.ciExp} onChange={(v) => set({ ciExp: v })} /><input className="inp w-12" value={d.ciLevel} onChange={(e) => set({ ciLevel: Number(e.target.value) || 95 })} />%</div></Dlg>}
    </>
  );
}

// ======================= ROC =======================
export function ROCDialog() {
  const id = 'roc';
  const [d, set, reset] = useDraft(id, () => ({ tests: [] as string[], state: '', stateValue: '1', curve: true, diagonal: true, se: true, coords: false, largerPositive: true }));
  const r = useRunner(id);
  const sub = useSub(d, set);
  const spec = (): AnalysisSpec | null => {
    if (!d.tests.length) return err('Masukkan Test Variable (skor/hasil uji diagnostik).');
    if (!d.state) return err('Masukkan State Variable (status penyakit menurut baku emas).');
    const sv = num(d.stateValue);
    if (!Number.isFinite(sv)) return err('Isi Value of State Variable (kode positif, mis. 1).');
    return { proc: 'roc', tests: d.tests, state: d.state, stateValue: sv, largerPositive: d.largerPositive, se: d.se, coords: d.coords, diagonal: d.diagonal };
  };
  return (
    <>
      <Dlg id={id} title="ROC Curve" width={600} onOk={() => r.ok(spec())} onPaste={() => r.paste(spec())} onReset={reset}>
        <div className="flex gap-3">
          <div className="flex-1">
            <VarSelector id={id} value={d} onChange={(k, v) => set({ [k]: v })} sourceRows={9} targets={[{ key: 'tests', label: 'Test Variable:', multi: true, rows: 4, accept: numOnly }, { key: 'state', label: 'State Variable:', multi: false, accept: numOnly }]} />
            <div className="mt-1 ml-[38px] flex items-center gap-2">Value of State Variable: <input className="inp w-16" value={d.stateValue} onChange={(e) => set({ stateValue: e.target.value })} data-tut={`inp:${id}:stateValue`} /></div>
            <Fieldset title="Display"><Check label="ROC Curve" checked={d.curve} onChange={(v) => set({ curve: v })} /><div className="pl-6"><Check label="With diagonal reference line" checked={d.diagonal} onChange={(v) => set({ diagonal: v })} /></div><Check label="Standard error and confidence interval" checked={d.se} onChange={(v) => set({ se: v })} tut={`chk:${id}:se`} /><Check label="Coordinate points of the ROC Curve" checked={d.coords} onChange={(v) => set({ coords: v })} tut={`chk:${id}:coords`} /></Fieldset>
          </div>
          <div className="flex flex-col gap-2 w-[100px]"><SideBtn id={id} label="Options..." onClick={() => sub.open('opt')} /></div>
        </div>
      </Dlg>
      {sub.sub === 'opt' && <Dlg id={`${id}.opt`} title="ROC Curve: Options" sub width={380} onOk={sub.cont} onCancel={sub.cancel} helpKey={id}><Fieldset title="Test Direction"><Radio name="dir" label="Larger test result indicates more positive test" checked={d.largerPositive} onChange={() => set({ largerPositive: true })} /><Radio name="dir" label="Smaller test result indicates more positive test" checked={!d.largerPositive} onChange={() => set({ largerPositive: false })} /></Fieldset><p className="text-[11.5px]">Classification: Include cutoff value for positive classification. Distribution assumption: Nonparametric. CI level: 95%.</p></Dlg>}
    </>
  );
}

// ======================= Factor =======================
export function FactorDialog() {
  const id = 'factor';
  const [d, set, reset] = useDraft(id, () => ({ vars: [] as string[], method: 'pca', extract: 'eigen', minEigen: '1', nFactors: '2', rotation: 'none', kmo: false, corr: false, antiImage: false, scree: false, sortSize: false, suppress: false, suppressVal: '.30' }));
  const r = useRunner(id);
  const sub = useSub(d, set);
  const spec = (): AnalysisSpec | null => {
    if (d.vars.length < 3) return err('Masukkan minimal 3 variabel (item).');
    const nf = Math.round(num(d.nFactors));
    if (d.extract === 'fixed' && !(nf >= 1 && nf < d.vars.length)) return err('Number of factors harus 1 sampai (jumlah variabel − 1).');
    return { proc: 'factor', vars: d.vars, method: d.method as 'pca', extract: d.extract as 'eigen', minEigen: num(d.minEigen) || 1, nFactors: nf, rotation: d.rotation as 'none', kmo: d.kmo, corr: d.corr, antiImage: d.antiImage, scree: d.scree, sortSize: d.sortSize, suppress: d.suppress ? num(d.suppressVal) || 0 : 0 };
  };
  return (
    <>
      <Dlg id={id} title="Factor Analysis" width={600} onOk={() => r.ok(spec())} onPaste={() => r.paste(spec())} onReset={reset}>
        <div className="flex gap-3">
          <div className="flex-1"><VarSelector id={id} value={d} onChange={(k, v) => set({ [k]: v })} sourceRows={12} targets={[{ key: 'vars', label: 'Variables:', multi: true, rows: 11, accept: numOnly }]} /></div>
          <div className="flex flex-col gap-2 w-[100px]">
            <SideBtn id={id} label="Descriptives..." onClick={() => sub.open('desc')} />
            <SideBtn id={id} label="Extraction..." onClick={() => sub.open('ext')} />
            <SideBtn id={id} label="Rotation..." onClick={() => sub.open('rot')} />
            <SideBtn id={id} label="Options..." onClick={() => sub.open('opt')} />
          </div>
        </div>
      </Dlg>
      {sub.sub === 'desc' && <Dlg id={`${id}.desc`} title="Factor Analysis: Descriptives" sub width={380} onOk={sub.cont} onCancel={sub.cancel} helpKey={id}><Fieldset title="Correlation Matrix"><Check label="Coefficients (and Determinant)" checked={d.corr} onChange={(v) => set({ corr: v })} /><Check label="KMO and Bartlett's test of sphericity" checked={d.kmo} onChange={(v) => set({ kmo: v })} tut={`chk:${id}:kmo`} /><Check label="Anti-image" checked={d.antiImage} onChange={(v) => set({ antiImage: v })} /></Fieldset></Dlg>}
      {sub.sub === 'ext' && (
        <Dlg id={`${id}.ext`} title="Factor Analysis: Extraction" sub width={440} onOk={sub.cont} onCancel={sub.cancel} helpKey={id}>
          <div className="flex items-center gap-2 mb-2">Method: <select className="inp" value={d.method} onChange={(e) => set({ method: e.target.value })} data-tut={`inp:${id}:method`}><option value="pca">Principal components</option><option value="paf">Principal axis factoring</option></select></div>
          <Fieldset title="Extract"><Radio name="ex" label={<>Based on Eigenvalue — Eigenvalues greater than: <input className="inp w-12" value={d.minEigen} onChange={(e) => set({ minEigen: e.target.value })} /></>} checked={d.extract === 'eigen'} onChange={() => set({ extract: 'eigen' })} /><Radio name="ex" label={<>Fixed number of factors: <input className="inp w-12" value={d.nFactors} onChange={(e) => set({ nFactors: e.target.value })} data-tut={`inp:${id}:nFactors`} /></>} checked={d.extract === 'fixed'} onChange={() => set({ extract: 'fixed' })} /></Fieldset>
          <Fieldset title="Display"><Check label="Unrotated factor solution" checked onChange={() => undefined} /><Check label="Scree plot" checked={d.scree} onChange={(v) => set({ scree: v })} tut={`chk:${id}:scree`} /></Fieldset>
        </Dlg>
      )}
      {sub.sub === 'rot' && <Dlg id={`${id}.rot`} title="Factor Analysis: Rotation" sub width={360} onOk={sub.cont} onCancel={sub.cancel} helpKey={id}><Fieldset title="Method"><Radio name="rot" label="None" checked={d.rotation === 'none'} onChange={() => set({ rotation: 'none' })} /><Radio name="rot" label="Varimax" checked={d.rotation === 'varimax'} onChange={() => set({ rotation: 'varimax' })} tut={`rad:${id}:varimax`} /></Fieldset><p className="text-[11.5px]">Display: Rotated solution. Maximum Iterations for Convergence: 25.</p></Dlg>}
      {sub.sub === 'opt' && <Dlg id={`${id}.opt`} title="Factor Analysis: Options" sub width={380} onOk={sub.cont} onCancel={sub.cancel} helpKey={id}><Fieldset title="Missing Values"><Radio name="mv" label="Exclude cases listwise" checked onChange={() => undefined} /></Fieldset><Fieldset title="Coefficient Display Format"><Check label="Sorted by size" checked={d.sortSize} onChange={(v) => set({ sortSize: v })} /><div className="flex items-center gap-2"><Check label="Suppress small coefficients — Absolute value below:" checked={d.suppress} onChange={(v) => set({ suppress: v })} /><input className="inp w-12" value={d.suppressVal} onChange={(e) => set({ suppressVal: e.target.value })} /></div></Fieldset></Dlg>}
    </>
  );
}

// ======================= K-Means =======================
export function KMeansDialog() {
  const id = 'kmeans';
  const [d, set, reset] = useDraft(id, () => ({ vars: [] as string[], k: '2', maxIter: '10', initial: true, anova: false, membership: false, saveCluster: false }));
  const r = useRunner(id);
  const sub = useSub(d, set);
  const spec = (): AnalysisSpec | null => {
    const k = Math.round(num(d.k));
    if (!d.vars.length) return err('Masukkan variabel.');
    if (!(k >= 2)) return err('Number of Clusters minimal 2.');
    return { proc: 'kmeans', vars: d.vars, k, maxIter: Math.max(1, Math.round(num(d.maxIter)) || 10), initial: d.initial, anova: d.anova, membership: d.membership, saveCluster: d.saveCluster };
  };
  return (
    <>
      <Dlg id={id} title="K-Means Cluster Analysis" width={600} onOk={() => r.ok(spec())} onPaste={() => r.paste(spec())} onReset={reset}>
        <div className="flex gap-3">
          <div className="flex-1"><VarSelector id={id} value={d} onChange={(k, v) => set({ [k]: v })} sourceRows={10} targets={[{ key: 'vars', label: 'Variables:', multi: true, rows: 8, accept: numOnly }]} />
            <div className="mt-2 ml-[38px] flex items-center gap-2">Number of Clusters: <input className="inp w-14" value={d.k} onChange={(e) => set({ k: e.target.value })} data-tut={`inp:${id}:k`} /> <span className="ml-4">Method: Iterate and classify</span></div></div>
          <div className="flex flex-col gap-2 w-[100px]">
            <SideBtn id={id} label="Iterate..." onClick={() => sub.open('it')} />
            <SideBtn id={id} label="Save..." onClick={() => sub.open('save')} />
            <SideBtn id={id} label="Options..." onClick={() => sub.open('opt')} />
          </div>
        </div>
      </Dlg>
      {sub.sub === 'it' && <Dlg id={`${id}.it`} title="K-Means Cluster Analysis: Iterate" sub width={340} onOk={sub.cont} onCancel={sub.cancel} helpKey={id}><div className="flex items-center gap-2">Maximum Iterations: <input className="inp w-14" value={d.maxIter} onChange={(e) => set({ maxIter: e.target.value })} /></div><p className="text-[11.5px] mt-1">Convergence Criterion: 0.</p></Dlg>}
      {sub.sub === 'save' && <Dlg id={`${id}.save`} title="K-Means Cluster: Save New Variables" sub width={340} onOk={sub.cont} onCancel={sub.cancel} helpKey={id}><Check label="Cluster membership (QCL_1)" checked={d.saveCluster} onChange={(v) => set({ saveCluster: v })} /></Dlg>}
      {sub.sub === 'opt' && <Dlg id={`${id}.opt`} title="K-Means Cluster Analysis: Options" sub width={360} onOk={sub.cont} onCancel={sub.cancel} helpKey={id}><Fieldset title="Statistics"><Check label="Initial cluster centers" checked={d.initial} onChange={(v) => set({ initial: v })} /><Check label="ANOVA table" checked={d.anova} onChange={(v) => set({ anova: v })} /><Check label="Cluster information for each case" checked={d.membership} onChange={(v) => set({ membership: v })} /></Fieldset></Dlg>}
    </>
  );
}

// ======================= Curve Estimation =======================
export function CurveFitDialog() {
  const id = 'curvefit';
  const [d, set, reset] = useDraft(id, () => ({ dep: '', indep: '', models: ['linear'] as string[], plot: true, anova: false }));
  const r = useRunner(id);
  const spec = (): AnalysisSpec | null => (!d.dep || !d.indep ? err('Isi Dependent(s) dan Independent Variable.') : !d.models.length ? err('Pilih minimal satu model.') : { proc: 'curvefit', dep: d.dep, indep: d.indep, models: d.models as CurveModel[], plot: d.plot, anova: d.anova });
  const tog = (m: string, v: boolean) => set({ models: v ? [...d.models, m] : d.models.filter((x) => x !== m) });
  return (
    <Dlg id={id} title="Curve Estimation" width={620} onOk={() => r.ok(spec())} onPaste={() => r.paste(spec())} onReset={reset}>
      <VarSelector id={id} value={d} onChange={(k, v) => set({ [k]: v })} sourceRows={7} targets={[{ key: 'dep', label: 'Dependent(s):', multi: false, accept: numOnly }, { key: 'indep', label: 'Independent — Variable:', multi: false, accept: numOnly }]} />
      <Fieldset title="Models"><div className="grid grid-cols-4 gap-1">{(Object.keys(CURVE_LABEL) as CurveModel[]).map((m) => <Check key={m} label={CURVE_LABEL[m]} checked={d.models.includes(m)} onChange={(v) => tog(m, v)} tut={`chk:${id}:${m}`} />)}</div></Fieldset>
      <div className="flex gap-6"><Check label="Include constant in equation" checked onChange={() => undefined} /><Check label="Plot models" checked={d.plot} onChange={(v) => set({ plot: v })} /><Check label="Display ANOVA table" checked={d.anova} onChange={(v) => set({ anova: v })} /></div>
    </Dlg>
  );
}

// ======================= Binomial & Runs =======================
export function NpBinomDialog() {
  const id = 'npBinom';
  const [d, set, reset] = useDraft(id, () => ({ vars: [] as string[], testProp: '0.50', fromData: true, cut: '' }));
  const r = useRunner(id);
  const spec = (): AnalysisSpec | null => {
    if (!d.vars.length) return err('Masukkan Test Variable List.');
    const tp = num(d.testProp);
    if (!(tp > 0 && tp < 1)) return err('Test Proportion harus antara 0 dan 1.');
    const cut = d.fromData ? null : num(d.cut);
    if (cut !== null && !Number.isFinite(cut)) return err('Isi Cut point.');
    return { proc: 'npBinom', vars: d.vars, testProp: tp, cut };
  };
  return (
    <Dlg id={id} title="Binomial Test" width={560} onOk={() => r.ok(spec())} onPaste={() => r.paste(spec())} onReset={reset}>
      <VarSelector id={id} value={d} onChange={(k, v) => set({ [k]: v })} sourceRows={8} targets={[{ key: 'vars', label: 'Test Variable List:', multi: true, rows: 6, accept: numOnly }]} />
      <div className="flex gap-3 mt-1">
        <Fieldset title="Define Dichotomy"><Radio name="dich" label="Get from data" checked={d.fromData} onChange={() => set({ fromData: true })} /><Radio name="dich" label={<>Cut point: <input className="inp w-14" value={d.cut} onChange={(e) => set({ cut: e.target.value, fromData: false })} /></>} checked={!d.fromData} onChange={() => set({ fromData: false })} /></Fieldset>
        <div className="flex items-center gap-2">Test Proportion: <input className="inp w-16" value={d.testProp} onChange={(e) => set({ testProp: e.target.value })} data-tut={`inp:${id}:testProp`} /></div>
      </div>
    </Dlg>
  );
}

export function NpRunsDialog() {
  const id = 'npRuns';
  const [d, set, reset] = useDraft(id, () => ({ vars: [] as string[], cut: 'median', custom: '' }));
  const r = useRunner(id);
  const spec = (): AnalysisSpec | null => {
    if (!d.vars.length) return err('Masukkan Test Variable List.');
    const cut = d.cut === 'custom' ? num(d.custom) : d.cut;
    if (typeof cut === 'number' && !Number.isFinite(cut)) return err('Isi nilai Custom.');
    return { proc: 'npRuns', vars: d.vars, cut: cut as 'median' };
  };
  return (
    <Dlg id={id} title="Runs Test" width={560} onOk={() => r.ok(spec())} onPaste={() => r.paste(spec())} onReset={reset}>
      <VarSelector id={id} value={d} onChange={(k, v) => set({ [k]: v })} sourceRows={8} targets={[{ key: 'vars', label: 'Test Variable List:', multi: true, rows: 6, accept: numOnly }]} />
      <Fieldset title="Cut Point"><div className="flex gap-4 items-center">{['median', 'mode', 'mean'].map((c) => <Radio key={c} name="cut" label={c[0].toUpperCase() + c.slice(1)} checked={d.cut === c} onChange={() => set({ cut: c })} />)}<Radio name="cut" label={<>Custom: <input className="inp w-14" value={d.custom} onChange={(e) => set({ custom: e.target.value, cut: 'custom' })} /></>} checked={d.cut === 'custom'} onChange={() => set({ cut: 'custom' })} /></div></Fieldset>
    </Dlg>
  );
}

// ======================= Reports =======================
export function CaseSummariesDialog() {
  const id = 'caseSummaries';
  const [d, set, reset] = useDraft(id, () => ({ vars: [] as string[], group: '', showCases: true, limit: '100', n: true, mean: false, sd: false, median: false, min: false, max: false, sum: false }));
  const r = useRunner(id);
  const sub = useSub(d, set);
  const spec = (): AnalysisSpec | null => (!d.vars.length ? err('Masukkan Variables.') : { proc: 'caseSummaries', vars: d.vars, group: d.group, showCases: d.showCases, limit: Math.max(1, Math.round(num(d.limit)) || 100), stats: (['n', 'mean', 'sd', 'median', 'min', 'max', 'sum'] as const).filter((k) => d[k]) });
  return (
    <>
      <Dlg id={id} title="Summarize Cases" width={580} onOk={() => r.ok(spec())} onPaste={() => r.paste(spec())} onReset={reset}>
        <div className="flex gap-3">
          <div className="flex-1"><VarSelector id={id} value={d} onChange={(k, v) => set({ [k]: v })} sourceRows={9} targets={[{ key: 'vars', label: 'Variables:', multi: true, rows: 5 }, { key: 'group', label: 'Grouping Variable(s):', multi: false }]} /></div>
          <div className="flex flex-col gap-2 w-[100px]"><SideBtn id={id} label="Statistics..." onClick={() => sub.open('st')} /></div>
        </div>
        <div className="flex gap-6 items-center"><Check label="Display cases" checked={d.showCases} onChange={(v) => set({ showCases: v })} /><span>Limit cases to first <input className="inp w-14" value={d.limit} onChange={(e) => set({ limit: e.target.value })} /></span></div>
      </Dlg>
      {sub.sub === 'st' && <Dlg id={`${id}.st`} title="Summary Report: Statistics" sub width={340} onOk={sub.cont} onCancel={sub.cancel} helpKey={id}><Fieldset title="Cell Statistics">{(['n', 'mean', 'sd', 'median', 'min', 'max', 'sum'] as const).map((k) => <Check key={k} label={{ n: 'Number of Cases', mean: 'Mean', sd: 'Standard Deviation', median: 'Median', min: 'Minimum', max: 'Maximum', sum: 'Sum' }[k]} checked={d[k]} onChange={(v) => set({ [k]: v })} />)}</Fieldset></Dlg>}
    </>
  );
}

export function CodebookDialog() {
  const id = 'codebook';
  const [d, set, reset] = useDraft(id, () => ({ vars: [] as string[] }));
  const r = useRunner(id);
  const all = useStore((s) => s.dataset.variables);
  const spec = (): AnalysisSpec | null => (!d.vars.length ? err('Masukkan variabel.') : { proc: 'codebook', vars: d.vars });
  return (
    <Dlg id={id} title="Codebook" width={540} onOk={() => r.ok(spec())} onPaste={() => r.paste(spec())} onReset={reset}>
      <VarSelector id={id} value={d} onChange={(k, v) => set({ [k]: v })} sourceRows={10} targets={[{ key: 'vars', label: 'Codebook Variables:', multi: true, rows: 9 }]} />
      <button type="button" className="btn mt-2" onClick={() => set({ vars: all.map((v) => v.id) })}>Pilih semua variabel</button>
    </Dlg>
  );
}

// Untuk menghindari peringatan "unused" bila tidak dipakai.
export const _keep = { isNum, useState };

// ======================= Graphs → Chart Builder (disederhanakan) =======================
const GALLERY = [
  { type: 'bar', label: 'Simple Bar', icon: '▮▮▯', x: true, y: 'opt', g: false },
  { type: 'clusteredBar', label: 'Clustered Bar', icon: '▮▯▮▯', x: true, y: 'opt', g: true },
  { type: 'line', label: 'Line', icon: '╱╲╱', x: true, y: 'opt', g: 'opt' },
  { type: 'pie', label: 'Pie', icon: '◔', x: true, y: false, g: false },
  { type: 'histogram', label: 'Histogram', icon: '▁▃▇▃▁', x: true, y: false, g: false },
  { type: 'boxplot', label: 'Boxplot', icon: '┬▭┴', x: 'opt', y: true, g: false },
  { type: 'errorbar', label: 'Error Bar', icon: '⟛', x: true, y: true, g: 'opt' },
  { type: 'scatter', label: 'Scatter/Dot', icon: '∵', x: true, y: true, g: 'opt' },
] as const;

export function ChartBuilderDialog() {
  const id = 'chartBuilder';
  const [d, set, reset] = useDraft(id, () => ({ type: 'bar', x: '', y: '', group: '', summary: 'count', normal: true, fitLine: true }));
  const r = useRunner(id);
  const g = GALLERY.find((x) => x.type === d.type)!;
  const yNeeded = g.y === true || (g.y === 'opt' && d.summary === 'mean');
  const spec = (): AnalysisSpec | null => {
    if (g.x === true && !d.x) return err('Seret/masukkan variabel ke X-Axis.');
    if (yNeeded && !d.y) return err('Masukkan variabel ke Y-Axis.');
    if (g.g === true && !d.group) return err('Masukkan variabel ke Cluster on X / Color.');
    const x = d.type === 'histogram' ? d.x : d.x || undefined;
    return { proc: 'graph', type: d.type as 'bar', x, y: yNeeded || d.type === 'scatter' ? d.y : undefined, group: g.g ? d.group || undefined : undefined, summary: d.summary as 'count', normal: d.normal, fitLine: d.fitLine };
  };
  const targets = [
    ...(g.x ? [{ key: 'x', label: d.type === 'pie' ? 'Slice by:' : d.type === 'histogram' ? 'X-Axis (variabel numerik):' : 'X-Axis:', multi: false, accept: d.type === 'histogram' || d.type === 'scatter' ? numOnly : undefined }] : []),
    ...(g.y && (g.y === true || d.summary === 'mean') ? [{ key: 'y', label: g.y === 'opt' ? 'Y-Axis (Mean of):' : 'Y-Axis:', multi: false, accept: numOnly }] : []),
    ...(g.g ? [{ key: 'group', label: g.g === true ? 'Cluster on X: set color:' : 'Set color / lines by (opsional):', multi: false }] : []),
  ];
  return (
    <Dlg id={id} title="Chart Builder" width={700} onOk={() => r.ok(spec())} onPaste={() => r.paste(spec())} onReset={reset}>
      <div className="text-[12px] mb-1">Gallery — pilih jenis grafik:</div>
      <div className="grid grid-cols-4 gap-1 mb-2">
        {GALLERY.map((x) => (
          <button key={x.type} type="button" className={`border rounded-sm p-1 text-center text-[11.5px] ${d.type === x.type ? 'bg-[#dbe8f6] border-[#1f5f9e]' : 'bg-white hover:bg-[#f2f6fa]'}`} onClick={() => set({ type: x.type })} data-tut={`gal:${id}:${x.type}`}>
            <div className="text-[18px] leading-6 text-[#1f5f9e] font-mono">{x.icon}</div>{x.label}
          </button>
        ))}
      </div>
      {g.y === 'opt' && <Fieldset title="Element Properties — Statistic"><div className="flex gap-4"><Radio name="cbst" label="Count" checked={d.summary === 'count'} onChange={() => set({ summary: 'count' })} /><Radio name="cbst" label="Mean" checked={d.summary === 'mean'} onChange={() => set({ summary: 'mean' })} /></div></Fieldset>}
      <VarSelector key={d.type + d.summary} id={id} value={d} onChange={(k, v) => set({ [k]: v })} sourceRows={7} targets={targets} />
      <div className="flex gap-4 mt-1">
        {d.type === 'histogram' && <Check label="Display normal curve" checked={d.normal} onChange={(v) => set({ normal: v })} />}
        {d.type === 'scatter' && <Check label="Total fit line (linear)" checked={d.fitLine} onChange={(v) => set({ fitLine: v })} />}
      </div>
    </Dlg>
  );
}

// ======================= Help → Command Syntax Reference =======================
export function SyntaxRefDialog() {
  const rows: [string, string][] = [
    ['FREQUENCIES', 'FREQUENCIES VARIABLES=jk /STATISTICS=MEAN MEDIAN MODE STDDEV /BARCHART FREQ.'],
    ['DESCRIPTIVES', 'DESCRIPTIVES VARIABLES=usia imt /SAVE /STATISTICS=MEAN STDDEV MIN MAX.'],
    ['EXAMINE', 'EXAMINE VARIABLES=imt BY jk /PLOT BOXPLOT HISTOGRAM NPPLOT.'],
    ['CROSSTABS', 'CROSSTABS /TABLES=terpapar BY sakit BY strata /STATISTICS=CHISQ PHI RISK CMH(1) /CELLS=COUNT ROW.'],
    ['T-TEST', 'T-TEST GROUPS=jk(1 2) /VARIABLES=imt.  |  T-TEST PAIRS=pre WITH post (PAIRED).  |  T-TEST /TESTVAL=12 /VARIABLES=hb.'],
    ['ONEWAY', 'ONEWAY skor BY kelompok /STATISTICS DESCRIPTIVES HOMOGENEITY WELCH /POSTHOC=TUKEY GH ALPHA(0.05).'],
    ['UNIANOVA', 'UNIANOVA turun_bb BY diet jk /POSTHOC=diet(TUKEY) /PLOT=PROFILE(diet*jk) /PRINT=ETASQ HOMOGENEITY.'],
    ['GLM (repeated)', 'GLM hb_m0 hb_m4 hb_m8 BY kelompok /WSFACTOR=waktu 3 Polynomial /EMMEANS=TABLES(waktu) COMPARE ADJ(BONFERRONI) /PRINT=DESCRIPTIVE ETASQ.'],
    ['CORRELATIONS', 'CORRELATIONS /VARIABLES=usia imt sistolik /PRINT=TWOTAIL NOSIG.  |  NONPAR CORR /VARIABLES=a b /PRINT=SPEARMAN.'],
    ['REGRESSION', 'REGRESSION /STATISTICS COEFF OUTS R ANOVA CHANGE COLLIN /DEPENDENT sistolik /METHOD=STEPWISE imt usia aktivitas.'],
    ['LOGISTIC REGRESSION', 'LOGISTIC REGRESSION VARIABLES status /METHOD=FSTEP(LR) terapi usia /CONTRAST (terapi)=Indicator(1) /PRINT=GOODFIT CI(95).'],
    ['NPAR TESTS', '/M-W= /K-W= /WILCOXON= /FRIEDMAN= /KENDALL= /COCHRAN= /CHISQUARE= /BINOMIAL(.5)= /RUNS(MEDIAN)= /K-S(NORMAL)='],
    ['KM / COXREG', 'KM waktu BY terapi /STATUS=status(1) /PRINT TABLE MEAN /PLOT SURVIVAL /TEST LOGRANK.  |  COXREG waktu /STATUS=status(1) /METHOD=ENTER terapi usia /PRINT=CI(95).'],
    ['ROC', 'ROC skor BY penyakit (1) /PLOT=CURVE(REFERENCE) /PRINT=SE COORDINATES.'],
    ['FACTOR', 'FACTOR /VARIABLES P1 TO P8 /PRINT INITIAL KMO EXTRACTION ROTATION /PLOT EIGEN /CRITERIA MINEIGEN(1) /EXTRACTION PC /ROTATION VARIMAX.'],
    ['QUICK CLUSTER', 'QUICK CLUSTER P1 P5 /CRITERIA=CLUSTER(3) MXITER(10) /SAVE CLUSTER /PRINT INITIAL ANOVA.'],
    ['RELIABILITY', "RELIABILITY /VARIABLES=P1 P2 P3 P4 /SCALE('Pengetahuan') ALL /MODEL=ALPHA /STATISTICS=DESCRIPTIVE SCALE /SUMMARY=TOTAL."],
    ['Transformasi', "COMPUTE  IF  RECODE … INTO  COUNT  RANK  AUTORECODE  RMV  AGGREGATE  SORT CASES  SELECT IF  FILTER BY  WEIGHT BY  SPLIT FILE  VARIABLE LABELS  VALUE LABELS  MISSING VALUES  VARIABLE LEVEL  FORMATS  RENAME VARIABLES  DELETE VARIABLES  EXECUTE"],
    ['Grafik', 'GRAPH /HISTOGRAM(NORMAL)=imt.  /BAR(SIMPLE)=MEAN(imt) BY jk.  /BAR(GROUPED)=COUNT BY a BY b.  /LINE(MULTIPLE)=MEAN(y) BY x BY g.  /ERRORBAR(CI 95)=y BY x.  /SCATTERPLOT(BIVAR)=x WITH y.'],
  ];
  return (
    <Dlg id="syntaxRef" title="Command Syntax Reference (yang didukung simulator)" width={760} okLabel="Close" onOk={() => useStore.getState().closeDialog()}>
      <p className="text-[12px] mb-2">Setiap perintah diakhiri titik (.). Subperintah diawali garis miring (/). Nama variabel tidak peka huruf besar/kecil; gunakan <code>ALL</code> atau <code>a TO d</code> untuk rentang variabel. Komentar diawali <code>*</code>.</p>
      <div className="max-h-[420px] overflow-auto border">
        <table className="w-full text-[11.5px]"><tbody>{rows.map(([k, v]) => <tr key={k} className="border-b align-top"><td className="px-2 py-1 font-semibold whitespace-nowrap">{k}</td><td className="px-2 py-1 font-mono text-[#1d3b6b]">{v}</td></tr>)}</tbody></table>
      </div>
    </Dlg>
  );
}
