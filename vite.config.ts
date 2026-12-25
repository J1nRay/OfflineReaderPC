import { defineConfig } from 'vite';
import fs from 'node:fs';
import path from 'node:path';
import electron from 'vite-plugin-electron/simple';
import vue from '@vitejs/plugin-vue';

// https://vitejs.dev/config/
export default defineConfig({
  css: {
    preprocessorOptions: {
      scss: {
        api: 'modern'
      }
    }
  },
  plugins: [
    vue(),
    electron({
      main: {
        entry: 'electron/main.ts',
        vite: { define: { READER_PUBLIC_KEY: JSON.stringify(process.env.READER_PUBLIC_KEY || (fs.existsSync('update-public.pem') ? fs.readFileSync('update-public.pem','utf8') : '')) } }
      },
      preload: {
        input: path.join(__dirname, 'electron/preload.ts')
      },
      renderer: {}
    })
  ]
});
