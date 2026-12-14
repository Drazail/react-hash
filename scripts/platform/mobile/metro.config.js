const { getDefaultConfig } = require("expo/metro-config");
const config = getDefaultConfig(__dirname);
config.resolver.sourceExts = [...new Set([...config.resolver.sourceExts, "mjs", "cjs"])];
module.exports = config;
