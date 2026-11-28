"""Generate reference values with SciPy/statsmodels for engine cross-validation.
Run: python3 tests/ref/make_scipy_ref.py  (writes tests/fixtures/scipy_ref.json)"""
import json, numpy as np
from scipy import stats
import statsmodels.api as sm
from statsmodels.stats.multicomp import pairwise_tukeyhsd

rng = np.random.default_rng(42)
out = {"dist": [], "sw": [], "ttest": [], "anova": [], "mw": [], "kw": [], "corr": [], "reg": [], "logit": [], "chi": []}
for df in [1, 3, 7, 18, 60]:
    for x in [-3.2, -1.1, 0.4, 2.5]:
        out["dist"].append({"kind": "t", "x": x, "df": df, "cdf": stats.t.cdf(x, df)})
    out["dist"].append({"kind": "qt", "p": 0.975, "df": df, "q": stats.t.ppf(0.975, df)})
    out["dist"].append({"kind": "chi2", "x": 3.7, "df": df, "sf": stats.chi2.sf(3.7, df)})
    out["dist"].append({"kind": "f", "x": 2.2, "d1": 3, "d2": df + 2, "sf": stats.f.sf(2.2, 3, df + 2)})
for k, df in [(3, 15), (4, 20), (5, 40), (3, 100)]:
    for q in [1.5, 3.0, 4.2]:
        out["dist"].append({"kind": "tukey", "q": q, "k": k, "df": df, "cdf": stats.studentized_range.cdf(q, k, df)})
for n in [7, 12, 25, 60, 150]:
    x = np.round(rng.gamma(3, 2, n), 2)
    w, p = stats.shapiro(x)
    out["sw"].append({"x": x.tolist(), "W": w, "p": p})
for i in range(4):
    a = np.round(rng.normal(10, 2, 12 + i), 2); b = np.round(rng.normal(11, 3, 15), 2)
    t1 = stats.ttest_ind(a, b); t2 = stats.ttest_ind(a, b, equal_var=False)
    lev = stats.levene(a, b, center="mean")
    out["ttest"].append({"a": a.tolist(), "b": b.tolist(), "t": t1.statistic, "p": t1.pvalue, "tw": t2.statistic, "pw": t2.pvalue, "levF": lev.statistic, "levP": lev.pvalue})
for i in range(3):
    gs = [np.round(rng.normal(m, 2, 8 + j), 1) for j, m in enumerate([10, 11, 12.5, 10.5][: 3 + (i % 2)])]
    f = stats.f_oneway(*gs)
    y = np.concatenate(gs); g = np.concatenate([[j] * len(x) for j, x in enumerate(gs)])
    tk = pairwise_tukeyhsd(y, g)
    out["anova"].append({"groups": [x.tolist() for x in gs], "F": f.statistic, "p": f.pvalue, "tukeyP": [float(v) for v in tk.pvalues]})
    kw = stats.kruskal(*gs)
    out["kw"].append({"groups": [x.tolist() for x in gs], "H": kw.statistic, "p": kw.pvalue})
for i in range(3):
    a = np.round(rng.exponential(3, 14), 1); b = np.round(rng.exponential(5, 17), 1)
    r = stats.mannwhitneyu(a, b, alternative="two-sided", method="asymptotic", use_continuity=False)
    out["mw"].append({"a": a.tolist(), "b": b.tolist(), "U": min(r.statistic, len(a) * len(b) - r.statistic), "p": r.pvalue})
for i in range(3):
    x = np.round(rng.normal(0, 1, 30), 2); y = np.round(x * 0.5 + rng.normal(0, 1, 30), 2)
    xo = np.round(x * 2).astype(int); yo = np.round(y * 2).astype(int)
    out["corr"].append({"x": x.tolist(), "y": y.tolist(), "pearson": stats.pearsonr(x, y)[0], "pearsonP": stats.pearsonr(x, y)[1], "spearman": stats.spearmanr(x, y)[0], "spearmanP": stats.spearmanr(x, y)[1],
                        "xo": xo.tolist(), "yo": yo.tolist(), "kendall": stats.kendalltau(xo, yo)[0], "kendallP": stats.kendalltau(xo, yo)[1]})
for i in range(2):
    n = 40; X = rng.normal(0, 1, (n, 3)); y = 2 + X @ np.array([1.0, -0.5, 0.3]) + rng.normal(0, 1, n)
    m = sm.OLS(y, sm.add_constant(X)).fit()
    out["reg"].append({"X": X.round(3).T.tolist(), "y": y.round(3).tolist()})
    m = sm.OLS(np.array(out["reg"][-1]["y"]), sm.add_constant(np.array(out["reg"][-1]["X"]).T)).fit()
    out["reg"][-1].update({"params": m.params.tolist(), "bse": m.bse.tolist(), "pvalues": m.pvalues.tolist(), "r2": m.rsquared, "F": m.fvalue})
for i in range(2):
    n = 80; X = rng.normal(0, 1, (n, 2)); eta = -0.3 + X @ np.array([1.2, -0.7]); y = (rng.random(n) < 1 / (1 + np.exp(-eta))).astype(int)
    m = sm.Logit(y, sm.add_constant(X.round(3))).fit(disp=0)
    out["logit"].append({"X": X.round(3).T.tolist(), "y": y.tolist(), "params": m.params.tolist(), "bse": m.bse.tolist(), "llf": m.llf, "llnull": m.llnull})
for t in [[[12, 5, 9], [7, 14, 6]], [[3, 9], [11, 4]]]:
    c = stats.chi2_contingency(t, correction=False)
    out["chi"].append({"t": t, "chi2": c[0], "p": c[1]})
    if len(t[0]) == 2:
        out["chi"][-1]["fisher"] = stats.fisher_exact(t)[1]
json.dump(out, open("tests/fixtures/scipy_ref.json", "w"), default=float)
print("ok")
