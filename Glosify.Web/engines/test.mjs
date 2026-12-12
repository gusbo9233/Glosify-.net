import { spawnSync } from 'node:child_process';
import { globSync } from 'node:fs';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { extname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = fileURLToPath(new URL('.', import.meta.url));
const tests = resolve(root, '../../Glosify.ClientTests');
const fixtures = resolve(tests, 'fixtures');
const outdir = resolve(tests, 'build');

function run(...args) {
    const result = spawnSync(process.execPath, args, { cwd: tests, stdio: 'inherit' });
    if (result.error) throw result.error;
    if (result.status !== 0) process.exit(result.status ?? 1);
}

run(resolve(root, 'node_modules/typescript/bin/tsc'), '--project', fixtures);
run(resolve(root, 'node_modules/eslint/bin/eslint.js'), '--config', resolve(root, 'eslint.config.mjs'), 'fixtures');

// Match the fixtures' TypeScript rootDirs. They exercise the same underlying
// modules as React without giving production modules access to test adapters.
const entryPoints = {};
for (const cwd of [root, fixtures]) {
    for (const path of globSync('**/*.ts', { cwd, exclude: ['node_modules/**', '**/*.d.ts'] })) {
        const name = path.slice(0, -3);
        if (Object.hasOwn(entryPoints, name)) throw new Error('Test fixture shadows a browser module: ' + path);
        entryPoints[name] = resolve(cwd, path);
    }
}
await rm(outdir, { recursive: true, force: true });
await mkdir(outdir, { recursive: true });
await writeFile(resolve(outdir, 'package.json'), '{"type":"module"}\n');
const common = { absWorkingDir: root, target: 'es2022', logLevel: 'warning' };
await build({
    ...common, entryPoints, outdir, format: 'esm', bundle: true, packages: 'external', external: ['/lib/*', '/js/*'],
    plugins: [{
        // Node's native ESM loader requires the corresponding emitted .js filename.
        name: 'node-test-imports',
        setup(builder) {
            builder.onResolve({ filter: /^\.\.?\// }, ({ path }) =>
                ({ path: extname(path) ? path : path + '.js', external: true }));
        },
    }],
});
// The conversation lifecycle harness supplies dependencies through require.
await build({ ...common, entryPoints: ['avatar/avatar.ts'], outfile: resolve(outdir, 'avatar/avatar.cjs'), format: 'cjs' });
for (const name of ['anki/anki', 'quiz/flashcard-quiz', 'quiz/quiz-settings', 'quiz/typing-quiz', 'shared/tts']) {
    await build({ ...common, entryPoints: [resolve(outdir, name + '.js')], outfile: resolve(outdir, name + '.bundle.js'),
        bundle: true, format: 'iife' });
}
run('--experimental-vm-modules', '--test');
