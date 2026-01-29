import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    allowedHosts: [
      'pseudozoogloeal-brilliantly-mattie.ngrok-free.dev', // 👈 your ngrok host
      '.ngrok-free.app', // 👈 optional: allow all ngrok URLs
      '.ngrok-free.dev', // 👈 optional: allow ngrok free dev URLs
    ],
    host: true, // allow external access
  },
})
