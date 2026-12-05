import { mkdirSync } from 'node:fs';
import { defineConfig } from 'vite';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { env } from 'node:process';

const webDirectory = dirname(fileURLToPath(import.meta.url));
const cacheDirectory = env.LOCALAPPDATA
  ? resolve(env.LOCALAPPDATA, 'SmartExpenseTracker', 'vite-cache')
  : resolve(webDirectory, 'node_modules', '.vite');
mkdirSync(cacheDirectory, { recursive: true });

export default defineConfig({
  cacheDir: cacheDirectory,
});
