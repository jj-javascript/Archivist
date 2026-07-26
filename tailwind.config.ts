import type { Config } from 'tailwindcss'

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        primary: '#C4826B',
        secondary: '#E8DED1',
        accent: '#D4C4B4',
        cream: '#FAF7F2',
        'sand-light': '#FFFCF8',
        clay: '#D4C9BA',
        'clay-light': '#E8E0D4',
        earth: '#5A4A3A',
        loam: '#4A3A2A',
        bark: '#6B5245',
        umber: '#6B5A4A',
        muted: '#A89888',
      },
    },
  },
  plugins: [],
}
export default config
