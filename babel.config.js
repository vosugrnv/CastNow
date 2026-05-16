module.exports = function (api) {
  api.cache(true);
  return {
    presets: ["babel-preset-expo"],
    plugins: [
      [
        "module-resolver",
        {
          alias: {
            "@": "./src",
            "@assets": "./assets",
          },
          extensions: [".ts", ".tsx", ".js", ".jsx", ".json", ".jpg", ".jpeg", ".png", ".webp", ".gif"],
        },
      ],
    ],
  };
};
