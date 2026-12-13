// Only these files are exposed by the loopback preview server.
const root = new URL('../../../', import.meta.url);
const output = new URL('output/likeness-avatar/', root);
const decoder = new URL('Glosify.Web/public/js/avatar/meshopt.worker.js', root);

export const routes = new Map([
    ['/', [new URL('viewer/index.html', output), 'text/html; charset=utf-8']],
    ['/preview.js', [new URL('viewer/preview.js', output), 'text/javascript']],
    ['/preview.js.LEGAL.txt', [new URL('viewer/preview.js.LEGAL.txt', output), 'text/plain']],
    ['/avatar.glb', [new URL('models/likeness.glb', output), 'model/gltf-binary']],
    ['/favicon.png', [new URL('Glosify.Api/wwwroot/images/favicon-32x32.png', root), 'image/png']],
    ['/images/library.jpg', [new URL('Glosify.Api/wwwroot/images/avatar/library.jpg', root), 'image/jpeg']],
    ['/js/avatar/meshopt.worker.js', [decoder, 'text/javascript']],
    ['/js/avatar/meshopt.worker.js.LEGAL.txt', [new URL(decoder.href + '.LEGAL.txt'), 'text/plain']],
]);
