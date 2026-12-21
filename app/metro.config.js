const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
// Allows bundling TFLite models as app assets.
config.resolver.assetExts.push('tflite');

module.exports = config;
