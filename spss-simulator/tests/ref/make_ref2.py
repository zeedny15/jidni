"""Fixture referensi untuk fitur lanjutan (GLM, RM, survival, ROC, faktor, ordinal, CMH, nonparametrik).
Jalankan: python3 tests/ref/make_ref2.py  -> tests/fixtures/ref2.json"""
import json
import numpy as np
import pandas as pd
import scipy.stats as st
import statsmodels.api as sm
import statsmodels.formula.api as smf
from statsmodels.stats.anova import AnovaRM
from statsmodels.duration.survfunc import SurvfuncRight, survdiff
from statsmodels.duration.hazard_regression import PHReg
from statsmodels.stats.contingency_tables import StratifiedTable, cochrans_q
from statsmodels.multivariate.manova import MANOVA
from sklearn.metrics import roc_auc_score, cohen_kappa_score
from factor_analyzer.factor_analyzer import calculate_kmo, calculate_bartlett_sphericity
from factor_analyzer.rotator import Rotator

rng = np.random.default_rng(7)
out = {}

# ---- GLM two-way + covariate (Type III, sum coding)
n = 48
a = np.repeat([1, 2, 3], 16)
b = np.tile(np.repeat([1, 2], 8), 3)
x = np.round(rng.normal(50, 10, n), 1)
y = np.round(10 + a * 1.5 + (b == 2) * 2 + 0.1 * x + rng.normal(0, 2, n), 2)
# buat tidak seimbang
keep = np.ones(n, bool); keep[[0, 1, 20, 33]] = False
df = pd.DataFrame(dict(y=y[keep], a=a[keep], b=b[keep], x=x[keep]))
m = smf.ols('y ~ C(a, Sum) * C(b, Sum) + x', df).fit()
an = sm.stats.anova_lm(m, typ=3)
out['glm'] = dict(y=df.y.tolist(), a=df.a.tolist(), b=df.b.tolist(), x=df.x.tolist(),
                  ss={k: float(v) for k, v in an['sum_sq'].items()}, F={k: float(v) for k, v in an['F'].items() if not np.isnan(v)},
                  r2=float(m.rsquared))

# ---- Repeated measures within-only
nS, k = 12, 4
Y = np.round(rng.normal(20, 3, (nS, 1)) + np.array([0, 1, 1.5, 3]) + rng.normal(0, 1.5, (nS, k)), 2)
long = pd.DataFrame([(s, t, Y[s, t]) for s in range(nS) for t in range(k)], columns=['s', 't', 'y'])
rm = AnovaRM(long, 'y', 's', within=['t']).fit().anova_table
# GG epsilon via kovarians kontras ortonormal
def helm(k):
    M = np.zeros((k, k - 1))
    for j in range(k - 1):
        M[: j + 1, j] = 1; M[j + 1, j] = -(j + 1)
        M[:, j] /= np.linalg.norm(M[:, j])
    return M
Z = Y @ helm(k)
S = np.cov(Z, rowvar=False)
p = k - 1
gg = np.trace(S) ** 2 / (p * np.trace(S @ S))
W = np.linalg.det(S) / (np.trace(S) / p) ** p
out['rm'] = dict(Y=Y.tolist(), F=float(rm['F Value'].iloc[0]), p=float(rm['Pr > F'].iloc[0]), gg=float(gg), mauchlyW=float(W))
# mixed: MANOVA pada Z ~ grup
g = np.repeat([1, 2, 3], 4)
dfz = pd.DataFrame(Z, columns=[f'z{i}' for i in range(p)]); dfz['g'] = g
mv = MANOVA.from_formula(' + '.join(dfz.columns[:-1]) + ' ~ C(g, Sum)', dfz).mv_test()
def grab(term):
    r = mv.results[term]['stat']
    return {nm: [float(r.loc[nm, 'Value']), float(r.loc[nm, 'F Value']), float(r.loc[nm, 'Pr > F'])] for nm in r.index}
out['rm_mixed'] = dict(g=g.tolist(), intercept=grab('Intercept'), group=grab('C(g, Sum)'))

# ---- Survival
t = np.round(rng.exponential(10, 40), 1) + 0.1
ev = (rng.random(40) < 0.7).astype(int)
grp = np.repeat([0, 1], 20)
t[grp == 1] *= 1.8
t = np.round(t, 1)
sf = SurvfuncRight(t[grp == 0], ev[grp == 0])
out['km'] = dict(time=t.tolist(), status=ev.tolist(), group=grp.tolist(),
                 surv=sf.surv_prob.tolist(), se=sf.surv_prob_se.tolist(), times=sf.surv_times.tolist())
for w in ['logrank', 'gb', 'tw']:
    chi, pv = survdiff(t, ev, grp) if w == 'logrank' else survdiff(t, ev, grp, weight_type=w)
    out['km'][w] = [float(chi), float(pv)]
X = np.column_stack([grp, np.round(rng.normal(60, 8, 40), 0)])
ph = PHReg(t, X, status=ev, ties='breslow').fit()
out['cox'] = dict(X=X.tolist(), params=ph.params.tolist(), bse=ph.bse.tolist(), llf=float(ph.llf))

# ---- ROC
sc = np.round(np.concatenate([rng.normal(5, 2, 30), rng.normal(7, 2, 25)]), 0)
lab = np.array([0] * 30 + [1] * 25)
out['roc'] = dict(score=sc.tolist(), label=lab.tolist(), auc=float(roc_auc_score(lab, sc)))

# ---- Factor
F1 = rng.normal(0, 1, (80, 1)); F2 = rng.normal(0, 1, (80, 1))
Xf = np.hstack([F1 + rng.normal(0, .6, (80, 3)), F2 + rng.normal(0, .6, (80, 3))])
Xf = np.round(Xf, 2)
R = np.corrcoef(Xf, rowvar=False)
w_, v_ = np.linalg.eigh(R); o = np.argsort(w_)[::-1]; w_, v_ = w_[o], v_[:, o]
L = v_[:, :2] * np.sqrt(w_[:2])
rot = Rotator(method='varimax', normalize=True).fit_transform(L)
kmo_all = calculate_kmo(pd.DataFrame(Xf))[1]
bchi, bp = calculate_bartlett_sphericity(pd.DataFrame(Xf))
out['factor'] = dict(X=Xf.T.tolist(), eigen=w_.tolist(), loadings=L.tolist(), rotated=rot.tolist(), kmo=float(kmo_all), bartlett=float(bchi))

# ---- Ordinal & kappa & CMH
tab = np.array([[12, 5, 3], [6, 10, 7], [2, 6, 14]])
rows, cols = [], []
for i in range(3):
    for j in range(3):
        rows += [i] * tab[i, j]; cols += [j] * tab[i, j]
P = Q = 0
for i in range(3):
    for j in range(3):
        for h in range(3):
            for kk in range(3):
                if (h - i) * (kk - j) > 0: P += tab[i, j] * tab[h, kk]
                if (h - i) * (kk - j) < 0: Q += tab[i, j] * tab[h, kk]
out['ordinal'] = dict(table=tab.tolist(), gamma=(P - Q) / (P + Q), taub=float(st.kendalltau(rows, cols).statistic),
                      tauc=float(st.kendalltau(rows, cols, variant='c').statistic), somersd=float(st.somersd(rows, cols).statistic),
                      kappa=float(cohen_kappa_score(rows, cols)))
strata = [np.array([[10, 5], [6, 12]]), np.array([[8, 7], [4, 11]]), np.array([[15, 6], [9, 10]])]
stt = StratifiedTable(strata)
out['cmh'] = dict(tables=[s.tolist() for s in strata], or_=float(stt.oddsratio_pooled), ci=list(map(float, stt.oddsratio_pooled_confint())),
                  mh=float(stt.test_null_odds(correction=True).statistic), bd=float(stt.test_equal_odds().statistic))

# ---- Nonparametric
out['binom'] = dict(k=7, n=20, p=float(st.binomtest(7, 20, 0.5).pvalue), p3=float(st.binomtest(7, 20, 0.3, alternative='greater').pvalue))
cq = np.array([[1, 1, 0], [1, 0, 0], [1, 1, 1], [0, 0, 0], [1, 0, 0], [1, 1, 0], [1, 1, 0], [0, 1, 0], [1, 0, 0], [1, 1, 1]])
res = cochrans_q(cq)
out['cochran'] = dict(data=cq.T.tolist(), Q=float(res.statistic), p=float(res.pvalue))

# ---- Curve estimation (quadratic & compound R²)
xc = np.arange(1, 16, dtype=float); yc = np.round(2 * 1.15 ** xc + rng.normal(0, .5, 15), 2)
qd = np.polyfit(xc, yc, 2); r2q = 1 - np.sum((yc - np.polyval(qd, xc)) ** 2) / np.sum((yc - yc.mean()) ** 2)
lc = np.polyfit(xc, np.log(yc), 1); r2c = np.corrcoef(xc, np.log(yc))[0, 1] ** 2
out['curve'] = dict(x=xc.tolist(), y=yc.tolist(), r2q=float(r2q), quad=qd.tolist(), r2c=float(r2c), b1c=float(np.exp(lc[0])), b0c=float(np.exp(lc[1])))

json.dump(out, open('tests/fixtures/ref2.json', 'w'), default=float)
print('ok')
