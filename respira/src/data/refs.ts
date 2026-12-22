export interface Ref { id: string; text: string; url?: string; year: number; kind: "Buku" | "Pedoman" | "Artikel" | "Data" }
const pm = (id: string) => `https://pubmed.ncbi.nlm.nih.gov/${id}/`;
export const REFS: Ref[] = [
  { id: "guyton", kind: "Buku", year: 2021, text: "Hall JE, Hall ME. Guyton and Hall Textbook of Medical Physiology. Edisi 14. Elsevier; 2021. Unit VII: Respiration." },
  { id: "west", kind: "Buku", year: 2021, text: "West JB, Luks AM. West's Respiratory Physiology: The Essentials. Edisi 11. Wolters Kluwer; 2021." },
  { id: "westpath", kind: "Buku", year: 2021, text: "West JB, Luks AM. West's Pulmonary Pathophysiology: The Essentials. Edisi 10. Wolters Kluwer; 2021." },
  { id: "robbins", kind: "Buku", year: 2021, text: "Kumar V, Abbas AK, Aster JC. Robbins & Cotran Pathologic Basis of Disease. Edisi 10. Elsevier; 2021. Bab 15: The Lung." },
  { id: "gray", kind: "Buku", year: 2020, text: "Standring S, editor. Gray's Anatomy: The Anatomical Basis of Clinical Practice. Edisi 42. Elsevier; 2020." },
  { id: "moore", kind: "Buku", year: 2022, text: "Dalley AF, Agur AMR. Moore's Clinically Oriented Anatomy. Edisi 9. Wolters Kluwer; 2022." },
  { id: "junqueira", kind: "Buku", year: 2021, text: "Mescher AL. Junqueira's Basic Histology: Text and Atlas. Edisi 16. McGraw Hill; 2021. Bab 17: The Respiratory System." },
  { id: "katzung", kind: "Buku", year: 2021, text: "Katzung BG, Vanderah TW, editor. Basic & Clinical Pharmacology. Edisi 15. McGraw Hill; 2021. Bab 20: Drugs Used in Asthma." },
  { id: "goodman", kind: "Buku", year: 2023, text: "Brunton LL, Knollmann BC, editor. Goodman & Gilman's The Pharmacological Basis of Therapeutics. Edisi 14. McGraw Hill; 2023." },
  { id: "gina", kind: "Pedoman", year: 2026, text: "Global Initiative for Asthma. Global Strategy for Asthma Management and Prevention. Pembaruan 2026 (terbit 5 Mei 2026).", url: "https://ginasthma.org/2026-gina-strategy-report/" },
  { id: "gold", kind: "Pedoman", year: 2027, text: "Global Initiative for Chronic Obstructive Lung Disease. Global Strategy for Prevention, Diagnosis and Management of COPD: 2027 Report (terbit November 2026).", url: "https://goldcopd.org/" },
  { id: "whotb", kind: "Pedoman", year: 2025, text: "World Health Organization. WHO consolidated guidelines on tuberculosis. Module 4: treatment and care. Jenewa: WHO; 2025.", url: "https://www.ncbi.nlm.nih.gov/books/NBK613096/" },
  { id: "whotbhb", kind: "Pedoman", year: 2022, text: "World Health Organization. WHO operational handbook on tuberculosis. Module 4: treatment, drug-susceptible tuberculosis treatment. Jenewa: WHO; 2022.", url: "https://www.who.int/publications/i/item/9789240050761" },
  { id: "atscap25", kind: "Pedoman", year: 2025, text: "Jones BE, dkk. Diagnosis and management of community-acquired pneumonia. An official American Thoracic Society clinical practice guideline. Am J Respir Crit Care Med. 2026;212(1):24 (daring Juli 2025).", url: pm("40679934") },
  { id: "atscap19", kind: "Pedoman", year: 2019, text: "Metlay JP, dkk. Diagnosis and treatment of adults with community-acquired pneumonia. ATS/IDSA. Am J Respir Crit Care Med. 2019;200:e45-e67.", url: pm("31573350") },
  { id: "ards24", kind: "Pedoman", year: 2024, text: "Matthay MA, dkk. A new global definition of acute respiratory distress syndrome. Am J Respir Crit Care Med. 2024;209:37-47.", url: pm("37487152") },
  { id: "berlin", kind: "Pedoman", year: 2012, text: "ARDS Definition Task Force. Acute respiratory distress syndrome: the Berlin definition. JAMA. 2012;307:2526-33.", url: pm("22797452") },
  { id: "atsards", kind: "Pedoman", year: 2024, text: "Qadir N, dkk. An update on management of adult patients with ARDS. American Thoracic Society clinical practice guideline. Am J Respir Crit Care Med. 2024;209:24-36.", url: pm("38032683") },
  { id: "esicm", kind: "Pedoman", year: 2023, text: "Grasselli G, dkk. ESICM guidelines on acute respiratory distress syndrome. Intensive Care Med. 2023;49:727-59.", url: pm("37326646") },
  { id: "ardsnet", kind: "Artikel", year: 2000, text: "ARDS Network. Ventilation with lower tidal volumes as compared with traditional tidal volumes for ARDS. N Engl J Med. 2000;342:1301-8.", url: pm("10793162") },
  { id: "amato", kind: "Artikel", year: 2015, text: "Amato MBP, dkk. Driving pressure and survival in the acute respiratory distress syndrome. N Engl J Med. 2015;372:747-55.", url: pm("25693014") },
  { id: "ipf", kind: "Pedoman", year: 2022, text: "Raghu G, dkk. Idiopathic pulmonary fibrosis (an update) and progressive pulmonary fibrosis in adults. ATS/ERS/JRS/ALAT. Am J Respir Crit Care Med. 2022;205:e18-e47.", url: pm("35486072") },
  { id: "btspl", kind: "Pedoman", year: 2023, text: "Roberts ME, dkk. British Thoracic Society guideline for pleural disease. Thorax. 2023;78(Suppl 3):s1-s42.", url: pm("37433578") },
  { id: "light", kind: "Artikel", year: 1972, text: "Light RW, dkk. Pleural effusions: the diagnostic separation of transudates and exudates. Ann Intern Med. 1972;77:507-13.", url: pm("4642731") },
  { id: "bohadana", kind: "Artikel", year: 2014, text: "Bohadana A, Izbicki G, Kraman SS. Fundamentals of lung auscultation. N Engl J Med. 2014;370:744-51.", url: pm("24552321") },
  { id: "pasterkamp", kind: "Artikel", year: 2016, text: "Pasterkamp H, dkk. Towards the standardisation of lung sound nomenclature. Eur Respir J. 2016;47:724-32.", url: pm("26647442") },
  { id: "spiro19", kind: "Pedoman", year: 2019, text: "Graham BL, dkk. Standardization of spirometry 2019 update. ATS/ERS. Am J Respir Crit Care Med. 2019;200:e70-e88.", url: pm("31613151") },
  { id: "pft22", kind: "Pedoman", year: 2022, text: "Stanojevic S, dkk. ERS/ATS technical standard on interpretive strategies for routine lung function tests. Eur Respir J. 2022;60:2101499.", url: pm("34949706") },
  { id: "sever", kind: "Artikel", year: 1979, text: "Severinghaus JW. Simple, accurate equations for human blood O2 dissociation computations. J Appl Physiol. 1979;46:599-602.", url: pm("35496") },
  { id: "westzone", kind: "Artikel", year: 1964, text: "West JB, Dollery CT, Naimark A. Distribution of blood flow in isolated lung; relation to vascular and alveolar pressures. J Appl Physiol. 1964;19:713-24.", url: pm("14195584") },
  { id: "ochs", kind: "Artikel", year: 2004, text: "Ochs M, dkk. The number of alveoli in the human lung. Am J Respir Crit Care Med. 2004;169:120-4.", url: pm("14512270") },
  { id: "fleischner", kind: "Artikel", year: 2024, text: "Bankier AA, dkk. Fleischner Society: glossary of terms for thoracic imaging. Radiology. 2024;310:e232558.", url: pm("38411514") },
  { id: "nlst", kind: "Artikel", year: 2011, text: "National Lung Screening Trial Research Team. Reduced lung-cancer mortality with low-dose CT screening. N Engl J Med. 2011;365:395-409.", url: pm("21714641") },
  { id: "whotumor", kind: "Buku", year: 2021, text: "WHO Classification of Tumours Editorial Board. Thoracic Tumours. Edisi 5. Lyon: IARC; 2021." },
  { id: "barnessteroid", kind: "Artikel", year: 2010, text: "Barnes PJ. Inhaled corticosteroids. Pharmaceuticals (Basel). 2010;3:514-40.", url: pm("27713266") },
  { id: "barnestheo", kind: "Artikel", year: 2013, text: "Barnes PJ. Theophylline. Am J Respir Crit Care Med. 2013;188:901-6.", url: pm("23672674") },
  { id: "billington", kind: "Artikel", year: 2017, text: "Billington CK, Penn RB, Hall IP. β2 agonists. Handb Exp Pharmacol. 2017;237:23-40.", url: pm("27878470") },
  { id: "aldini", kind: "Artikel", year: 2018, text: "Aldini G, dkk. N-Acetylcysteine as an antioxidant and disulphide breaking agent. Free Radic Res. 2018;52:751-62.", url: pm("29742938") },
  { id: "bp3d", kind: "Data", year: 2009, text: "Mitsuhashi N, dkk. BodyParts3D: 3D structure database for anatomical concepts. Nucleic Acids Res. 2009;37:D782-5. Model © The Database Center for Life Science, CC BY-SA 2.1 Jepang.", url: pm("18835852") },
  { id: "hflung", kind: "Data", year: 2021, text: "Hsu FS, dkk. Benchmarking of eight recurrent neural network variants for breath phase and adventitious sound detection on HF_Lung_V1. PLoS One. 2021;16:e0254134. Rekaman CC BY 4.0.", url: pm("34197556") },
];
const map = new Map(REFS.map((r) => [r.id, r]));
export function getRef(id: string): Ref {
  const r = map.get(id);
  if (!r) throw new Error(`Referensi tidak dikenal: ${id}`);
  return r;
}
