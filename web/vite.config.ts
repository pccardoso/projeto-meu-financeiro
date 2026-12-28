import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vite';
export default defineConfig({ plugins: [vue()], server: { host: true, proxy: { '/api': process.env.API ?? 'http://localhost:3000' } } });
