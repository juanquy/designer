
import path from 'path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, '.', '');
    const apiKey = env.GEMINI_API_KEY || env.API_KEY || process.env.GEMINI_API_KEY || process.env.API_KEY || 'AIzaSyCh1GHE7vsgNgIH-fk44T2krH6k8CRAv9o';
    return {
      server: {
        port: 3000,
        host: '0.0.0.0',
        proxy: {
          '/api': {
            target: 'http://localhost:3001',
            changeOrigin: true,
          },
          '/ai': {
             target: 'http://localhost:8000',
             changeOrigin: true,
             rewrite: (path) => path.replace(/^\/ai/, ''),
          }
        }
      },
      plugins: [react()],
      define: {
        'process.env.API_KEY': JSON.stringify(apiKey),
        'process.env.GEMINI_API_KEY': JSON.stringify(apiKey),
        'process.env.VITE_API_URL': JSON.stringify(env.VITE_API_URL || process.env.VITE_API_URL || '')
      },
      resolve: {
        alias: {
          '@': path.resolve('.'),
        }
      },
      build: {
        // Increases the warning limit slightly to 1000kb (1MB) to be less noisy
        chunkSizeWarningLimit: 1000,
        rollupOptions: {
            output: {
                // Splits code into separate files for better caching and loading
                manualChunks: {
                    'react-vendor': ['react', 'react-dom'],
                    'ui-vendor': ['@heroicons/react'],
                    'ai-vendor': ['@google/genai']
                }
            }
        }
      }
    };
});
