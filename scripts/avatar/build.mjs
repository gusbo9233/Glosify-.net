// The app and the authoring preview share the browser engine build.
process.argv.push('--production');
await import('../../Glosify.Web/engines/build.mjs');
