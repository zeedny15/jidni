// VECTORLABS Master Whey — data label (dibaca dari foto kemasan oleh pengguna, lihat brief bagian 5)
export const WHEY = {
  product: 'VECTORLABS Master Whey (isolate + concentrate)',
  packGrams: 1400,
  serveGrams: 45,
  perServe: { kcal: 170, fat: 2, satFat: 1.5, cholesterolMg: 45, protein: 25, carb: 13, sugar: 4, sodiumMg: 110, bcaa: 5 },
  defaultWaterMl: 250,
  waterMinMl: 200,
  waterMaxMl: 300
}

export interface WheySettings {
  servings: 1 | 0.5
  waterMl: number
  scoopGrams: number | null
}

export const wheyGrams = (s: WheySettings) => WHEY.serveGrams * s.servings
export const wheyMacros = (s: WheySettings) => ({
  kcal: WHEY.perServe.kcal * s.servings,
  protein: WHEY.perServe.protein * s.servings
})
export const wheyScoops = (s: WheySettings): number | null =>
  s.scoopGrams && s.scoopGrams > 0 ? Math.round((wheyGrams(s) / s.scoopGrams) * 10) / 10 : null
