import { useState } from 'react';
import { useStore } from '../store';
import { SOALS } from '../content/bank';
import { TUTORIALS } from '../content/tutorials';
import { Blank } from '../analysis/answers';
import { BlankCell, Card, Page, Requirements, SimNotice, StatusPicker, StepList, TutorialButtons, partReady, useBlanks, useParts } from './shared';

function Head({ n }: { n: 1 | 2 | 3 | 4 }) {
  const s = SOALS[n - 1];
  return (
    <div className="flex flex-wrap items-center gap-2 text-[13px]">
      <span className="chip bg-[#e0e7ff] text-[#3730a3]">Dataset: {s.dataset}</span>
      <span className="chip bg-[#f1f5f9] text-[#334155]">Nomor {s.blanks}</span>
      <span className="chip bg-[#f1f5f9] text-[#334155]">{s.menu}</span>
      <StatusPicker id={s.id} />
    </div>
  );
}

function TutorialsBox({ ids }: { ids: string[] }) {
  const parts = useParts();
  return (
    <Card title="🖱 Tutorial klik-demi-klik">
      <p>Pilih <b>Guided</b> (tombol yang harus diklik menyala oranye) atau <b>Practice</b> (Anda mencoba sendiri, petunjuk bisa dibuka). Setiap langkah menjawab: <i>apa yang diklik, mengapa, dan bagaimana membaca hasilnya</i>.</p>
      <div className="flex flex-col gap-3 mt-3">
        {ids.map((id) => {
          const t = TUTORIALS.find((x) => x.id === id)!;
          const p = parts.find((x) => x.tutorial === id);
          return (
            <div key={id} className="border border-[#e2e8f0] rounded p-3">
              <div className="flex flex-wrap items-center gap-2 justify-between">
                <div><b>{t.title}</b> <span className="text-[12px] text-[#64748b]">— nomor {t.blanks}</span></div>
                <TutorialButtons id={id} />
              </div>
              <div className="text-[12.5px] text-[#475569] mt-1">Ringkas: {t.summary}</div>
              {p && <div className="mt-1"><Requirements p={p} /></div>}
              <div className="mt-1"><StepList id={id} /></div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}

function AnswerTable({ nos, children, title = '📋 Tabel jawaban (dihitung dari dataset aktif)' }: { nos: number[]; children: (b: Blank[], ready: (no: number) => boolean, reveal: boolean) => React.ReactNode; title?: string }) {
  const { blanks, errors } = useBlanks();
  const parts = useParts();
  const [reveal, setReveal] = useState(false);
  const ready = (no: number) => { const p = parts.find((x) => x.blanks.includes(no)); return !!p && partReady(p); };
  const allReady = nos.every(ready);
  return (
    <Card title={title}>
      {!allReady && !reveal && (
        <div className="text-[12.5px] bg-[#fff7ed] border border-[#fed7aa] rounded p-2 mb-2">
          Angka muncul otomatis setelah Anda <b>menjalankan analisisnya</b> di simulator (agar Anda belajar prosesnya, bukan menyalin jawaban).
          <button className="ml-2 text-[#9a3412] underline" onClick={() => { if (confirm('Tampilkan semua jawaban tanpa menjalankan analisis? Disarankan mencoba dulu.')) setReveal(true); }}>Tampilkan saja</button>
        </div>
      )}
      {errors.length > 0 && <div className="text-[#b00020] text-[12px]">{errors.join(' · ')}</div>}
      {children(blanks, ready, reveal)}
    </Card>
  );
}

// ============================================================ SOAL 1
export function Soal1() {
  return (
    <Page title="Soal 1 — Statistik Deskriptif" sub={<Head n={1} />}>
      <SimNotice />
      <Card title="Pertanyaan dari PPT (slide 4)">
        <p>"Deskriptif, apa yang seharusnya diisi dalam tabel deskriptif di bawah ini?" — database <b>stroke_valid.sav</b>.</p>
        <table className="t mt-2"><thead><tr><th>Descriptive</th><th>Isi</th></tr></thead>
          <tbody>
            <tr><th colSpan={2}>Hospital size, n (%)</th></tr><tr><td className="pl-6">Small</td><td>(1)</td></tr><tr><td className="pl-6">Medium</td><td>(2)</td></tr><tr><td className="pl-6">Large</td><td>(3)</td></tr>
            <tr><th colSpan={2}>Gender, n (%)</th></tr><tr><td className="pl-6">Male</td><td>(4)</td></tr><tr><td className="pl-6">Female</td><td>(5)</td></tr>
            <tr><th colSpan={2}>Diabetes</th></tr><tr><td className="pl-6">Yes</td><td>(6)</td></tr><tr><td className="pl-6">No</td><td>(7)</td></tr>
            <tr><th colSpan={2}>Obesity</th></tr><tr><td className="pl-6">Yes</td><td>(8)</td></tr><tr><td className="pl-6">No</td><td>(9)</td></tr>
            <tr><th>Age</th><td>(10)</td></tr>
          </tbody></table>
      </Card>
      <Card title="💡 Konsep: kenapa n (%) vs mean ± SD?">
        <p>Bayangkan Anda melaporkan pasien di bangsal. Untuk <b>jenis kelamin</b> Anda tidak bisa bilang "rata-rata gender = 1,47" — angka 1 dan 2 hanyalah <i>kode</i> (label), bukan besaran. Yang masuk akal adalah <b>berapa orang (n)</b> dan <b>berapa persen (%)</b>.</p>
        <p>Untuk <b>usia</b>, angkanya benar-benar besaran (tahun), sehingga bisa dirata-rata. Tetapi rata-rata hanya mewakili bila data <b>normal</b> (simetris). Bila miring (ada pasien sangat tua/sangat muda), median lebih jujur.</p>
        <table className="t mt-2">
          <thead><tr><th>Jenis variabel</th><th>Measure di SPSS</th><th>Contoh</th><th>Penyajian</th><th>Menu SPSS</th></tr></thead>
          <tbody>
            <tr><td>Kategorik nominal</td><td>Nominal 🔵</td><td>Gender, Diabetes, Obesity</td><td>n (%)</td><td>Frequencies</td></tr>
            <tr><td>Kategorik ordinal</td><td>Ordinal 📶</td><td>Hospital size (Small &lt; Medium &lt; Large)</td><td>n (%)</td><td>Frequencies</td></tr>
            <tr><td>Numerik, distribusi normal</td><td>Scale 📏</td><td>Age (bila normal)</td><td>Mean ± SD</td><td>Explore / Descriptives</td></tr>
            <tr><td>Numerik, tidak normal</td><td>Scale 📏</td><td>Cost (biasanya miring)</td><td>Median (min–max) atau Median (IQR)</td><td>Explore</td></tr>
          </tbody>
        </table>
        <p className="mt-2"><b>Mnemonik:</b> "<b>KaTe-N-Persen, NUM-Mean-SD</b>" — Kategorik → n(%); Numerik → mean ± SD (normal) / median (tidak normal).</p>
        <p><b>Percent vs Valid Percent:</b> bila ada data kosong (missing), pakai <b>Valid Percent</b> — penyebutnya hanya pasien yang datanya ada.</p>
      </Card>
      <TutorialsBox ids={['soal1-freq', 'soal1-age']} />
      <AnswerTable nos={[1, 2, 3, 4, 5, 6, 7, 8, 9, 10]}>
        {(b, ready, reveal) => (
          <table className="t">
            <thead><tr><th>Descriptive</th><th>Jawaban</th></tr></thead>
            <tbody>
              {([['Hospital size, n (%)', [1, 2, 3]], ['Gender, n (%)', [4, 5]], ['Diabetes, n (%)', [6, 7]], ['Obesity, n (%)', [8, 9]]] as [string, number[]][]).map(([h, ns]) => [
                <tr key={h}><th colSpan={2}>{h}</th></tr>,
                ...ns.map((no) => <tr key={no}><td className="pl-6">{b.find((x) => x.no === no)?.label.split('—')[1]?.replace(', n (%)', '') ?? ''}</td><td><BlankCell no={no} blanks={b} ready={ready(no)} reveal={reveal} /></td></tr>),
              ])}
              <tr><th>Age</th><td><BlankCell no={10} blanks={b} ready={ready(10)} reveal={reveal} /></td></tr>
            </tbody>
          </table>
        )}
      </AnswerTable>
    </Page>
  );
}

// ============================================================ SOAL 2
export function Soal2() {
  const s = useStore();
  return (
    <Page title="Soal 2 — Analisis Bivariat dan Odds Ratio" sub={<Head n={2} />}>
      <SimNotice />
      <Card title="Pertanyaan dari PPT (slide 6–9)">
        <p>"Seorang peneliti ingin mengetahui hubungan <b>gender, physical activity, smokers, diabetes</b> dengan <b>obesity</b>. Isilah tabel berikut!" — lalu nomor 39–40: OR & CI physical activity–obesity serta maknanya.</p>
        <table className="t mt-2">
          <thead><tr><th></th><th>Obesity Yes (n)</th><th>Obesity No (n)</th><th>Nilai p</th><th>Uji</th><th>OR</th></tr></thead>
          <tbody>
            {[['Gender', 'Male', 'Female', 11], ['Physical activity', 'Yes', 'No', 18], ['Smokers', 'Yes', 'No', 25], ['Diabetes', 'Yes', 'No', 32]].map(([f, a, b2, st]) => {
              const n = st as number;
              return [
                <tr key={f as string}><th colSpan={3}>{f}</th><td rowSpan={3}>({n + 4})</td><td rowSpan={3}>({n + 5})</td><td rowSpan={3}>({n + 6})</td></tr>,
                <tr key={a as string + n}><td className="pl-6">{a}</td><td>({n})</td><td>({n + 1})</td></tr>,
                <tr key={b2 as string + n}><td className="pl-6">{b2}</td><td>({n + 2})</td><td>({n + 3})</td></tr>,
              ];
            })}
          </tbody>
        </table>
      </Card>
      <Card title="💡 Konsep: Crosstabs, Chi-Square, Fisher, dan Odds Ratio">
        <p><b>Dua variabel kategorik</b> (mis. aktivitas fisik Yes/No dan obesitas Yes/No) disusun dalam <b>tabel silang 2×2</b>. Uji hubungannya: <b>Chi-Square</b>. Besar hubungannya: <b>Odds Ratio (OR)</b>.</p>
        <table className="t mt-2">
          <thead><tr><th>Situasi</th><th>Baris yang dibaca di tabel "Chi-Square Tests"</th></tr></thead>
          <tbody>
            <tr><td>Tabel 2×2, <b>tidak ada</b> sel expected count &lt; 5</td><td><b>Pearson Chi-Square</b> → Asymp. Sig. (2-sided). (Sebagian dosen meminta <i>Continuity Correction</i> untuk 2×2 — ikuti konvensi dosen.)</td></tr>
            <tr><td>Tabel 2×2, <b>ada</b> sel expected count &lt; 5</td><td><b>Fisher's Exact Test</b> → Exact Sig. (2-sided)</td></tr>
            <tr><td>Tabel lebih besar (mis. 2×3), expected &lt; 5 tidak lebih dari 20% sel</td><td>Pearson Chi-Square; jika &gt; 20% → gabungkan kategori</td></tr>
          </tbody>
        </table>
        <p className="mt-2">Syarat dicek dari <b>catatan kaki a.</b> di bawah tabel: "<i>0 cells (0.0%) have expected count less than 5. The minimum expected count is …</i>". <b>Expected</b> = jumlah yang <i>diharapkan</i> bila tidak ada hubungan = (total baris × total kolom) / N.</p>
        <h3>Membaca OR (tabel "Risk Estimate")</h3>
        <ul>
          <li>OR = (a×d)/(b×c) = odds outcome pada baris pertama ÷ odds outcome pada baris kedua.</li>
          <li><b>OR &gt; 1</b> → faktor risiko · <b>OR &lt; 1</b> → protektif · <b>OR = 1</b> → tidak ada hubungan.</li>
          <li><b>CI 95% memuat 1</b> → tidak bermakna. <b>CI tidak memuat 1</b> → bermakna (selalu sejalan dengan p &lt; 0,05).</li>
          <li><b>Kategori referensi:</b> SPSS mengurutkan berdasarkan KODE. Label baris "Odds Ratio for Physical activity (Yes / No)" berarti Yes dibanding No, untuk kolom pertama (Obesity = Yes bila kode 1 = Yes). Jika kode Anda 0 = No / 1 = Yes hanya di salah satu variabel, OR jadi terbalik (1/OR).</li>
          <li>Baris "For cohort Obesity = Yes" adalah <b>Relative Risk</b> (untuk studi kohort) — untuk soal ini yang diminta OR.</li>
        </ul>
        <p className="mt-1"><b>Contoh klinis:</b> OR 2 untuk merokok–obesitas berarti odds obesitas perokok 2× bukan perokok. Tetapi ini <b>asosiasi</b>, bukan bukti bahwa merokok <i>menyebabkan</i> obesitas — analisis bivariat belum mengontrol perancu (usia, diabetes, dll.).</p>
      </Card>
      <TutorialsBox ids={['soal2-gender', 'soal2-active', 'soal2-smoker', 'soal2-diabetes']} />
      <AnswerTable nos={Array.from({ length: 28 }, (_, i) => 11 + i)}>
        {(b, ready, reveal) => (
          <table className="t">
            <thead><tr><th></th><th>Obesity Yes (n)</th><th>Obesity No (n)</th><th>Nilai p</th><th>Uji</th><th>OR (IK 95%)</th></tr></thead>
            <tbody>
              {[11, 18, 25, 32].map((n) => {
                const bl = (no: number) => b.find((x) => x.no === no);
                const fac = bl(n)?.group ?? '…';
                const cell = (no: number) => <BlankCell no={no} blanks={b} ready={ready(no)} reveal={reveal} />;
                return [
                  <tr key={'h' + n}><th colSpan={3}>{fac}</th><td rowSpan={3}>{cell(n + 4)}</td><td rowSpan={3}>{cell(n + 5)}</td><td rowSpan={3}>{cell(n + 6)}</td></tr>,
                  <tr key={'a' + n}><td className="pl-6">{bl(n)?.cat}</td><td>{cell(n)}</td><td>{cell(n + 1)}</td></tr>,
                  <tr key={'b' + n}><td className="pl-6">{bl(n + 2)?.cat}</td><td>{cell(n + 2)}</td><td>{cell(n + 3)}</td></tr>,
                ];
              })}
            </tbody>
          </table>
        )}
      </AnswerTable>
      <Card title="✍ Esai nomor 39–40">
        <p>Jawaban esai (OR, CI, makna) dibuat oleh <b>Essay Answer Generator</b> dari hasil Crosstabs Anda.</p>
        <button className="btn primary mt-2" onClick={() => s.setView('essay')}>Buka Essay Answer Generator</button>
      </Card>
    </Page>
  );
}

// ============================================================ SOAL 3
export function Soal3() {
  const s = useStore();
  return (
    <Page title="Soal 3 — Perbandingan Dua Kelompok Independen" sub={<Head n={3} />}>
      <SimNotice />
      <Card title="Pertanyaan dari PPT (slide 11–14)">
        <p><b>Kasus A:</b> "Apakah ada perbedaan antara Diabetes (kategorik) dengan biaya perawatan (numerik)?" Tabel: Diabetes Yes (41), No (42) untuk Cost (total treatment). Esai 43–45.</p>
        <p><b>Kasus B:</b> "Apakah ada riwayat merokok (kategorik) dengan Age (numerik)?" Tabel: Smokers Yes (46), No (47). Esai 48–50.</p>
      </Card>
      <Card title="💡 Konsep: alur memilih uji beda 2 kelompok">
        <ol>
          <li><b>Identifikasi variabel:</b> 1 kategorik dengan 2 kelompok <i>independen</i> (pasien berbeda) + 1 numerik.</li>
          <li><b>Uji normalitas per kelompok</b> (Analyze → Descriptive Statistics → Explore, Factor = kelompok, Plots → Normality plots with tests). Aturan praktis: n &gt; 50 baca <b>Kolmogorov-Smirnov</b>; n ≤ 50 baca <b>Shapiro-Wilk</b>. Normal bila Sig. &gt; 0,05. ".200*" artinya p ≥ 0,200 (batas bawah) → normal.</li>
          <li><b>Kedua kelompok normal</b> → <b>Independent-Samples T-Test</b>. Cek <b>Levene's Test</b>: Sig. &gt; 0,05 → varians sama → baca baris <i>Equal variances assumed</i> (atas); Sig. ≤ 0,05 → baris <i>Equal variances not assumed</i> (bawah).</li>
          <li><b>Ada kelompok tidak normal</b> → (boleh coba transformasi, mis. Transform → Compute LN(cost)) → bila tetap tidak normal → <b>Mann-Whitney U</b>.</li>
          <li>Penyajian tabel: Mean ± SD (t-test) atau Median (min–max)/IQR (Mann-Whitney).</li>
        </ol>
        <table className="t mt-2">
          <thead><tr><th>Aspek</th><th>Independent T-Test</th><th>Paired T-Test</th><th>Mann-Whitney U</th></tr></thead>
          <tbody>
            <tr><td>Kelompok</td><td>2 kelompok berbeda</td><td>Subjek sama diukur 2× (sebelum–sesudah)</td><td>2 kelompok berbeda</td></tr>
            <tr><td>Syarat</td><td>Normal per kelompok</td><td>Selisih berdistribusi normal</td><td>Tidak perlu normal</td></tr>
            <tr><td>Yang dibandingkan</td><td>Mean</td><td>Mean selisih</td><td>Ranking / median</td></tr>
            <tr><td>Contoh di praktikum</td><td>Age: Smokers Yes vs No (bila normal)</td><td>glucose vs glucose_fu (diabetes_cost)</td><td>Cost: Diabetes Yes vs No (biaya biasanya miring)</td></tr>
          </tbody>
        </table>
        <p className="mt-2"><b>Analogi:</b> biaya RS seperti gaji — sebagian kecil pasien sangat mahal sehingga rata-rata "tertarik ke atas". Median (nilai tengah) lebih mewakili pasien "tipikal".</p>
        <p><b>Jangan langsung memilih uji</b> sebelum melihat tabel Tests of Normality — itulah yang dinilai di esai 44 dan 49.</p>
      </Card>
      <TutorialsBox ids={['soal3-cost', 'soal3-age']} />
      <AnswerTable nos={[41, 42, 43, 45, 46, 47, 48, 50]}>
        {(b, ready, reveal) => (
          <div className="flex flex-wrap gap-6">
            {[[41, 'Diabetes', 'Cost (total treatment)'], [46, 'Smokers', 'Age']].map(([n, g, v]) => {
              const no = n as number;
              const lab = (k: number) => b.find((x) => x.no === k)?.label ?? '';
              return (
                <table key={no} className="t">
                  <thead><tr><th>{g as string}</th><th>{v as string} — {lab(no).match(/\((mean ± SD|median \(min–max\))\)/)?.[1] ?? ''}</th></tr></thead>
                  <tbody>
                    <tr><td>Yes</td><td><BlankCell no={no} blanks={b} ready={ready(no)} reveal={reveal} /></td></tr>
                    <tr><td>No</td><td><BlankCell no={no + 1} blanks={b} ready={ready(no + 1)} reveal={reveal} /></td></tr>
                    <tr><td>Uji</td><td><BlankCell no={no + 2} blanks={b} ready={ready(no + 2)} reveal={reveal} /></td></tr>
                    <tr><td>Nilai p</td><td><BlankCell no={no + 4} blanks={b} ready={ready(no + 4)} reveal={reveal} /></td></tr>
                  </tbody>
                </table>
              );
            })}
          </div>
        )}
      </AnswerTable>
      <Card title="✍ Esai nomor 43–45 dan 48–50"><button className="btn primary" onClick={() => s.setView('essay')}>Buka Essay Answer Generator</button></Card>
    </Page>
  );
}

// ============================================================ SOAL 4
export function Soal4() {
  const s = useStore();
  return (
    <Page title="Soal 4 — Analisis Korelasi" sub={<Head n={4} />}>
      <SimNotice />
      <Card title="Pertanyaan dari PPT (slide 15–19)">
        <p>Gunakan file <b>diabetes_cost</b>. <b>Kasus A:</b> korelasi kadar gula (Glucose) dengan Cost — tabel Variabel | Nilai: Glucose (51), Cost (52); esai 53–55. <b>Kasus B:</b> korelasi usia dengan Cost — Usia (56), Cost (57); esai 58–60.</p>
      </Card>
      <Card title="💡 Konsep: Pearson atau Spearman?">
        <table className="t">
          <thead><tr><th></th><th>Pearson (r)</th><th>Spearman (rho)</th></tr></thead>
          <tbody>
            <tr><td>Jenis data</td><td>Numerik (Scale) keduanya</td><td>Numerik tidak normal, atau ordinal</td></tr>
            <tr><td>Syarat</td><td>Kedua variabel berdistribusi normal</td><td>Tidak perlu normal (berbasis ranking)</td></tr>
            <tr><td>Kepekaan outlier</td><td>Peka</td><td>Tahan</td></tr>
            <tr><td>Penyajian deskriptif</td><td>Mean ± SD</td><td>Median (min–max)</td></tr>
          </tbody>
        </table>
        <h3>Membaca hasil</h3>
        <ul>
          <li><b>Nilai r / rho</b>: −1 s.d. +1. Tanda = <b>arah</b> (+ searah, − berlawanan). Besar = <b>kekuatan</b>: 0–&lt;0,2 sangat lemah; 0,2–&lt;0,4 lemah; 0,4–&lt;0,6 sedang; 0,6–&lt;0,8 kuat; 0,8–1 sangat kuat.</li>
          <li><b>Sig. (2-tailed)</b>: p &lt; 0,05 → korelasi bermakna. Tanda ** = bermakna pada 0,01; * = pada 0,05 (Flag significant correlations).</li>
          <li><b>N</b>: jumlah pasangan data yang lengkap.</li>
          <li>Korelasi kuat tetap <b>bukan</b> bukti sebab-akibat. Contoh: es krim dan kasus tenggelam sama-sama naik di musim panas.</li>
        </ul>
        <p><b>Mnemonik:</b> "<b>P</b>earson = <b>P</b>arametrik (data <b>P</b>atuh normal); <b>S</b>pearman = <b>S</b>usunan peringkat."</p>
      </Card>
      <TutorialsBox ids={['soal4-glucose', 'soal4-age']} />
      <AnswerTable nos={[51, 52, 53, 54, 55, 56, 57, 58, 59, 60]}>
        {(b, ready, reveal) => (
          <div className="flex flex-wrap gap-6">
            {[[51, 'Glucose'], [56, 'Usia']].map(([n, v]) => {
              const no = n as number;
              return (
                <table key={no} className="t">
                  <thead><tr><th>Variabel</th><th>Nilai</th></tr></thead>
                  <tbody>
                    <tr><td>{v as string}</td><td><BlankCell no={no} blanks={b} ready={ready(no)} reveal={reveal} /></td></tr>
                    <tr><td>Cost</td><td><BlankCell no={no + 1} blanks={b} ready={ready(no + 1)} reveal={reveal} /></td></tr>
                    <tr><td>Koefisien korelasi</td><td><BlankCell no={no + 2} blanks={b} ready={ready(no + 2)} reveal={reveal} /></td></tr>
                    <tr><td>Nilai p</td><td><BlankCell no={no + 3} blanks={b} ready={ready(no + 3)} reveal={reveal} /></td></tr>
                    <tr><td>Uji</td><td><BlankCell no={no + 4} blanks={b} ready={ready(no + 4)} reveal={reveal} /></td></tr>
                  </tbody>
                </table>
              );
            })}
          </div>
        )}
      </AnswerTable>
      <Card title="✍ Esai nomor 53–55 dan 58–60"><button className="btn primary" onClick={() => s.setView('essay')}>Buka Essay Answer Generator</button></Card>
    </Page>
  );
}
