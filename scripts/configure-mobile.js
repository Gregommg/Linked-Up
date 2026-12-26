require('dotenv').config();

const fs = require('node:fs');
const path = require('node:path');

const backendUrl = process.env.BACKEND_URL;
if (!backendUrl) {
  throw new Error('Set BACKEND_URL to your deployed HTTPS game server origin.');
}

let parsedUrl;
try {
  parsedUrl = new URL(backendUrl);
} catch {
  throw new Error('BACKEND_URL must be a valid HTTPS URL.');
}
if (parsedUrl.protocol !== 'https:' || parsedUrl.username || parsedUrl.password
  || parsedUrl.pathname !== '/' || parsedUrl.search || parsedUrl.hash) {
  throw new Error('BACKEND_URL must be an HTTPS origin without credentials, path, query, or hash.');
}

const configPath = path.join(__dirname, '..', 'public', 'config.js');
fs.writeFileSync(configPath, `window.API_BASE = ${JSON.stringify(parsedUrl.origin)};\n`);
console.log(`Configured Android app for ${parsedUrl.origin}`);
