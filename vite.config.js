import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { fileURLToPath } from 'url';
var __dirname = fileURLToPath(new URL('.', import.meta.url));
export default defineConfig(function (_a) {
    var mode = _a.mode;
    var isProduction = mode === 'production';
    return {
        plugins: [react()],
        // Percorsi relativi obbligatori: Electron carica dist/index.html via file://
        // e con base '/' le asset reference assolute produrrebbero una schermata bianca.
        base: './',
        resolve: {
            alias: {
                '@': path.resolve(__dirname, './src'),
            },
        },
        // Anti-reverse engineering: nessuna sourcemap, identificatori e nomi
        // minificati/offuscati in produzione (Vite 8 usa Oxc per la minificazione).
        define: {
            __NC_BUILD_TIME__: JSON.stringify(Date.now()),
            __DEV__: JSON.stringify(!isProduction),
        },
        build: {
            sourcemap: false,
            minify: 'oxc',
            target: 'es2020',
            reportCompressedSize: false,
            chunkSizeWarningLimit: 1600,
            rollupOptions: {
                output: {
                    // Hash nei nomi: nessuna mappa stabile tra file e moduli.
                    entryFileNames: 'assets/app-[hash].js',
                    chunkFileNames: 'assets/chunk-[hash].js',
                    assetFileNames: 'assets/[name]-[hash][extname]',
                },
            },
        },
        server: {
            host: true,
            port: 5173,
            strictPort: true,
        },
    };
});
