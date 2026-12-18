#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, '../package.json'), 'utf8'));
const pkgName = pkg.name;

const cwd = process.cwd();
const args = new Set(process.argv.slice(2));
const force = args.has('--force');

// Verify we are inside a project with package.json
const appPkgPath = path.join(cwd, 'package.json');
if (!fs.existsSync(appPkgPath)) {
  console.error('❌ No package.json found in the current directory. Run this inside your mini-app root.');
  process.exit(1);
}

const appPkg = JSON.parse(fs.readFileSync(appPkgPath, 'utf8'));
const svelteVer =
  appPkg.devDependencies?.svelte || appPkg.dependencies?.svelte || '^5.0.0';
const isSvelte4 = /^[\^~]?4\./.test(svelteVer.trim());

const files = [
  {
    path: 'src/hooks.server.js',
    content: `export { handle } from '${pkgName}/hooks.server';\n`
  },
  {
    path: 'src/routes/+layout.server.js',
    content: `export { load } from '${pkgName}/layout.server';\n`
  },
  {
    path: 'src/routes/api/auth/+server.js',
    content: `export { POST } from '${pkgName}/api/auth';\n`
  },
  {
    path: 'src/routes/api/payment/+server.js',
    content: `export { POST } from '${pkgName}/api/payment';\n`
  },
  {
    path: 'src/routes/api/payment/callback/+server.js',
    content: `export { GET, POST } from '${pkgName}/api/payment/callback';\n`
  },
  {
    path: 'src/routes/api/savings/+server.js',
    content: `export { POST } from '${pkgName}/api/savings';\n`
  },
  {
    path: 'src/routes/payment/redirect/+page.server.js',
    content: `export { load } from '${pkgName}/payment/redirect.server';\n`
  },
  {
    path: 'src/routes/redirect/+page.server.js',
    content: `export { load } from '${pkgName}/redirect.server';\n`
  },
  {
    path: 'src/routes/payment/redirect/+page.svelte',
    content: isSvelte4
      ? `<script>\n  import PaymentRedirectPage from '${pkgName}/PaymentRedirectPage.svelte';\n  export let data;\n</script>\n\n<PaymentRedirectPage {data} />\n`
      : `<script>\n  import PaymentRedirectPage from '${pkgName}/PaymentRedirectPage.svelte';\n  let { data } = $props();\n</script>\n\n<PaymentRedirectPage {data} />\n`
  },
  {
    path: '.env.example',
    content: `VITE_APIKEY=
VITE_AUTH_DOMAIN=
VITE_PROJECT_ID=
VITE_STORAGE_BUCKET=
VITE_MESSEGING_SENDER_ID=
VITE_APP_ID=
VITE_MEASUREMENT_ID=

CLIQ_BUSINESS_UID=
proxykey=
`
  }
];

let created = 0;
let skipped = 0;

for (const file of files) {
  const fullPath = path.join(cwd, file.path);
  const exists = fs.existsSync(fullPath);

  if (exists && !force) {
    console.log(`↷ skipped  ${file.path} (already exists — pass --force to overwrite)`);
    skipped++;
    continue;
  }

  fs.mkdirSync(path.dirname(fullPath), { recursive: true });
  fs.writeFileSync(fullPath, file.content, 'utf8');
  console.log(`✓ created  ${file.path}`);
  created++;
}

// Create .env from .env.example only if .env does not exist yet
const envPath = path.join(cwd, '.env');
if (!fs.existsSync(envPath)) {
  const exampleContent = files.find((f) => f.path === '.env.example').content;
  fs.writeFileSync(envPath, exampleContent, 'utf8');
  console.log('✓ created  .env (fill in your Firebase & Cliq keys)');
  created++;
} else {
  console.log('↷ skipped  .env (already exists)');
}

console.log(`\nDone! ${created} file(s) written, ${skipped} skipped.`);
console.log(`\nNext: make sure your Tailwind CSS includes:\n`);
console.log(`  @source "../../node_modules/${pkgName}";`);
console.log(`  @theme {`);
console.log(`    --color-ink: #16142e;`);
console.log(`    --color-ink-soft: #2b2850;`);
console.log(`    --color-brand: #ea580c;`);
console.log(`    --color-surface: #f6f6f8;`);
console.log(`    --color-line: #e6e6ea;`);
console.log(`  }\n`);