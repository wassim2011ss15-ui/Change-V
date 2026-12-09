import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        ink: "#090d18",
        panel: "#111827",
        accent: "#5b8cff",
        cyan: "#36d5ce",
      },
    },
  },
  plugins: [],
};

export default config;
