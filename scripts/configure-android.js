const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const appPath = path.join(root, 'android', 'app');
const manifestPath = path.join(appPath, 'src', 'main', 'AndroidManifest.xml');
if (!fs.existsSync(manifestPath)) {
  throw new Error('Android project was not generated. Run npm run cap -- add android first.');
}

const firebaseConfigPath = path.join(appPath, 'google-services.json');
if (!fs.existsSync(firebaseConfigPath)) {
  throw new Error('Firebase Android configuration is missing. Add android/app/google-services.json before building.');
}

let firebaseConfig;
try {
  firebaseConfig = JSON.parse(fs.readFileSync(firebaseConfigPath, 'utf8'));
} catch {
  throw new Error('android/app/google-services.json is not valid JSON.');
}
const capacitorConfig = JSON.parse(fs.readFileSync(path.join(root, 'capacitor.config.json'), 'utf8'));
const hasMatchingFirebaseApp = Array.isArray(firebaseConfig.client)
  && firebaseConfig.client.some(client =>
    client.client_info?.android_client_info?.package_name === capacitorConfig.appId);
if (!hasMatchingFirebaseApp) {
  throw new Error(`google-services.json must include an Android app for ${capacitorConfig.appId}.`);
}

let manifest = fs.readFileSync(manifestPath, 'utf8');
const permissions = [
  'android.permission.RECORD_AUDIO',
  'android.permission.MODIFY_AUDIO_SETTINGS',
  'android.permission.POST_NOTIFICATIONS'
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

const projectGradlePath = path.join(root, 'android', 'build.gradle');
let projectGradle = fs.readFileSync(projectGradlePath, 'utf8');
if (!projectGradle.includes("com.google.gms:google-services")) {
  const dependenciesBlock = /buildscript\s*\{[\s\S]*?\n\s*dependencies\s*\{/;
  if (!dependenciesBlock.test(projectGradle)) {
    throw new Error('Could not find the Android buildscript dependencies block for Google Services.');
  }
  projectGradle = projectGradle.replace(
    dependenciesBlock,
    block => `${block}\n        classpath 'com.google.gms:google-services:4.5.0'`
  );
  fs.writeFileSync(projectGradlePath, projectGradle);
}

const appGradlePath = path.join(appPath, 'build.gradle');
let appGradle = fs.readFileSync(appGradlePath, 'utf8');
if (!appGradle.includes('com.google.gms.google-services')) {
  const pluginsBlock = /plugins\s*\{[^}]*\}/s;
  if (pluginsBlock.test(appGradle)) {
    appGradle = appGradle.replace(pluginsBlock, block =>
      block.replace(/\}\s*$/, "    id 'com.google.gms.google-services'\n}")
    );
  } else {
    const applicationPlugin = /^(\s*apply plugin: ['"]com\.android\.application['"]\s*)$/m;
    if (!applicationPlugin.test(appGradle)) {
      throw new Error('Could not find the Android application plugin to enable Google Services.');
    }
    appGradle = appGradle.replace(applicationPlugin, "$1\napply plugin: 'com.google.gms.google-services'");
  }
  fs.writeFileSync(appGradlePath, appGradle);
}
