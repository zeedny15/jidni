import katex from "katex";
import "katex/contrib/mhchem";
import { translator } from "@/lib/i18n";
import type { Block, Inline } from "./blocks";
import { CALLOUT_LABEL, type ExportDocument, type Picture } from "./collect";

const esc = (text: string) => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const math = (tex: string, displayMode: boolean) => katex.renderToString(tex, { output: "mathml", displayMode, throwOnError: false, trust: false });

/** One self-contained page: pictures and styles are inside the file. */
export function toHtml(doc: ExportDocument): string {
  const tr = translator(doc.lang);
  const toc = doc.sections.length > 1 ? `<nav><h2>${tr("Isi", "Contents")}</h2><ol>${doc.sections.map((s, i) => `<li><a href="#s${i + 1}">${esc(s.title)}</a></li>`).join("")}</ol></nav>` : "";
  return `<!doctype html>
<html lang="${doc.lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(doc.title)}</title>
<style>
:root{color-scheme:light dark;--bg:#faf8f4;--ink:#23262b;--soft:#686b70;--line:#dcd7cc;--gold:#8a6a2f;--panel:#fff}
@media (prefers-color-scheme:dark){:root{--bg:#17191c;--ink:#ebe8e1;--soft:#a3a5a8;--line:#373a3f;--gold:#d9c08a;--panel:#1f2226}}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--ink);font:1.0625rem/1.7 "Iowan Old Style","Palatino Linotype",Palatino,Georgia,serif}
main{max-width:44rem;margin:0 auto;padding:clamp(2rem,6vw,4.5rem) 1.25rem}
h1,h2,h3,h4,nav,figcaption,th,.label,header p,footer{font-family:system-ui,-apple-system,"Segoe UI",sans-serif}
h1{font-size:clamp(1.9rem,5vw,2.7rem);line-height:1.15;font-weight:600;letter-spacing:-.02em;margin:0 0 .6rem;text-wrap:balance}
h2{font-size:1.5rem;line-height:1.25;font-weight:600;margin:3.2rem 0 1rem;text-wrap:balance}
h3{font-size:1.15rem;font-weight:600;margin:2rem 0 .6rem}h4{font-size:1rem;font-weight:600;margin:1.6rem 0 .4rem}
header{padding-bottom:1.6rem;border-bottom:1px solid var(--line)}header p{color:var(--soft);margin:0}
nav{margin-top:1.6rem;font-size:.95rem}nav h2{font-size:.95rem;margin:0 0 .4rem;color:var(--soft)}nav ol{margin:0;padding-left:1.4rem}nav a{color:inherit;text-decoration-color:var(--line)}
a{color:var(--gold)}.src{color:var(--gold);font-size:.86em;white-space:nowrap}
figure{margin:2rem 0}figure img{display:block;max-width:100%;height:auto;margin:0 auto;border-radius:.5rem;background:#fff}
figcaption{margin-top:.7rem;font-size:.86rem;line-height:1.5;color:var(--soft);text-align:center}figcaption .label{display:block;color:var(--gold)}
.scroll{overflow-x:auto;margin:1.5rem 0}table{border-collapse:collapse;width:100%;font-size:.95rem;line-height:1.5}
th,td{border-bottom:1px solid var(--line);padding:.55rem .7rem;text-align:left;vertical-align:top}th{font-weight:600;font-size:.88rem}
aside{margin:1.6rem 0;padding:.9rem 1.1rem;background:var(--panel);border:1px solid var(--line);border-radius:.7rem}aside .label{font-size:.86rem;font-weight:600;color:var(--gold)}aside p{margin:.4rem 0}
blockquote{margin:1.6rem 0;padding:0 0 0 1.1rem;color:var(--soft);font-style:italic}
pre{overflow-x:auto;padding:1rem;background:var(--panel);border:1px solid var(--line);border-radius:.6rem;font-size:.85rem}
footer{margin-top:4rem;padding-top:1rem;border-top:1px solid var(--line);color:var(--soft);font-size:.86rem}
@media print{body{background:#fff;color:#000;font-size:11pt}main{max-width:none;padding:0}h2,h3{break-after:avoid}figure,aside,tr{break-inside:avoid}}
</style>
</head>
<body>
<main>
<header><h1>${esc(doc.title)}</h1><p>${esc(doc.subtitle)}</p>${toc}</header>
${doc.sections.map((s, i) => `<section id="s${i + 1}"><h2>${esc(s.title)}</h2>\n${s.blocks.map((b) => render(b, doc)).join("\n")}</section>`).join("\n")}
<footer>${esc(doc.footer)}</footer>
</main>
</body>
</html>`;
}

const inline = (items: Inline[]): string =>
  items
    .map((i) => {
      if (i.source) return `<span class="src">${esc(i.text)}</span>`;
      let out = i.tex ? math(i.tex, false) : esc(i.text).replace(/\n/g, "<br>");
      if (i.code) out = `<code>${out}</code>`;
      if (i.bold) out = `<strong>${out}</strong>`;
      if (i.italic && !i.tex) out = `<em>${out}</em>`;
      if (i.strike) out = `<s>${out}</s>`;
      return i.href ? `<a href="${esc(i.href)}" rel="noreferrer">${out}</a>` : out;
    })
    .join("");

const picture = (p: Picture) =>
  `<figure><img src="data:image/${p.type === "jpg" ? "jpeg" : "png"};base64,${p.data.toString("base64")}" width="${Math.round(p.width)}" height="${Math.round(p.height)}" alt="${esc(p.caption || p.label)}"><figcaption>${esc(p.caption)}<span class="label">${esc(p.label)}</span></figcaption></figure>`;

function render(block: Block, doc: ExportDocument): string {
  const nested = (blocks: Block[]) => blocks.map((b) => render(b, doc)).join("");
  switch (block.type) {
    case "heading":
      return `<h${block.level}>${inline(block.inlines)}</h${block.level}>`;
    case "paragraph":
      return `<p>${inline(block.inlines)}</p>`;
    case "list": {
      const items = block.items.map((item) => `<li>${item.length === 1 && item[0]!.type === "paragraph" ? inline(item[0]!.inlines) : nested(item)}</li>`).join("");
      return block.ordered ? `<ol start="${block.start}">${items}</ol>` : `<ul>${items}</ul>`;
    }
    case "quote":
      if (!block.callout) return `<blockquote>${nested(block.blocks)}</blockquote>`;
      return `<aside><span class="label">${esc(translator(doc.lang)(...CALLOUT_LABEL[block.callout]!))}</span>${nested(block.blocks)}</aside>`;
    case "table":
      return `<div class="scroll"><table><thead><tr>${block.header.map((c) => `<th>${inline(c)}</th>`).join("")}</tr></thead><tbody>${block.rows.map((r) => `<tr>${r.map((c) => `<td>${inline(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
    case "figure": {
      const p = doc.pictures.get(block.id);
      return p ? picture(p) : "";
    }
    case "diagram": {
      const p = doc.diagrams.get(block.code);
      return p ? picture(p) : `<pre>${esc(block.code)}</pre>`;
    }
    case "code":
      return `<pre>${esc(block.text)}</pre>`;
    case "math":
      return `<div class="scroll">${math(block.tex, true)}</div>`;
    case "rule":
      return "<hr>";
  }
}
