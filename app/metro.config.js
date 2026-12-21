const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
// Permite incluir modelos TFLite como assets de la app.
config.resolver.assetExts.push('tflite');

module.exports = config;
