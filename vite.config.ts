import preact from '@preact/preset-vite'
import { defineConfig } from 'vite'

// Served from https://alexandergiles.github.io/christmas-2026/
export default defineConfig({
  base: '/christmas-2026/',
  plugins: [preact()],
  build: {
    target: 'es2022',
    sourcemap: false,
    // Firebase is most of the weight; keep it in its own long-cached chunk.
    chunkSizeWarningLimit: 700,
    rolldownOptions: {
      output: {
        advancedChunks: {
          groups: [{ name: 'firebase', test: /node_modules[\\/](@firebase|firebase)/ }],
        },
      },
    },
  },
})
