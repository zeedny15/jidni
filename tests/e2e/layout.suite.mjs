import assert from "node:assert/strict";
import { Jarvis, sleep, suite } from "./lib.mjs";

const j = await Jarvis.start();
const { document, find } = await j.ready();
await j.api("projects", { json: { name: "Blok Respirasi", goal: "Siap ujian" } });
const PAGES = ["/", "/intelligence", "/library", "/library?q=surfaktan", `/documents/${document.id}`, "/studio", ...["narrative", "flashcards", "quiz", "mindmap"].map((k) => `/studio/${find(k).id}`), "/studio/review", "/assistant", "/graph", "/projects", "/settings"];
const DEVICES = { "iPhone SE": [375, 667, true], "iPhone 16 Pro Max": [440, 956, true], "Android kecil": [360, 740, true], "iPad": [820, 1180, true], laptop: [1280, 720, false], desktop: [1920, 1080, false] };

/** Things a person would notice: sideways scrolling, controls off the screen or too small to tap, unnamed buttons. */
const inspect = (mobile) => {
  const wide = document.documentElement.clientWidth;
  const found = [];
  if (document.documentElement.scrollWidth > wide + 1) found.push(`scrolls sideways: ${document.documentElement.scrollWidth} > ${wide}`);
  for (const e of document.querySelectorAll("main button, main a[href], nav button, nav a[href], header button, main input, main select, main textarea")) {
    if (!e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
    const r = e.getBoundingClientRect();
    if (!r.width || e.closest("svg,.sr-only,[aria-hidden=true],[data-canvas]")) continue;
    const name = (e.getAttribute("aria-label") ?? e.textContent ?? "").trim().slice(0, 40);
    const field = e.matches("input,select,textarea");
    if (!field && !name && !e.title && !e.querySelector("img[alt]")) found.push(`no name: ${e.outerHTML.slice(0, 120)}`);
    if (!e.closest(".overflow-x-auto,.no-scrollbar,[data-scroll-x],pre,table") && r.right > wide + 1) found.push(`off the screen: ${name}`);
    const more = getComputedStyle(e, "::after");
    const extra = more.content !== "none" && more.position === "absolute" ? -2 * Math.min(0, parseFloat(more.top) || 0) : 0;
    if (mobile && !field && e.tagName === "BUTTON" && Math.min(r.width, r.height) + extra < 34) found.push(`small: ${name} ${Math.round(r.width)}×${Math.round(r.height)}`);
  }
  return found;
};

const checks = {};
for (const [name, [width, height, mobile]] of Object.entries(DEVICES)) {
  checks[`${name} ${width}×${height}`] = async () => {
    const dark = width % 40 === 0;
    const page = await j.page({ width, height, mobile, dark });
    const found = [];
    for (const route of PAGES) {
      await page.goto(j.base + route, { waitUntil: "load" });
      await page.locator("main").waitFor();
      await sleep(700);
      for (const f of await page.evaluate(inspect, mobile)) found.push(`${route} ${f}`);
    }
    if (mobile && width < 700) {
      await page.goto(j.base + "/library");
      const talk = page.locator("nav").getByRole("button", { name: /JARVIS|suara/i }).first();
      assert.ok(await talk.isVisible(), "voice is not reachable from the tab bar");
    }
    assert.equal([...new Set(found.concat(page.problems))].join("\n"), "");
    await page.context().close();
  };
}
checks["bahasa Inggris hanya bila dipilih"] = async () => {
  const id = await j.page();
  await id.open("/");
  assert.equal(await id.evaluate(() => document.documentElement.lang), "id");
  assert.ok(await id.getByText("Ada yang bisa saya bantu hari ini?").count());
  const en = await j.page({ lang: "en" });
  await en.open("/");
  assert.ok(await en.getByText("How can I help today?").count());
};
checks["bola JARVIS tetap di tengah pada layar rapat"] = async () => {
  const page = await j.page({ width: 390, height: 844, mobile: true, scale: 3, args: ["--use-gl=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist"] });
  await page.goto(j.base, { waitUntil: "load" });
  const orb = page.getByRole("button", { name: "Bicara dengan JARVIS" }).locator("canvas");
  await orb.waitFor();
  const first = await orb.boundingBox();
  await sleep(1200);
  const box = await orb.boundingBox();
  assert.equal(Math.round(box.width), Math.round(first.width), "it keeps growing");
  assert.ok(box.width <= 390 && Math.abs(box.x + box.width / 2 - 195) < 2, JSON.stringify(box));
};
await suite("tampilan", j, checks, 3);
