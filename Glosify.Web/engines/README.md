# Browser modules

The [React app](../README.md) owns page markup and navigation. These TypeScript
modules implement document rendering, text selection, speech and media behavior
that needs direct browser APIs. Preserve cancellation, storage keys, keyboard
access, account-scoped consent and usage reporting when making changes.

- Next.js imports the reader, speech, localization, globe and practice helpers
  from source through `@engines`. React mounts and disposes them as the active
  document or page changes.
- `entries.json` declares the separately loaded Speaking controller, WebGL
  scene, mesh decoder worker and audio capture worklet. `build.mjs` bundles them
  into ignored `../public/js` and checks the content fingerprint on subsequent
  builds. The scene and decoder include separate license files.
- `../src/app/avatar/layout.tsx` imports the scene styles and uses a separate
  root layout. Leaving Speaking unloads the scene and audio context.
- Earlier page adapters live in [test fixtures](../../Glosify.ClientTests/fixtures/).
  The module runner checks and compiles these together with the production
  modules into `Glosify.ClientTests/build`. Production builds have no access to
  the fixtures. Exercise React changes in Vitest and the Chromium journeys.

Run commands from this directory with Node.js 24.

```bash
npm ci
npm run lint
npm run typecheck
npm run build -- --production
npm run watch
```

The parent project's `predev` and `prebuild` scripts run the production asset
build automatically. Use the watcher in a separate terminal while editing
standalone modules. Refresh the browser to reload them. Run the production
asset build before publish verification.

For the module tests, install the locked dependencies in
`../../Glosify.ClientTests` and run `npm test` here. The test runner supplies
the VM modules flag and browser fakes. The avatar harness loads the compiled
conversation controller and explicitly provides its dependencies. The PDF.js
regression test uses the vendored library from the API web root.
