import type { Config } from 'tailwindcss'

// Tailwind v4: most config lives in globals.css @theme block.
// This file is kept for any plugin additions needed later.
const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  plugins: [],
}

export default config