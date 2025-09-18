// config-overrides.js
const webpack = require('webpack');

module.exports = function override(config) {
  // 1) Node コアの代替（fallback）
  config.resolve = config.resolve || {};
  config.resolve.fallback = {
    ...(config.resolve.fallback || {}),

    // よく参照されるモジュールのブラウザ実装
    util: require.resolve('util/'),
    url: require.resolve('url/'),
    stream: require.resolve('stream-browserify'),
    buffer: require.resolve('buffer/'),
    assert: require.resolve('assert/'),
    crypto: require.resolve('crypto-browserify'),
    os: require.resolve('os-browserify/browser'),
    path: require.resolve('path-browserify'),
    http: require.resolve('stream-http'),
    https: require.resolve('https-browserify'),

    // ブラウザで不可能なものは false（参照が来ても空にする）
    fs: false,
    net: false,
    tls: false,
    child_process: false,
    vm: false,
    zlib: false
  };

  // 2) process / Buffer の自動提供
  config.plugins = (config.plugins || []).concat([
    new webpack.ProvidePlugin({
      process: 'process/browser',
      Buffer: ['buffer', 'Buffer']
    })
  ]);

  return config;
};
