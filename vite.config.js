import { defineConfig } from 'vite'

export default defineConfig({
  base: './',
  build: { target: 'es2022', chunkSizeWarningLimit: 850 },
  server: { watch: { ignored: ['**/.cache/**', '**/art/**', '**/screenshots/**'] } },
})
