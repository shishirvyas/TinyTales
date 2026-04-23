import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        sand: "#f4efe8",
        ink: "#1a1f36",
        coral: "#ff6b4a",
        mint: "#4ec9b0",
      },
    },
  },
  plugins: [],
};

export default config;
