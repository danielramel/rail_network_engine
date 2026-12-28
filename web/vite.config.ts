import { defineConfig } from 'vitest/config';
import { svelte } from '@sveltejs/vite-plugin-svelte';

export default defineConfig(({ command }) => ({
  // Production builds target the GitHub Pages project site at
  // https://<user>.github.io/timetable_simulator/. Dev/test keep the root base.
  base: command === 'build' ? '/timetable_simulator/' : '/',
  plugins: [svelte()],
  test: {
    environment: 'node',
    include: ['tests/**/*.{test,spec}.{ts,mjs}'],
  },
}));
