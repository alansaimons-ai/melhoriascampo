import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Alvos amplos: Safari/iOS 13+, Chrome/Android 80+, Firefox 78+, Edge 88+
export default defineConfig({
  plugins: [react()],
  build: {
    target: ['es2019', 'safari13', 'ios13', 'chrome80', 'firefox78', 'edge88'],
    cssTarget: ['safari13', 'ios13', 'chrome80', 'firefox78', 'edge88'],
  },
})
