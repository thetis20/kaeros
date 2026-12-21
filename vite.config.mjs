import {defineConfig, transformWithOxc} from 'vite';
import react from '@vitejs/plugin-react';

const jsxInJs = {
    name: 'jsx-in-js',
    enforce: 'pre',
    async transform(code, id) {
        if (!/\/src\/.*\.js$/.test(id)) {
            return null;
        }
        return transformWithOxc(code, id, {lang: 'jsx', jsx: {runtime: 'automatic'}});
    },
};

export default defineConfig({
    base: './',
    plugins: [jsxInJs, react()],
    publicDir: 'public',
    build: {
        outDir: 'build',
        emptyOutDir: true,
        target: 'esnext',
        chunkSizeWarningLimit: 1000,
    },
    server: {
        port: 3000,
        strictPort: true,
    },
    optimizeDeps: {
        rolldownOptions: {
            moduleTypes: {'.js': 'jsx'},
        },
    },
    test: {
        environment: 'jsdom',
        globals: true,
        setupFiles: ['src/setupTests.js'],
        include: ['src/**/*.test.js'],
        css: false,
    },
});
