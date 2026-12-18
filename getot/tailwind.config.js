/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    colors: {
      transparent: 'transparent',
      current: 'currentColor',
      black: '#0A0A0A',
      ink: { 1: '#111111', 2: '#161616' },
      red: '#E10600',
      white: '#FFFFFF',
      mute: 'rgba(255,255,255,0.72)'
    },
    fontFamily: {
      display: ['Anton', 'Impact', 'sans-serif'],
      sans: ['Inter', 'system-ui', 'sans-serif']
    },
    extend: { borderRadius: { xl2: '22px' } }
  },
  plugins: []
}
