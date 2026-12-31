import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { offlinePlugin } from './offline-plugin.js'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), offlinePlugin()],
  test: {
    environment: 'jsdom',
    setupFiles: './tests/setup.js',
    include: ['tests/**/*.test.{js,jsx}'],
  },
})
