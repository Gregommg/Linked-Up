const path = require('node:path');
const esbuild = require('esbuild');

const root = path.join(__dirname, '..');

esbuild.build({
  entryPoints: [path.join(root, 'scripts', 'native-push-entry.js')],
  bundle: true,
  platform: 'browser',
  format: 'iife',
  target: 'es2020',
  outfile: path.join(root, 'public', 'native-push.js')
}).catch(error => {
  console.error('Could not build the native notification bridge:', error.message);
  process.exitCode = 1;
});
