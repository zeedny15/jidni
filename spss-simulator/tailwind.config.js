/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        spss: {
          blue: '#1f5f9e', dark: '#163f6b', light: '#dbe8f5', pale: '#eef4fb',
          gray: '#f0f0f0', border: '#a9b4c2', grid: '#d4d4d4', head: '#e4e8ee', sel: '#c5dcf5', red: '#c0392b',
        },
      },
      fontFamily: { ui: ['"Segoe UI"', 'Tahoma', 'Arial', 'sans-serif'] },
    },
  },
  plugins: [],
};
