const tar = require('tar');

// Capacitor 6 expects a default export, while patched tar releases expose named exports.
tar.default ||= tar;
require('@capacitor/cli/bin/capacitor');
