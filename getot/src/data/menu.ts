// Menu harian (brief program bagian 5). Total dihitung di kode, tidak di-hard-code.
export interface Food { name: string; kcal: number; protein: number }
export interface Meal { id: MealId; label: string; time: string; foods: Food[] }
export type MealId = 'breakfast' | 'snack' | 'lunch' | 'preworkout' | 'postworkout' | 'dinner'

export const MEALS: Record<MealId, Meal> = {
  breakfast: { id: 'breakfast', label: 'Sarapan', time: '07.00', foods: [
    { name: 'Nasi 150 g', kcal: 195, protein: 4 },
    { name: 'Telur dadar 2 butir', kcal: 190, protein: 13 },
    { name: 'Tempe goreng 2 potong', kcal: 110, protein: 9 },
    { name: 'Susu UHT 200 ml', kcal: 130, protein: 6.5 }
  ] },
  snack: { id: 'snack', label: 'Snack pagi', time: '10.30', foods: [
    { name: 'Roti tawar 2 lembar + selai kacang 1 sdm', kcal: 220, protein: 7 },
    { name: 'Pisang 1', kcal: 100, protein: 1 }
  ] },
  lunch: { id: 'lunch', label: 'Makan siang', time: '12.30', foods: [
    { name: 'Nasi 250 g', kcal: 325, protein: 6.5 },
    { name: 'Ayam dada 100 g', kcal: 165, protein: 25 },
    { name: 'Tumis sayur', kcal: 60, protein: 2 }
  ] },
  preworkout: { id: 'preworkout', label: 'Makan sebelum latihan', time: '16.00', foods: [
    { name: 'Pisang 2', kcal: 200, protein: 2 }
  ] },
  postworkout: { id: 'postworkout', label: 'Pasca-latihan', time: '18.30', foods: [
    { name: 'Pisang 1', kcal: 100, protein: 1 }
  ] },
  dinner: { id: 'dinner', label: 'Makan malam', time: '19.30', foods: [
    { name: 'Nasi 300 g', kcal: 390, protein: 8 },
    { name: 'Ikan nila/lele 100 g', kcal: 190, protein: 20 },
    { name: 'Sayur bening', kcal: 40, protein: 2 }
  ] }
}
