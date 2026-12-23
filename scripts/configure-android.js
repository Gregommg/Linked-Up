const fs = require('node:fs');
const path = require('node:path');

const manifestPath = path.join(__dirname, '..', 'android', 'app', 'src', 'main', 'AndroidManifest.xml');
if (!fs.existsSync(manifestPath)) {
  throw new Error('Android project was not generated. Run npx cap add android first.');
}

let manifest = fs.readFileSync(manifestPath, 'utf8');
const permissions = [
  'android.permission.RECORD_AUDIO',
  'android.permission.MODIFY_AUDIO_SETTINGS'
];

for (const permission of permissions) {
  if (manifest.includes(`android:name="${permission}"`)) continue;
  const declaration = `    <uses-permission android:name="${permission}" />`;
  if (manifest.includes('    <!-- Permissions -->')) {
    manifest = manifest.replace('    <!-- Permissions -->', `    <!-- Permissions -->\n${declaration}`);
  } else {
    manifest = manifest.replace('</manifest>', `${declaration}\n</manifest>`);
  }
}

fs.writeFileSync(manifestPath, manifest);
