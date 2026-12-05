import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }

          // Inject built JS/CSS asset URLs into dist/sw.js for full offline PWA precaching
          const swPath = path.resolve(distDir, 'sw.js');
          const builtAssetsDir = path.resolve(distDir, 'assets');
          if (fs.existsSync(swPath)) {
            const precacheList: string[] = [];
            if (fs.existsSync(builtAssetsDir)) {
              for (const file of fs.readdirSync(builtAssetsDir)) {
                if (/\.(js|css|woff2?|png|svg|ico)$/i.test(file)) {
                  precacheList.push(`/assets/${file}`);
                }
              }
            }
            let swContent = fs.readFileSync(swPath, 'utf-8');
            swContent = swContent.replace(
              '/*__PRECACHE_ASSETS__*/ []',
              JSON.stringify(precacheList)
            );
            swContent = swContent.replace(
              "const CACHE_VERSION = 'erapor-km-2025-1-v1';",
              `const CACHE_VERSION = 'erapor-km-2025-1-${Date.now()}';`
            );
            fs.writeFileSync(swPath, swContent, 'utf-8');
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
