import fs from 'node:fs';
import { defineConfig } from 'tsup';

// Une entrée par campagne présente dans data/ : « @osfarm/codes-pac/<année> ».
const annees = fs.readdirSync('data').filter((d) => /^\d{4}$/.test(d));
const entreesAnnees = Object.fromEntries(annees.map((a) => [`annees/${a}`, `src/generated/annee-${a}.ts`]));

export default defineConfig([
  {
    entry: { index: 'src/index.ts', ...entreesAnnees },
    format: ['esm', 'cjs'],
    dts: true,
    clean: false, // dist/ est vidé par scripts/build-data.mjs (qui y écrit dist/data)
    sourcemap: false,
    splitting: false, // chaque point d’entrée est autonome (nœud Code n8n, <script type="module">…)
    treeshake: true,
    target: 'es2020',
    platform: 'neutral',
    outDir: 'dist',
  },
  {
    entry: { cli: 'src/cli.ts' },
    format: ['esm'],
    platform: 'node',
    target: 'node18',
    outDir: 'dist',
    banner: { js: '#!/usr/bin/env node' },
    clean: false,
  },
]);
