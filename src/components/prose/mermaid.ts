"use client";

import type { MermaidConfig } from "mermaid";

type Mermaid = typeof import("mermaid").default;
let library: Promise<Mermaid> | null = null;
let serial = 0;
let turn: Promise<unknown> = Promise.resolve();

const FONT = '"Mona Sans Variable", ui-sans-serif, system-ui, sans-serif';

function settings(dark: boolean, print: boolean): MermaidConfig {
  const c = dark
    ? { bg: "#24282d", node: "#30343a", line: "#a3a09a", text: "#ece9e2", border: "#b89a5e", second: "#273138", third: "#2b2d31" }
    : { bg: "#fbf9f5", node: "#f7f0e0", line: "#7d7a74", text: "#23262b", border: "#b8955a", second: "#e6eff3", third: "#f3f1ec" };
  return {
    startOnLoad: false,
    securityLevel: "strict",
    theme: "base",
    fontFamily: print ? "ui-sans-serif, system-ui, sans-serif" : FONT,
    themeVariables: {
      darkMode: dark,
      background: c.bg,
      primaryColor: c.node,
      primaryTextColor: c.text,
      primaryBorderColor: c.border,
      secondaryColor: c.second,
      secondaryTextColor: c.text,
      tertiaryColor: c.third,
      tertiaryTextColor: c.text,
      lineColor: c.line,
      textColor: c.text,
      edgeLabelBackground: c.bg,
      fontSize: "15px",
    },
  };
}

/** Diagrams are drawn one at a time, because the library keeps one global configuration. */
function draw(code: string, dark: boolean, print: boolean): Promise<string> {
  const job = turn.then(async () => {
    library ??= import("mermaid").then((m) => m.default);
    const mermaid = await library;
    await document.fonts.ready;
    mermaid.initialize(settings(dark, print));
    const { svg } = await mermaid.render(`jarvis-diagram-${++serial}`, code);
    return svg;
  });
  turn = job.catch(() => {});
  return job;
}

export const drawDiagram = (code: string, dark: boolean) => draw(code, dark, false);

/** The same diagram as a picture on a white page, for exported files. */
export async function diagramPicture(code: string): Promise<string | null> {
  try {
    const svg = await draw(code, false, true);
    const parsed = new DOMParser().parseFromString(svg, "image/svg+xml").documentElement;
    const [, , w = 800, h = 500] = (parsed.getAttribute("viewBox") ?? "0 0 800 500").split(/[\s,]+/).map(Number);
    parsed.setAttribute("width", String(w));
    parsed.setAttribute("height", String(h));
    const image = new Image();
    image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(parsed))}`;
    await image.decode();
    const scale = Math.min(2, 4000 / Math.max(w, h));
    const canvas = Object.assign(document.createElement("canvas"), { width: Math.ceil(w * scale), height: Math.ceil(h * scale) });
    const context = canvas.getContext("2d")!;
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/png");
  } catch {
    return null;
  }
}

export const diagramsIn = (markdown: string) => [...markdown.matchAll(/^```mermaid[ \t]*\n([\s\S]*?)^```/gm)].map((m) => m[1]!.trim());
