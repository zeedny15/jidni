/**
 * Words that mean the same in medical study material: Indonesian and English,
 * everyday and clinical, spelled out and abbreviated. Someone who asks about
 * “sesak nafas” must find the page that says “dispnea”.
 *
 * One group per line, separated by commas. A trailing * matches every ending;
 * several words form a phrase.
 */
const GROUPS = `
napas*, pernapas*, respira*, breath*
paru*, pulmo*, lung*
saluran napas, jalan napas, airway*
sesak napas, sesak, dispne*, dyspn*, shortness of breath
mengi, wheez*, bengek
batuk darah, hemopt*, haemopt*
batuk, cough*, tusi*
dahak, sputum, riak, phlegm
napas cepat, takipne*, tachypn*
henti napas, apne*
alveol*, gelembung paru, kantung udara
bronkus, bronkial*, bronchus, bronchi*
bronkiol*, bronchiol*
trakea*, trachea*, batang tenggorok
laring*, laryn*, larynx, kotak suara
faring*, pharyn*, tenggorok*
pleura*, selaput paru
diafragma*, diaphragm*, sekat rongga badan
surfaktan, surfactant*
ventilasi*, ventilation*
perfusi*, perfusion*
pirau, shunt*
ruang rugi, dead space
komplians*, compliance, daya kembang
spirometri*, spirometr*, uji fungsi paru, faal paru
volume residu, residual volume, udara sisa
volume tidal, tidal volume
perkusi, percussion, ketukan dada
auskultasi*, auscultat*, suara napas, breath sound*
vep1, fev1, volume ekspirasi paksa
kvp, fvc, kapasitas vital paksa
analisis gas darah, agd, abg, blood gas*
hipoks*, hypox*, kekurangan oksigen
hiperkapni*, hypercapn*, hiperkarbi*, retensi karbon dioksida, retensi co2
gagal napas, respiratory failure
asma*, asthma*
obstruk*, obstruct*, sumbatan, hambatan aliran
restrik*, restrict*
ppok, copd, penyakit paru obstruktif kron*
emfisema*, emphysema*
bronkitis, bronchitis
bronkiektas*, bronchiectas*
pneumoni*, radang paru, paru paru basah
konsolidasi*, consolidation*, hepatisasi*
tuberkulosis, tuberculosis, tb, tbc, tbc paru, flek paru
granuloma*, tuberkel*
efusi pleura, pleural effusion*, hidrotoraks
pneumotoraks, pneumothora*, kolaps paru, paru kolaps, collapsed lung
atelektas*, atelectas*
trombus, tromb*, thromb*, gumpalan darah, bekuan darah, blood clot*
aspirasi, tersedak, benda asing, choking, foreign bod*
emboli paru, pulmonary embol*
edema paru, pulmonary edema, pulmonary oedema, bengkak paru
ards, sindrom gawat napas akut, sindrom distres pernapasan akut, acute respiratory distress
prematur*, premature*, preterm, kurang bulan, lahir dini
neonat*, bayi baru lahir, newborn*
bayi, baby, babies, infant*
sindrom gawat napas neonatus, penyakit membran hialin, hyaline membrane*
hipertensi pulmonal*, pulmonary hypertension
fibrosis paru, pulmonary fibrosis, penyakit paru interstisial, interstitial lung
ispa, infeksi saluran pernapasan akut, common cold, selesma
influenza, flu
kanker*, karsinoma*, carcinoma*, cancer*, keganasan
merokok, perokok, rokok, smok*, tembakau
jantung*, kardi*, cardi*, heart*
gagal jantung, heart failure
serangan jantung, infark miokard*, myocardial infarct*
tekanan darah tinggi, hipertensi*, hypertens*
pembuluh darah, vaskul*, vascul*
ginjal*, renal*, kidney*, nefr*, nephr*
hati, hepar, hepat*, liver
lambung, gaster*, gastr*, stomach
usus, intestin*, bowel
otak, serebr*, cerebr*, brain
saraf*, neuro*, nerve*
stroke, cva
kencing manis, diabetes*, dm
sel darah merah, eritrosit*, erythrocyte*
sel darah putih, leukosit*, leukocyte*, leucocyte*
darah, hemat*, blood
tulang, osteo*, bone*
otot, muskul*, muscle*, miosit*
kulit, derma*, skin
radang, peradangan, inflamas*, inflammat*
demam, febris, fever, pireksi*
nyeri dada, chest pain
penyakit, disease*
fisiologi*, physiolog*, faal
patologi*, pathology, patogenesis, pathogenesis
patofisiologi*, pathophysiolog*
gejala*, symptom*, tanda klinis, manifestasi klinis
penyebab, etiologi*, etiolog*, aetiolog*
pengobatan, terapi*, tata laksana, tatalaksana, penatalaksanaan, treatment*
`;

interface Entry {
  words: string[];
  open: boolean;
}
const groups: Entry[][] = GROUPS.trim()
  .split("\n")
  .map((line) => line.split(",").map((part) => part.trim()).map((part) => ({ words: part.replace("*", "").split(" "), open: part.endsWith("*") })));

/** Both spellings are common; the standard one is “napas”. */
const standard = (text: string) => text.replace(/nafas/g, "napas");
const spellings = (word: string) => (word.includes("napas") ? [word, word.replace("napas", "nafas")] : [word]);

const matches = (entry: Entry, tokens: string[], at: number) =>
  entry.words.every((w, i) => {
    const token = tokens[at + i];
    const last = i === entry.words.length - 1;
    return token !== undefined && (token === w || (last && entry.open && token.startsWith(w)));
  });

/** One alternative for to_tsquery. Contains letters, digits and operators only. */
const toQuery = (entry: Entry) => {
  const parts = entry.words.map((w, i) => {
    const forms = spellings(w).map((form) => form + (entry.open && i === entry.words.length - 1 ? ":*" : ""));
    return forms.length > 1 ? `(${forms.join(" | ")})` : forms[0]!;
  });
  return parts.length > 1 ? `(${parts.join(" <-> ")})` : parts[0]!;
};

export interface Idea {
  /** The word as typed, for the language-aware dictionaries; empty when a whole phrase was recognised. */
  word: string;
  /** Alternatives with the same meaning, for the plain dictionary. */
  same: string[];
}

/**
 * Splits a question into its ideas. “stadium radang paru” holds two: a stage,
 * and pneumonia under any of its names. Words a phrase has used up do not count
 * again, so “batuk darah” does not also search for everything about blood.
 */
export function ideasIn(question: string, ignore: Set<string>): Idea[] {
  const tokens = standard(question.toLowerCase()).match(/[\p{L}\d]+/gu)?.slice(0, 40) ?? [];
  const used = new Set<number>();
  const ideas = new Map<string, Idea>();
  const hits = groups.flatMap((group, g) =>
    group.flatMap((entry) => tokens.flatMap((_, at) => (matches(entry, tokens, at) ? [{ g, at, length: entry.words.length }] : []))),
  );
  const take = (g: number, word: string) => {
    const known = ideas.get(`g${g}`);
    if (!known) ideas.set(`g${g}`, { word, same: groups[g]!.map(toQuery) });
  };
  for (const hit of hits.filter((h) => h.length > 1).sort((a, b) => b.length - a.length)) {
    const span = Array.from({ length: hit.length }, (_, i) => hit.at + i);
    if (span.some((i) => used.has(i))) continue;
    span.forEach((i) => used.add(i));
    take(hit.g, "");
  }
  tokens.forEach((token, at) => {
    if (used.has(at) || token.length < 2 || ignore.has(token)) return;
    const own = hits.filter((h) => h.at === at && h.length === 1);
    if (own.length) own.forEach((h) => take(h.g, token));
    else ideas.set(token, { word: token, same: spellings(token).slice(1) });
  });
  return [...ideas.values()].slice(0, 16);
}
