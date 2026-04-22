import { build } from 'esbuild';

await build({
  entryPoints: ['backend/server.js'],
  bundle: true,
  outfile: 'backend/server.bundle.cjs',
  platform: 'node',
  target: 'node20',
  format: 'cjs',
  external: ['sql.js'],
  // import.meta.url is not available in CJS; inject a CJS-compatible substitute
  // so that all fileURLToPath(import.meta.url) calls resolve to the bundle's path.
  banner: {
    js: "const __importMetaUrl = require('url').pathToFileURL(__filename).href;",
  },
  define: {
    'import.meta.url': '__importMetaUrl',
  },
});

console.log('✅ Backend bundled → backend/server.bundle.cjs');
