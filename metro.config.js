const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Allow Metro to resolve .sql files (required for Drizzle migrations)
config.resolver.sourceExts.push('sql');

module.exports = config;
