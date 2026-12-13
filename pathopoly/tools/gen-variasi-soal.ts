import { CLINICAL_CASES, DISEASES, GROUPS, caseVariants } from '../src/engine/data';
const out: string[] = [];
out.push('# Variasi soal kartu kasus klinis');
out.push('');
out.push('Dokumen ini dibuat otomatis dari `src/engine/data.ts` dan `src/engine/caseVariants.ts` untuk ditinjau tim.');
out.push('');
out.push('- Kartu tetap **22, satu per penyakit** (sesuai proposal). Setiap kartu punya **5 variasi soal** bertopik penyakit yang sama.');
out.push('- **Variasi 1** = teks Tabel 2.2 proposal, tidak diubah.');
out.push('- **Variasi 2–5** = soal tambahan, **bukan dari proposal** — mohon diperiksa kebenaran isinya oleh tim/dosen pembimbing.');
out.push('- Dalam permainan, variasi keluar secara acak tanpa pengulangan sampai kelimanya terpakai, lalu diacak ulang.');
out.push('- Untuk mengubah soal: edit `src/engine/caseVariants.ts` (variasi 2–5), lalu jalankan `npm run docs:variasi` untuk membuat ulang dokumen ini.');
out.push('');
for (const c of CLINICAL_CASES) {
  const d = DISEASES.find((x) => x.id === c.diseaseId)!;
  out.push(`## ${c.no}. ${c.diseaseName} — Kelompok ${d.group} (${GROUPS[d.group].name})`);
  out.push('');
  for (const t of caseVariants(c.no)) {
    out.push(`**Variasi ${t.variant + 1}${t.variant === 0 ? ' (Tabel 2.2 proposal)' : ''}**`);
    out.push('');
    out.push(`- Kasus: ${t.vignette}`);
    out.push(`- Pertanyaan: ${t.question}`);
    out.push(`- Kunci jawaban: ${t.answer}`);
    out.push('');
  }
}
process.stdout.write(out.join('\n'));
