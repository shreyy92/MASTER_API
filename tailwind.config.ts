import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/features/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Inter Tight"', "ui-sans-serif", "system-ui", "sans-serif"],
        mono: ['"JetBrains Mono"', "ui-monospace", "SFMono-Regular", "monospace"],
      },
      colors: {
        bg: {
          primary: "#0E0E0E",
          secondary: "#151515",
          elevated: "#1D1D1D",
        },
        accent: {
          blue: "#2F6BFF",
          violet: "#5A4CF5",
          purple: "#5227FF",
        },
      },
    },
  },
  plugins: [],
};

export default config;
