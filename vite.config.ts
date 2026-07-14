import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    // Puerto distinto al del inventario (3000) para poder correr ambos.
    port: 4000,
    host: '0.0.0.0',
  },
});
