import { defineConfig } from 'vite'; import fs from 'node:fs';
const { version } = JSON.parse(fs.readFileSync(new URL('./package.json', import.meta.url), 'utf8'));
export default defineConfig({ base: './', define: { __VERSION__: JSON.stringify(version), __HAS4K__: String(fs.existsSync(new URL('./public/assets/sky/sky_4k.hdr', import.meta.url))) }, worker: { format: 'es' }, build: { target: 'es2022', chunkSizeWarningLimit: 6000, copyPublicDir: true }, server: { port: 8138, strictPort: true }, optimizeDeps: { exclude: ['@dimforge/rapier3d-compat'] } });
