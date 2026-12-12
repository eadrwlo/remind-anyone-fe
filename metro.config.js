const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

const existingBlockList = config.resolver.blockList
  ? Array.isArray(config.resolver.blockList)
    ? config.resolver.blockList
    : [config.resolver.blockList]
  : [];

const escapedRoot = __dirname
  .replace(/\\/g, '/')
  .replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

config.resolver.blockList = [
  ...existingBlockList,
  /[\\/]android[\\/](?:app[\\/])?build(?:[\\/]|$)/,
  /[\\/]\.cxx(?:[\\/]|$)/,
  /[\\/]\.gradle(?:[\\/]|$)/,
  new RegExp(`^${escapedRoot}[\\/]dist(?:[\\/]|$)`),
];

module.exports = config;
