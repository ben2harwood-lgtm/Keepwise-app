import { fileURLToPath } from "node:url";

/** @type {import('postcss-load-config').Config} */
const config = {
  plugins: {
    tailwindcss: {},
    autoprefixer: {},
    // Inside the apps only: text sizes follow the phone's text size. The web is unchanged (see the file).
    [fileURLToPath(new URL("./lib/postcss/app-text-size.cjs", import.meta.url))]: {},
  },
};

export default config;
