// Basis data makanan untuk Tanya Gizi. Angka per 1 satuan (unit), perkiraan dari tabel gizi umum Indonesia
// (TKPI) dan menu program. Makanan dengan estimate=true belum diverifikasi dari label: jawaban menyebutkannya.
import { WHEY } from './whey'

export interface FoodDef {
  id: string
  name: string
  aliases: string[]       // huruf kecil, tanpa tanda baca
  unit: string            // nama satuan untuk 1 porsi data di bawah
  kcal: number            // per 1 unit
  protein: number         // per 1 unit (g)
  grams?: number          // berat 1 unit (untuk konversi gram / suap)
  suapG?: number          // berat 1 suap (default: 15 g makanan pokok, 7 g lauk)
  salty?: boolean
  fried?: boolean
  sweet?: boolean
  estimate?: boolean
  water?: boolean         // air putih: menambah gelas, bukan kalori
  heavy?: boolean         // makanan berat (berlemak / porsi besar)
}

const lauk = 7, pokok = 15

export const FOODS: FoodDef[] = [
  // Makanan pokok
  { id: 'nasi', name: 'Nasi putih', aliases: ['nasi putih', 'nasi'], unit: 'porsi 150 g', kcal: 195, protein: 4, grams: 150, suapG: pokok },
  { id: 'nasi-goreng', name: 'Nasi goreng', aliases: ['nasi goreng', 'nasgor'], unit: 'piring', kcal: 520, protein: 15, grams: 300, suapG: pokok, heavy: true },
  { id: 'nasi-uduk', name: 'Nasi uduk', aliases: ['nasi uduk'], unit: 'porsi', kcal: 450, protein: 10, grams: 250, suapG: pokok, heavy: true },
  { id: 'nasi-padang', name: 'Nasi padang (nasi + lauk + sayur)', aliases: ['nasi padang'], unit: 'bungkus', kcal: 750, protein: 28, grams: 450, suapG: pokok, heavy: true, salty: true },
  { id: 'bubur-ayam', name: 'Bubur ayam', aliases: ['bubur ayam', 'bubur'], unit: 'mangkok', kcal: 370, protein: 14, grams: 350, suapG: pokok },
  { id: 'lontong', name: 'Lontong / ketupat', aliases: ['lontong', 'ketupat'], unit: 'potong besar', kcal: 145, protein: 2.5, grams: 100, suapG: pokok },
  { id: 'roti', name: 'Roti tawar', aliases: ['roti tawar', 'roti gandum', 'roti'], unit: 'lembar', kcal: 70, protein: 2.5, grams: 25 },
  { id: 'oat', name: 'Oatmeal', aliases: ['oatmeal', 'oat'], unit: 'porsi 40 g', kcal: 150, protein: 5, grams: 40, suapG: 8 },
  { id: 'kentang', name: 'Kentang rebus', aliases: ['kentang'], unit: '100 g', kcal: 87, protein: 2, grams: 100, suapG: pokok },
  { id: 'ubi', name: 'Ubi rebus', aliases: ['ubi', 'singkong'], unit: '100 g', kcal: 120, protein: 1.5, grams: 100, suapG: pokok },
  { id: 'jagung', name: 'Jagung rebus', aliases: ['jagung'], unit: 'buah', kcal: 130, protein: 4, grams: 150 },
  { id: 'mie-instan', name: 'Mie instan', aliases: ['mie instan', 'mi instan', 'mie instant', 'indomie', 'mie goreng instan', 'mie kuah', 'mie rebus', 'mie goreng', 'mi goreng', 'supermi', 'sarimi', 'mie', 'mi'], unit: 'bungkus', kcal: 380, protein: 8, grams: 85, suapG: pokok, salty: true },
  { id: 'mie-ayam', name: 'Mie ayam', aliases: ['mie ayam', 'mi ayam'], unit: 'mangkok', kcal: 450, protein: 16, grams: 350, suapG: pokok, salty: true },
  { id: 'bakso', name: 'Bakso (semangkok)', aliases: ['bakso', 'baso'], unit: 'mangkok', kcal: 350, protein: 18, grams: 350, suapG: 10, salty: true },
  { id: 'soto', name: 'Soto ayam (tanpa nasi)', aliases: ['soto ayam', 'soto'], unit: 'mangkok', kcal: 250, protein: 15, grams: 350, suapG: 10, salty: true },
  { id: 'gado-gado', name: 'Gado-gado', aliases: ['gado gado', 'gadogado', 'pecel', 'ketoprak'], unit: 'porsi', kcal: 420, protein: 15, grams: 350, suapG: 12 },

  // Lauk protein
  { id: 'telur-dadar', name: 'Telur dadar', aliases: ['telur dadar', 'telor dadar', 'telur ceplok', 'telor ceplok', 'telur mata sapi', 'telur goreng', 'telor goreng'], unit: 'butir', kcal: 95, protein: 6.5, grams: 60, suapG: lauk },
  { id: 'telur-rebus', name: 'Telur rebus', aliases: ['telur rebus', 'telor rebus'], unit: 'butir', kcal: 75, protein: 6.5, grams: 55, suapG: lauk },
  { id: 'telur', name: 'Telur', aliases: ['telur', 'telor'], unit: 'butir', kcal: 85, protein: 6.5, grams: 58, suapG: lauk },
  { id: 'ayam-goreng-tepung', name: 'Ayam goreng tepung', aliases: ['ayam goreng tepung', 'ayam tepung', 'ayam crispy', 'fried chicken', 'ayam geprek', 'kfc'], unit: 'potong', kcal: 300, protein: 20, grams: 110, suapG: lauk, fried: true, heavy: true },
  { id: 'ayam-goreng', name: 'Ayam goreng', aliases: ['ayam goreng', 'ayam bakar', 'ayam penyet', 'paha ayam'], unit: 'potong', kcal: 260, protein: 22, grams: 100, suapG: lauk, fried: true },
  { id: 'ayam', name: 'Ayam dada', aliases: ['dada ayam', 'ayam dada', 'ayam rebus', 'ayam panggang', 'ayam'], unit: '100 g', kcal: 165, protein: 25, grams: 100, suapG: lauk },
  { id: 'ikan', name: 'Ikan nila/lele', aliases: ['ikan nila', 'ikan lele', 'nila', 'lele', 'ikan bakar', 'ikan goreng', 'ikan tongkol', 'tongkol', 'ikan'], unit: '100 g', kcal: 190, protein: 20, grams: 100, suapG: lauk },
  { id: 'tuna', name: 'Tuna kaleng', aliases: ['tuna'], unit: 'kaleng kecil', kcal: 150, protein: 25, grams: 120, suapG: lauk },
  { id: 'sapi', name: 'Daging sapi', aliases: ['daging sapi', 'daging', 'sapi', 'empal'], unit: '100 g', kcal: 250, protein: 26, grams: 100, suapG: lauk, heavy: true },
  { id: 'rendang', name: 'Rendang', aliases: ['rendang'], unit: 'potong', kcal: 195, protein: 14, grams: 70, suapG: lauk, heavy: true, salty: true },
  { id: 'sate', name: 'Sate ayam', aliases: ['sate ayam', 'sate'], unit: 'tusuk', kcal: 40, protein: 3, grams: 15 },
  { id: 'tempe', name: 'Tempe goreng', aliases: ['tempe goreng', 'tempe bacem', 'tempe', 'tempeh'], unit: 'potong', kcal: 55, protein: 4.5, grams: 25, suapG: lauk },
  { id: 'tahu', name: 'Tahu', aliases: ['tahu goreng', 'tahu rebus', 'tahu'], unit: 'potong', kcal: 60, protein: 4, grams: 40, suapG: lauk },
  { id: 'sosis', name: 'Sosis', aliases: ['sosis'], unit: 'buah', kcal: 90, protein: 3, grams: 25, salty: true },
  { id: 'nugget', name: 'Nugget', aliases: ['nugget', 'naget'], unit: 'potong', kcal: 50, protein: 3, grams: 20, fried: true },

  // Sayur
  { id: 'tumis-sayur', name: 'Tumis sayur', aliases: ['tumis sayur', 'tumis kangkung', 'kangkung', 'capcay', 'cap cay', 'tumisan'], unit: 'porsi', kcal: 60, protein: 2, grams: 100, suapG: 10 },
  { id: 'sayur-bening', name: 'Sayur bening / sop', aliases: ['sayur bening', 'sayur sop', 'sop', 'sup', 'sayur asem', 'sayur asam', 'sayur'], unit: 'mangkok', kcal: 40, protein: 2, grams: 200, suapG: 10 },

  // Buah
  { id: 'pisang', name: 'Pisang', aliases: ['pisang'], unit: 'buah', kcal: 100, protein: 1, grams: 100 },
  { id: 'apel', name: 'Apel', aliases: ['apel'], unit: 'buah', kcal: 80, protein: 0.4, grams: 150 },
  { id: 'jeruk', name: 'Jeruk', aliases: ['jeruk'], unit: 'buah', kcal: 45, protein: 1, grams: 100 },
  { id: 'pepaya', name: 'Pepaya', aliases: ['pepaya'], unit: 'potong', kcal: 40, protein: 0.5, grams: 100 },
  { id: 'semangka', name: 'Semangka', aliases: ['semangka'], unit: 'potong', kcal: 30, protein: 0.5, grams: 100 },
  { id: 'alpukat', name: 'Alpukat', aliases: ['alpukat', 'avokad'], unit: 'buah', kcal: 230, protein: 3, grams: 150 },

  // Minuman & suplemen
  { id: 'whey', name: 'Whey VECTORLABS', aliases: ['whey protein', 'whey', 'wey', 'wei', 'way protein', 'susu protein bubuk', 'protein bubuk'], unit: 'saji (45 g)', kcal: WHEY.perServe.kcal, protein: WHEY.perServe.protein, grams: WHEY.serveGrams },
  { id: 'lmen', name: 'L-Men Protein 2GO', aliases: ['l men protein 2go', 'l men protein to go', 'l men', 'lmen', 'el men', 'elmen', 'elemen', 'elman', 'el man', 'protein 2go', 'protein to go'], unit: 'kotak 200 ml', kcal: 130, protein: 14, estimate: true },
  { id: 'susu', name: 'Susu UHT', aliases: ['susu uht', 'susu cokelat', 'susu coklat', 'susu sapi', 'susu'], unit: 'kotak 200 ml', kcal: 130, protein: 6.5 },
  { id: 'yogurt', name: 'Yoghurt', aliases: ['yoghurt', 'yogurt', 'yoghurt'], unit: 'cup', kcal: 90, protein: 4 },
  { id: 'kopi-susu', name: 'Kopi susu manis', aliases: ['kopi susu', 'es kopi', 'kopi'], unit: 'gelas', kcal: 200, protein: 4, sweet: true },
  { id: 'teh-manis', name: 'Teh manis', aliases: ['es teh manis', 'es teh', 'teh manis', 'teh'], unit: 'gelas', kcal: 90, protein: 0, sweet: true },
  { id: 'soda', name: 'Minuman bersoda / manis kemasan', aliases: ['soda', 'coca cola', 'cola', 'sprite', 'fanta', 'minuman manis', 'boba', 'milk tea'], unit: 'gelas/botol', kcal: 150, protein: 0, sweet: true },
  { id: 'air', name: 'Air putih', aliases: ['air putih', 'air mineral', 'air'], unit: 'gelas', kcal: 0, protein: 0, water: true },

  // Camilan
  { id: 'selai-kacang', name: 'Selai kacang', aliases: ['selai kacang', 'peanut butter'], unit: 'sdm', kcal: 80, protein: 2 },
  { id: 'kacang', name: 'Kacang tanah', aliases: ['kacang tanah', 'kacang'], unit: 'genggam 30 g', kcal: 170, protein: 7, grams: 30 },
  { id: 'gorengan', name: 'Gorengan (bakwan / tahu isi / risol)', aliases: ['gorengan', 'bakwan', 'tahu isi', 'risol', 'cireng', 'tempe mendoan', 'mendoan'], unit: 'biji', kcal: 135, protein: 3, fried: true },
  { id: 'pisang-goreng', name: 'Pisang goreng', aliases: ['pisang goreng'], unit: 'biji', kcal: 150, protein: 1.5, fried: true },
  { id: 'martabak-manis', name: 'Martabak manis', aliases: ['martabak manis', 'terang bulan'], unit: 'potong', kcal: 250, protein: 5, sweet: true, heavy: true },
  { id: 'martabak-telur', name: 'Martabak telur', aliases: ['martabak telur', 'martabak'], unit: 'potong', kcal: 200, protein: 7, fried: true, heavy: true },
  { id: 'donat', name: 'Donat', aliases: ['donat', 'donut'], unit: 'buah', kcal: 250, protein: 4, sweet: true, fried: true },
  { id: 'cokelat', name: 'Cokelat batang', aliases: ['cokelat', 'coklat', 'chocolate'], unit: 'batang 50 g', kcal: 260, protein: 3, sweet: true },
  { id: 'kerupuk', name: 'Kerupuk', aliases: ['kerupuk', 'krupuk', 'keripik', 'chiki'], unit: 'genggam', kcal: 60, protein: 0.5, fried: true },
  { id: 'burger', name: 'Burger', aliases: ['burger'], unit: 'buah', kcal: 300, protein: 14, heavy: true, salty: true },
  { id: 'pizza', name: 'Pizza', aliases: ['pizza'], unit: 'potong', kcal: 280, protein: 12, heavy: true, salty: true },
  { id: 'kebab', name: 'Kebab', aliases: ['kebab'], unit: 'buah', kcal: 350, protein: 14, heavy: true }
]

export const FOOD_BY_ID: Record<string, FoodDef> = Object.fromEntries(FOODS.map(f => [f.id, f]))
