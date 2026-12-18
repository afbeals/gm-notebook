const { MakerZIP } = require('@electron-forge/maker-zip');
const { WebpackPlugin } = require('@electron-forge/plugin-webpack');

module.exports = {
  packagerConfig: {
    asar: true,
  },
  makers: [new MakerZIP({}, ['darwin', 'linux', 'win32'])],
  plugins: [
    new WebpackPlugin({
      mainConfig: './webpack.main.cjs',
      // The dev server client imports Node modules unavailable in the sandboxed preload.
      devServer: { hot: false, client: false },
      devContentSecurityPolicy: [
        "default-src 'self'",
        "script-src 'self'",
        "style-src 'self' 'unsafe-inline'",
        "img-src 'self' gm-asset: data:",
        "connect-src 'self' ws://localhost:3000",
        "object-src 'none'",
        "base-uri 'none'",
      ].join('; '),
      renderer: {
        config: './webpack.renderer.cjs',
        entryPoints: [{
          name: 'main_window',
          html: './src/main/index.html',
          js: './src/renderer/index.tsx',
          preload: { js: './src/main/preload.ts' },
        }],
      },
    }),
  ],
};
