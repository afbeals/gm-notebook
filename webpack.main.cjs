module.exports = {
  entry: './src/main/index.ts',
  devtool: 'source-map',
  externals: { 'node:sqlite': 'commonjs node:sqlite' },
  module: {
    rules: [{ test: /\.tsx?$/, exclude: /node_modules/, use: { loader: 'ts-loader', options: { transpileOnly: true } } }],
  },
  resolve: { extensions: ['.ts', '.js', '.json'] },
};
