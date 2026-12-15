import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// eslint-disable-next-line no-restricted-exports -- Vite config files require a default export.
export default defineConfig({ plugins: [react()] });
