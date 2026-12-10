import { useState } from 'react';
import { motion } from 'motion/react';
import { Award, ClipboardPlus, Coffee, Coins, Dices, Flag, HelpCircle, Layers, Lock, Microscope, Receipt, ScanLine, ShieldAlert, Siren, Skull, Trophy, Users } from 'lucide-react';
import { PageShell, PlayButton } from '../components/Site';
import { CaseFace, ChanceFace, DiseaseCard, FlipCard } from '../components/Cards';
import { OrganIcon } from '../components/Icons';
import { CHANCE_CARDS, CLINICAL_CASES, DISEASES, GROUPS } from '../../engine/data';
import { squareOfDisease } from '../../engine/board';
import { go } from '../lib/router';
import { ART_AUTHOR, ART_CREDITS, ART_LICENSE, diseaseArt } from '../lib/diseaseArt';

function Section({ id, icon, title, children }: { id?: string; icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <motion.section id={id} initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-40px' }} className="rounded-3xl bg-white/[0.035] p-6 ring-1 ring-white/8 sm:p-8">
      <div className="flex items-center gap-3">
        <div className="grid size-11 place-items-center rounded-2xl bg-brand-400/15 text-brand-300 ring-1 ring-brand-300/25">{icon}</div>
        <h2 className="font-display text-2xl font-bold">{title}</h2>
      </div>
      <div className="mt-5 space-y-3 text-[15px] leading-relaxed text-slate-300">{children}</div>
    </motion.section>
  );
}

function Tile({ icon, title, color, children }: { icon: React.ReactNode; title: string; color: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-3 rounded-2xl bg-navy-900/60 p-4 ring-1 ring-white/8">
      <div className="grid size-10 shrink-0 place-items-center rounded-xl text-white" style={{ background: color }}>
        {icon}
      </div>
      <div>
        <div className="font-semibold text-white">{title}</div>
        <div className="mt-0.5 text-sm text-slate-400">{children}</div>
      </div>
    </div>
  );
}

export function HowToPlay() {
  return (
    <PageShell>
      <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6">
        <h1 className="font-display text-4xl font-extrabold sm:text-5xl">Cara Bermain</h1>
        <p className="mt-3 max-w-2xl text-lg text-slate-400">Aturan resmi PATHOPOLY sesuai buku aturan permainan. Semua perhitungan dilakukan otomatis oleh aplikasi.</p>

        <div className="mt-10 space-y-5">
          <Section icon={<Users />} title="1. Persiapan">
            <ul className="list-inside list-disc space-y-1.5 marker:text-brand-400">
              <li>2–6 pemain. Setiap pemain mendapat <b className="text-white">1.500 koin</b> dan satu pion di petak Mulai.</li>
              <li>Kartu kasus klinis dan kartu kesempatan diacak dan ditumpuk terpisah.</li>
              <li>Semua pemain melempar dua dadu — <b className="text-white">lemparan tertinggi memulai</b>, lalu giliran bergerak searah jarum jam.</li>
            </ul>
          </Section>

          <Section icon={<Dices />} title="2. Jalannya giliran">
            <p>Lempar dua dadu dan majukan pion sesuai jumlah mata dadu. Tindakan selanjutnya bergantung pada petak yang dituju. Dadu kembar memberi lemparan tambahan; kembar tiga kali berturut-turut membuat pemain masuk Ruang Isolasi.</p>
          </Section>

          <Section icon={<Flag />} title="3. Petak-petak papan (40 petak)">
            <div className="grid gap-3 sm:grid-cols-2">
              <Tile icon={<OrganIcon id="heart" size={20} />} title="Penyakit belum dimiliki (22 petak)" color="#e5484d">
                Tarik kartu kasus klinis penyakit tersebut. Benar → boleh membeli dengan harga tertera. Salah → tidak dapat membeli pada giliran itu; penguji membacakan kunci jawaban.
              </Tile>
              <Tile icon={<Coins size={20} />} title="Penyakit milik pemain lain" color="#f5a524">
                Bayar sewa kepada pemilik. Boleh menjawab kartu kasus klinis penyakit tersebut: benar → sewa dipotong 50%, salah → sewa penuh.
              </Tile>
              <Tile icon={<Microscope size={20} />} title="Laboratorium (4 petak) — 200 koin" color="#0369a1">
                Beli tanpa soal. Sewa: 1 lab 25 · 2 lab 50 · 3 lab 100 · 4 lab 200 koin.
              </Tile>
              <Tile icon={<ScanLine size={20} />} title="Fasilitas (Radiologi & Apotek) — 150 koin" color="#4338ca">
                Beli tanpa soal. Sewa 4 × jumlah mata dadu, atau 10 × bila menguasai keduanya.
              </Tile>
              <Tile icon={<ClipboardPlus size={20} />} title="Kasus Klinis (3 petak)" color="#0f766e">
                Ambil satu kartu kasus klinis. Benar +50 koin dari bank, salah bayar 25 koin ke bank.
              </Tile>
              <Tile icon={<HelpCircle size={20} />} title="Kesempatan (3 petak)" color="#2563eb">
                Ambil satu kartu kesempatan dan jalankan perintahnya secara otomatis.
              </Tile>
              <Tile icon={<Receipt size={20} />} title="Biaya (2 petak)" color="#b91c1c">
                Biaya Praktikum 200 koin, Biaya Ujian 100 koin — dibayar ke bank.
              </Tile>
              <Tile icon={<Flag size={20} />} title="Mulai" color="#0d9488">
                Setiap melewati atau berhenti di Mulai, terima 200 koin uang saku koas.
              </Tile>
              <Tile icon={<Coffee size={20} />} title="Ruang Istirahat Jaga" color="#15803d">
                Hanya beristirahat — tidak mendapat dan tidak membayar apa pun.
              </Tile>
              <Tile icon={<Siren size={20} />} title="Masuk Isolasi" color="#991b1b">
                Langsung pindah ke Ruang Isolasi tanpa melewati Mulai.
              </Tile>
            </div>
          </Section>

          <Section icon={<ShieldAlert />} title="4. Ruang Isolasi">
            <p>Pemain masuk isolasi bila mendarat di petak Masuk Isolasi, mendapat kartu yang memerintahkannya, atau melempar dadu kembar tiga kali berturut-turut.</p>
            <p>Keluar dengan salah satu cara: <b className="text-white">membayar 50 koin</b>, <b className="text-white">menggunakan kartu Bebas Isolasi</b>, <b className="text-white">menjawab benar satu kartu kasus klinis</b>, atau <b className="text-white">mendapat dadu kembar</b>. Batas maksimal tiga giliran — pada giliran ketiga yang gagal, pemain wajib membayar 50 koin lalu bergerak.</p>
          </Section>

          <Section icon={<Layers />} title="5. Kepemilikan & pembangunan">
            <p>Sewa dasar penyakit = 10% harga beli. Menguasai seluruh penyakit dalam satu kelompok → sewa 20% dan boleh membangun <b className="text-white">Modul Pemahaman</b>. Setiap modul menambah sewa 20% harga beli; empat modul = 100%. Empat modul dapat ditukar (gratis) menjadi satu <b className="text-white">Sertifikat Kompetensi</b> dengan sewa 150%. Pembangunan harus merata dalam satu kelompok.</p>
            <div className="overflow-x-auto rounded-2xl ring-1 ring-white/10">
              <table className="w-full min-w-[560px] text-sm">
                <thead className="bg-white/5 text-left text-xs uppercase tracking-wider text-slate-400">
                  <tr>
                    <th className="px-3 py-2.5">Sistem organ</th>
                    <th className="px-3 py-2.5 text-right">Harga</th>
                    <th className="px-3 py-2.5 text-right">Sewa dasar</th>
                    <th className="px-3 py-2.5 text-right">Sewa set</th>
                    <th className="px-3 py-2.5 text-right">Modul</th>
                    <th className="px-3 py-2.5 text-right">Nilai sertifikat</th>
                  </tr>
                </thead>
                <tbody>
                  {Object.values(GROUPS).map((g) => {
                    const ps = DISEASES.filter((d) => d.group === g.id).map((d) => d.price);
                    const range = (f: (x: number) => number) => {
                      const a = Math.min(...ps.map(f));
                      const b = Math.max(...ps.map(f));
                      return a === b ? `${a}` : `${a}–${b}`;
                    };
                    return (
                      <tr key={g.id} className="border-t border-white/8">
                        <td className="px-3 py-2">
                          <span className="inline-flex items-center gap-2">
                            <span className="grid size-6 place-items-center rounded-md text-white" style={{ background: g.color }}>
                              <OrganIcon id={g.icon} size={13} />
                            </span>
                            {g.id}. {g.name}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums">{range((x) => x)}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{range((x) => x / 10)}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{range((x) => x / 5)}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{g.moduleCost}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{g.moduleCost * 4}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Section>

          <Section icon={<Lock />} title="6. Gadai & kebangkrutan">
            <p>Petak dapat digadaikan ke bank sebesar 50% harga beli. Petak tergadai tidak menghasilkan sewa dan dapat ditebus dengan harga gadai + 10%. Bangunan harus dijual sebelum petak kelompoknya digadaikan.</p>
            <p className="flex items-start gap-2">
              <Skull size={18} className="mt-1 shrink-0 text-red-300" /> Pemain bangkrut bila tidak mampu membayar kewajiban meskipun seluruh aset telah digadaikan atau dijual. Seluruh asetnya diserahkan kepada pemain yang menagih atau kepada bank.
            </p>
          </Section>

          <Section icon={<Trophy />} title="7. Cara menang">
            <p>
              <b className="text-white">Mode standar:</b> pemain terakhir yang bertahan menjadi pemenang.
            </p>
            <p>
              <b className="text-white">Mode singkat (±45 menit):</b> saat waktu habis, pemenang ditentukan dari total kekayaan — koin + harga petak + nilai Modul Pemahaman + nilai Sertifikat Kompetensi. Jika sama, pemain dengan jawaban benar terbanyak menang.
            </p>
          </Section>

          <Section icon={<Award />} title="Catatan implementasi digital">
            <p className="text-sm text-slate-400">
              Beberapa detail tidak dirinci dalam buku aturan sehingga aplikasi memakai ketentuan berikut: urutan petak mengikuti pola papan Monopoli klasik (harga naik searah jarum jam);
              potongan sewa 50% dibulatkan ke atas; modul yang dijual kembali ke bank bernilai 50% biaya modul; pada mode singkat petak tergadai dihitung harga beli dikurangi nilai gadainya;
              kartu kasus klinis petak penyakit adalah kartu milik penyakit tersebut, sedangkan petak Kasus Klinis dan Ruang Isolasi menarik kartu teratas dari tumpukan teracak.
            </p>
          </Section>
        </div>
        <div className="mt-12 flex justify-center">
          <PlayButton className="px-8 py-4 text-lg" />
        </div>
      </div>
    </PageShell>
  );
}

export function CardLibrary() {
  const [tab, setTab] = useState<'disease' | 'case' | 'chance'>('disease');
  const [flipped, setFlipped] = useState<Record<number, boolean>>({});
  const [reveal, setReveal] = useState<Record<number, boolean>>({});
  return (
    <PageShell>
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <h1 className="font-display text-4xl font-extrabold sm:text-5xl">Perpustakaan Kartu</h1>
        <p className="mt-3 max-w-2xl text-lg text-slate-400">Pelajari seluruh kartu sebelum bermain: 22 kartu penyakit, 22 kartu kasus klinis, dan 10 kartu kesempatan.</p>
        <div className="mt-8 inline-flex rounded-2xl bg-white/5 p-1 ring-1 ring-white/10">
          {(
            [
              ['disease', '22 Penyakit'],
              ['case', '22 Kasus Klinis'],
              ['chance', '10 Kesempatan'],
            ] as const
          ).map(([k, l]) => (
            <button key={k} onClick={() => setTab(k)} className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${tab === k ? 'bg-brand-500 text-navy-950' : 'text-slate-300 hover:text-white'}`}>
              {l}
            </button>
          ))}
        </div>

        {tab === 'disease' && (
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {DISEASES.map((d) => (
              <DiseaseCard key={d.id} square={squareOfDisease(d.id)} />
            ))}
          </div>
        )}
        {tab === 'case' && (
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {CLINICAL_CASES.map((c) => (
              <div key={c.no}>
                <button className="block w-full text-left" onClick={() => setFlipped((f) => ({ ...f, [c.no]: !f[c.no] }))} aria-label={`Balik kartu kasus ${c.diseaseName}`}>
                  <FlipCard kind="clinical" flipped={!!flipped[c.no]}>
                    <CaseFace cardNo={c.no} showAnswer={!!reveal[c.no]} />
                  </FlipCard>
                </button>
                {flipped[c.no] && (
                  <button className="btn-ghost mt-2 w-full py-2 text-sm" onClick={() => setReveal((r) => ({ ...r, [c.no]: !r[c.no] }))}>
                    {reveal[c.no] ? 'Sembunyikan' : 'Tampilkan'} kunci jawaban
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
        {tab === 'chance' && (
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {CHANCE_CARDS.map((c) => (
              <ChanceFace key={c.no} cardNo={c.no} />
            ))}
          </div>
        )}
      </div>
    </PageShell>
  );
}

export function About() {
  return (
    <PageShell>
      <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
        <h1 className="font-display text-4xl font-extrabold sm:text-5xl">
          Tentang <span className="text-gradient">PATHOPOLY</span>
        </h1>
        <p className="mt-4 text-lg leading-relaxed text-slate-300">
          PATHOPOLY adalah permainan papan edukasi kedokteran untuk 2 sampai 6 pemain dengan lama bermain sekitar 60 menit. Konsep dasarnya mengadaptasi Monopoli: pemain berkeliling papan,
          membeli petak, dan menarik sewa dari pemain lain. Bedanya, petak properti diganti dengan 22 penyakit dan setiap keputusan bermain dikaitkan dengan soal kasus klinis tentang patofisiologi —
          sehingga pemain belajar sambil bersaing.
        </p>

        <div className="mt-10 grid gap-4 sm:grid-cols-3">
          {[
            ['Mahasiswa kedokteran', 'Tahun pertama hingga ketiga yang sedang mempelajari patofisiologi.'],
            ['Kelompok belajar', 'Organisasi mahasiswa kesehatan yang membutuhkan media belajar bersama.'],
            ['Institusi pendidikan', 'Fakultas kedokteran dan bimbingan belajar sebagai media tutorial.'],
          ].map(([t, b]) => (
            <div key={t} className="rounded-2xl bg-white/[0.04] p-5 ring-1 ring-white/8">
              <div className="font-display text-lg font-bold">{t}</div>
              <p className="mt-1 text-sm text-slate-400">{b}</p>
            </div>
          ))}
        </div>

        <div className="mt-10 space-y-5 text-[15px] leading-relaxed text-slate-300">
          <h2 className="font-display text-2xl font-bold text-white">Mengapa belajar lewat permainan?</h2>
          <p>
            Pendekatan berbasis permainan (game-based learning) banyak diteliti sebagai pelengkap metode belajar konvensional. Studi pada 171 mahasiswa kedokteran tahun pertama menunjukkan modul
            bergamifikasi menghasilkan nilai uji pengetahuan yang lebih tinggi serta keterlibatan yang lebih besar (Do et al., 2023). Permainan papan memberi hasil pengetahuan setara pembelajaran
            berbasis kasus, tetapi lebih disukai peserta (Akl et al., 2013).
          </p>
          <p>
            Format Monopoli sudah dikenal luas, beraturan sederhana, dan mendorong interaksi antarpemain, sehingga mudah diadaptasi menjadi media edukasi kesehatan (Suparno, Mansur dan Rahayu, 2021).
          </p>
          <h2 className="pt-4 font-display text-2xl font-bold text-white">Isi satu set PATHOPOLY</h2>
          <ul className="grid gap-2 sm:grid-cols-2">
            {[
              'Papan 40 petak: 22 penyakit, 4 laboratorium, 2 fasilitas, 3 kasus klinis, 3 kesempatan, 2 biaya, 4 sudut',
              '22 kartu penyakit dengan harga, tabel sewa, dan ringkasan patofisiologi',
              '22 kartu kasus klinis berisi vignette, pertanyaan, dan kunci jawaban',
              '10 kartu kesempatan',
              '6 pion, 2 dadu, dan koin',
              '32 token Modul Pemahaman dan 12 token Sertifikat Kompetensi',
            ].map((x) => (
              <li key={x} className="flex gap-2 rounded-xl bg-white/[0.03] p-3 ring-1 ring-white/8">
                <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-brand-400" />
                {x}
              </li>
            ))}
          </ul>
          <h2 className="pt-4 font-display text-2xl font-bold text-white">Tim pengembang</h2>
          <p>
            PATHOPOLY dikembangkan oleh tim mahasiswa Fakultas Kedokteran Universitas Pembangunan Nasional “Veteran” Jawa Timur, Surabaya, melalui Program Kreativitas Mahasiswa skema Kewirausahaan
            (PKM-K). Selain versi digital ini, PATHOPOLY juga dirancang sebagai papan permainan fisik untuk dimainkan bersama secara tatap muka.
          </p>
          <p className="text-sm text-slate-500">
            Ringkasan mekanisme penyakit disusun berdasarkan buku ajar patologi (Kumar, Abbas dan Aster, 2023). PATHOPOLY adalah media belajar pelengkap, bukan pengganti buku ajar atau pedoman klinis.
          </p>
          <h2 id="kredit-ilustrasi" className="pt-4 font-display text-2xl font-bold text-white">Kredit ilustrasi</h2>
          <p className="text-sm">
            Ilustrasi organ dan penyakit pada papan dan kartu berasal dari{' '}
            <a className="text-brand-300 underline" href={ART_AUTHOR.url} target="_blank" rel="noreferrer">
              {ART_AUTHOR.name}
            </a>{' '}
            oleh Servier, dilisensikan di bawah{' '}
            <a className="text-brand-300 underline" href={ART_LICENSE.url} target="_blank" rel="noreferrer">
              {ART_LICENSE.name}
            </a>
            . Gambar dipotong, diperkecil, dan dikonversi agar sesuai ukuran petak; ilustrasi nyamuk dipakai sebagai simbol umum vektor Demam Berdarah Dengue.
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
            {DISEASES.map((d) => (
              <a
                key={d.id}
                href={ART_CREDITS[d.id]?.source}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-3 rounded-xl bg-white/[0.03] p-2 text-sm ring-1 ring-white/8 transition hover:bg-white/[0.06]"
              >
                <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-white p-0.5">
                  <img src={diseaseArt(d.id)} alt="" loading="lazy" className="h-full w-full object-contain" />
                </span>
                <span className="min-w-0">
                  <span className="block truncate font-semibold text-slate-200">{d.name}</span>
                  <span className="block truncate text-xs text-slate-500">“{ART_CREDITS[d.id]?.title}” — Servier Medical Art, CC BY 4.0</span>
                </span>
              </a>
            ))}
          </div>
        </div>
        <div className="mt-12 flex flex-wrap justify-center gap-3">
          <PlayButton className="px-8 py-4 text-lg" />
          <button className="btn-ghost px-6 py-4" onClick={() => go('/cara-bermain')}>
            Cara Bermain
          </button>
        </div>
      </div>
    </PageShell>
  );
}
