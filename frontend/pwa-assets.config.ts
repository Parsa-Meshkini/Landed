import { defineConfig, minimal2023Preset } from '@vite-pwa/assets-generator/config'

// One source SVG -> favicon.ico, 64/192/512 PNGs, maskable 512, and the 180px Apple touch icon.
// Transparent corners (maskable + Apple) are filled with the brand navy so no white box shows.
const navy = '#0E1B2C'

export default defineConfig({
  headLinkOptions: { preset: '2023' },
  preset: {
    ...minimal2023Preset,
    maskable: { ...minimal2023Preset.maskable, resizeOptions: { background: navy } },
    apple: { ...minimal2023Preset.apple, resizeOptions: { background: navy } },
  },
  images: ['public/icon.svg'],
})
