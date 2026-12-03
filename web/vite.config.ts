import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// 운영 주소가 https://home.goldenmine.kr/it_jari/ 라서 개발 서버도 같은 경로로 띄워요.
//   npm run dev → http://localhost:5173/it_jari/   (API 는 /it_jari/api → 127.0.0.1:8787)
const API_TARGET = process.env.API_TARGET ?? 'http://127.0.0.1:8787';

export default defineConfig({
  base: '/it_jari/',
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { '@shared': fileURLToPath(new URL('../shared', import.meta.url)) },
  },
  server: {
    host: true,
    fs: { allow: ['..'] }, // ../shared
    proxy: {
      '/it_jari/api': {
        target: API_TARGET,
        changeOrigin: true,
        rewrite: (p) => p.replace(/^\/it_jari/, ''),
      },
    },
  },
  // Recharts 때문에 번들이 커요.
  build: { chunkSizeWarningLimit: 900 },
});
