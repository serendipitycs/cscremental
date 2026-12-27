import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
	// Relative asset links let one build work at a domain root and under any subpath.
	base: './',
	plugins: [react()],
});
