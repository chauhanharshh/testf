import { defineConfig } from 'vite'
import path from 'path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [
    // The React and Tailwind plugins are both required for Make, even if
    // Tailwind is not being actively used – do not remove them
    react(),
    tailwindcss(),
  ],
  // base './' is REQUIRED for Electron: built assets must use relative paths
  // so they resolve correctly when loaded via file:// protocol
  base: process.env.VERCEL ? '/' : './',
  resolve: {
    alias: {
      // Alias @ to the src directory
      '@': path.resolve(__dirname, './src'),
    },
  },

  // File types to support raw imports. Never add .css, .tsx, or .ts files to this.
  assetsInclude: ['**/*.svg', '**/*.csv'],
  build: {
    target: 'esnext'
  },
  server: {
    proxy: {
      '/api': {
        target: 'https://187.127.141.56',
        changeOrigin: true,
        secure: false,  // allow self-signed cert on VPS
      },
    },
  },
})
