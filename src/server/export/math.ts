/** Formulas for exports: a drawn version for displayed ones, readable text for those inside a sentence. */

const SYMBOLS: Record<string, string> = {
  alpha: "α", beta: "β", gamma: "γ", delta: "δ", epsilon: "ε", varepsilon: "ε", zeta: "ζ", eta: "η", theta: "θ", iota: "ι", kappa: "κ", lambda: "λ",
  mu: "μ", nu: "ν", xi: "ξ", pi: "π", rho: "ρ", sigma: "σ", tau: "τ", phi: "φ", varphi: "φ", chi: "χ", psi: "ψ", omega: "ω",
  Gamma: "Γ", Delta: "Δ", Theta: "Θ", Lambda: "Λ", Pi: "Π", Sigma: "Σ", Phi: "Φ", Psi: "Ψ", Omega: "Ω",
  times: "×", cdot: "·", div: "÷", pm: "±", mp: "∓", le: "≤", leq: "≤", ge: "≥", geq: "≥", ne: "≠", neq: "≠", approx: "≈", equiv: "≡", sim: "~", propto: "∝",
  to: "→", rightarrow: "→", leftarrow: "←", leftrightarrow: "↔", rightleftharpoons: "⇌", Rightarrow: "⇒", uparrow: "↑", downarrow: "↓",
  infty: "∞", partial: "∂", nabla: "∇", sum: "∑", prod: "∏", int: "∫", degree: "°", circ: "°", ldots: "…", cdots: "…", dots: "…", in: "∈", forall: "∀", exists: "∃",
  ln: "ln", log: "log", sin: "sin", cos: "cos", tan: "tan", exp: "exp", max: "max", min: "min", lim: "lim", quad: " ", qquad: " ",
};
const SUPER: Record<string, string> = Object.fromEntries([..."0123456789+-=()n"].map((c, i) => [c, [..."⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁼⁽⁾ⁿ"][i]!]));
const SUB: Record<string, string> = Object.fromEntries([..."0123456789+-=()"].map((c, i) => [c, [..."₀₁₂₃₄₅₆₇₈₉₊₋₌₍₎"][i]!]));

const script = (text: string, map: Record<string, string>, mark: string) =>
  [...text].every((c) => map[c]) ? [...text].map((c) => map[c]).join("") : text.length > 1 ? `${mark}(${text})` : `${mark}${text}`;

/** Chemistry written as \ce{CO2 + H2O <=> H2CO3}, turned into ordinary subscripts and superscripts. */
const chemistry = (text: string) =>
  text.replace(/\\ce\s*\{((?:[^{}]|\{[^{}]*\})*)\}/g, (_all, body: string) =>
    body
      .replace(/<=>>?|<<=>/g, "\\rightleftharpoons ")
      .replace(/<->/g, "\\leftrightarrow ")
      .replace(/->/g, "\\to ")
      .replace(/\^\{?(\d*[+-])\}?/g, "^{$1}")
      .replace(/([A-Za-z)\]])(\d+)/g, "$1_{$2}")
      .replace(/([A-Za-z)\]}])([+-])(?=\s|$)/g, "$1^{$2}"),
  );

export function mathToText(tex: string): string {
  let text = chemistry(tex).replace(/\\(?:(?:left|right|[bB]igg?[lr]?|displaystyle)(?![A-Za-z])|[,;!:])/g, "").replace(/\\ /g, " ");
  text = text.replace(/\\(?:text|mathrm|mathbf|mathit|operatorname|textbf|textit)\s*\{([^{}]*)\}/g, "$1");
  for (let i = 0; i < 6; i++) {
    const next = text
      .replace(/\\d?t?frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, (_a, n: string, d: string) => `${wrap(n)}/${wrap(d)}`)
      .replace(/\\sqrt\s*\{([^{}]*)\}/g, "√($1)")
      .replace(/\\dot\s*\{\s*(\w)\s*\}/g, "$1\u0307")
      .replace(/\\(?:bar|overline|vec|hat|dot)\s*\{([^{}]*)\}/g, "$1")
      .replace(/\^\s*\{([^{}]*)\}/g, (_a, s: string) => script(symbols(s), SUPER, "^"))
      .replace(/_\s*\{([^{}]*)\}/g, (_a, s: string) => script(symbols(s), SUB, "_"));
    if (next === text) break;
    text = next;
  }
  text = text.replace(/\^([\w+-])/g, (_a, s: string) => script(s, SUPER, "^")).replace(/_([\w+-])/g, (_a, s: string) => script(s, SUB, "_"));
  return symbols(text).replace(/\\%/g, "%").replace(/[{}\\]/g, "").replace(/\s+/g, " ").trim();
}
const symbols = (text: string) => text.replace(/\\([A-Za-z]+)/g, (_all, name: string) => SYMBOLS[name] ?? name);
const wrap = (text: string) => (/[\s+\-×·]/.test(text.trim()) ? `(${text.trim()})` : text.trim());

interface Drawing {
  svg: string;
  /** In points, for a 12 pt text. */
  width: number;
  height: number;
}
let engine: Promise<(tex: string) => Drawing> | undefined;

/** Draws a displayed formula as SVG with outlined glyphs, so no font is needed. */
export async function drawMath(tex: string): Promise<Drawing | null> {
  engine ??= (async () => {
    const [{ mathjax }, { TeX }, { SVG }, { liteAdaptor }, { RegisterHTMLHandler }, { AllPackages }] = await Promise.all([
      import("mathjax-full/js/mathjax.js"),
      import("mathjax-full/js/input/tex.js"),
      import("mathjax-full/js/output/svg.js"),
      import("mathjax-full/js/adaptors/liteAdaptor.js"),
      import("mathjax-full/js/handlers/html.js"),
      import("mathjax-full/js/input/tex/AllPackages.js"),
    ]);
    const adaptor = liteAdaptor();
    RegisterHTMLHandler(adaptor);
    const packages = AllPackages.filter((p: string) => !["html", "require", "bussproofs"].includes(p));
    const document = mathjax.document("", { InputJax: new TeX({ packages }), OutputJax: new SVG({ fontCache: "none" }) });
    return (source: string) => {
      const html = adaptor.outerHTML(document.convert(source, { display: true }));
      if (html.includes("data-mjx-error")) throw new Error("Invalid formula");
      const svg = /<svg[\s\S]*<\/svg>/.exec(html)![0];
      const ex = (name: string) => Number(new RegExp(`${name}="([\\d.]+)ex"`).exec(svg)?.[1] ?? 0);
      const width = ex("width") * 6;
      const height = ex("height") * 6;
      return {
        width,
        height,
        svg: svg
          .replace(/width="[\d.]+ex"/, `width="${width.toFixed(2)}"`)
          .replace(/height="[\d.]+ex"/, `height="${height.toFixed(2)}"`)
          .replace(/ style="[^"]*"/, "")
          .replaceAll("currentColor", "#23262b"),
      };
    };
  })();
  try {
    return (await engine)(tex);
  } catch {
    return null;
  }
}
