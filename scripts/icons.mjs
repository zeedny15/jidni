// Draws the JARVIS orb as app icons. Run once after changing the look: node scripts/icons.mjs
import { mkdir, writeFile } from "node:fs/promises";
import sharp from "sharp";

const orb = (scale, square) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
<defs>
<radialGradient id="bg" cx=".5" cy=".36" r=".8"><stop offset="0" stop-color="#2c3138"/><stop offset="1" stop-color="#14171b"/></radialGradient>
<radialGradient id="glass" cx=".36" cy=".28" r=".86"><stop offset="0" stop-color="#ffffff"/><stop offset=".3" stop-color="#eef4f7"/><stop offset=".62" stop-color="#b9d3df"/><stop offset=".84" stop-color="#d8bd83"/><stop offset="1" stop-color="#8b6a2c"/></radialGradient>
<radialGradient id="core" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff8e6"/><stop offset=".45" stop-color="#f1d79b" stop-opacity=".75"/><stop offset="1" stop-color="#d9b466" stop-opacity="0"/></radialGradient>
<linearGradient id="shine" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
</defs>
${square ? '<rect width="512" height="512" fill="url(#bg)"/>' : '<rect width="512" height="512" rx="116" fill="url(#bg)"/>'}
<g transform="translate(256 256) scale(${scale})">
<circle r="206" fill="none" stroke="#d6b773" stroke-opacity=".42" stroke-width="5"/>
<path d="M-206 0A206 206 0 0 1 -103 -178.4" fill="none" stroke="#e9cf94" stroke-width="11" stroke-linecap="round"/>
<path d="M206 0A206 206 0 0 1 103 178.4" fill="none" stroke="#a9cbdb" stroke-width="11" stroke-linecap="round"/>
<circle r="146" fill="url(#glass)"/>
<circle r="86" cx="10" cy="16" fill="url(#core)"/>
<ellipse cx="-34" cy="-76" rx="74" ry="40" fill="url(#shine)" transform="rotate(-24 -34 -76)"/>
</g></svg>`;

await mkdir("public", { recursive: true });
const png = (svg, size, file) => sharp(Buffer.from(svg), { density: 300 }).resize(size, size).png({ compressionLevel: 9 }).toFile(file);
await Promise.all([
  writeFile("src/app/icon.svg", orb(1.04, false)),
  png(orb(0.98, true), 180, "src/app/apple-icon.png"),
  png(orb(1.04, false), 192, "public/icon-192.png"),
  png(orb(1.04, false), 512, "public/icon-512.png"),
  png(orb(0.8, true), 512, "public/icon-maskable.png"),
]);
