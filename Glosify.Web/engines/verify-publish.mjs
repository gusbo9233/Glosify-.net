import assert from 'node:assert/strict';
import { readFile, readdir, access, stat } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

assert.ok(process.argv[2], 'Usage: node verify-publish.mjs <published-api-directory>');
const api = resolve(process.argv[2]);
const web = fileURLToPath(new URL('../', import.meta.url));
const entries = JSON.parse(await readFile(new URL('./entries.json', import.meta.url), 'utf8'));

async function verifyFiles(root, files) {
    for (const path of files) {
        const info = await stat(resolve(root, path));
        assert.ok(info.isFile() && info.size > 0, 'Missing or empty runtime file ' + path);
    }
}
await verifyFiles(api, [
    'Glosify.Api.dll', 'appsettings.json', 'Glosify.Api.staticwebassets.endpoints.json',
    'wwwroot/favicon.ico', 'wwwroot/lib/pdfjs/pdf.min.mjs', 'wwwroot/lib/pdfjs/pdf.worker.min.mjs',
    'wwwroot/images/avatar/library.jpg', 'wwwroot/models/avatar/kwame-realistic.glb',
    'wwwroot/auth.css', 'wwwroot/auth.js',
]);
assert.ok((await readdir(resolve(api, 'wwwroot/samples'))).some(name => name.startsWith('starter-') && name.endsWith('.pdf')),
    'Guest sample PDFs must be published');
for (const path of ['Frontend', 'Glosify.Web', 'node_modules', '.local-books', 'wwwroot/js', 'wwwroot/css']) {
    assert.equal(await access(resolve(api, path)).then(() => true, () => false), false,
        'Unexpected file in API publish directory ' + path);
}
await verifyFiles(web, [
    '.next/BUILD_ID', '.next/routes-manifest.json', '.next/server/app-paths-manifest.json',
    ...Object.keys(entries).filter(path => path.startsWith('avatar/')).map(path => 'public/js/' + path),
    'public/js/avatar/scene.min.js.LEGAL.txt', 'public/js/avatar/meshopt.worker.js.LEGAL.txt',
]);
const assets = await readdir(resolve(web, 'public/js'), { recursive: true });
assert.equal(assets.some(path => /\.(?:map|ts)$/.test(path) || path.endsWith('.source.js')), false,
    'Only runtime assets belong in public/js');
console.log('Verified the API publish directory and the Next.js production build.');
