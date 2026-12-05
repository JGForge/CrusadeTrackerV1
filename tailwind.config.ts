import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        ash: {
          950: "#0b0c0e",
          900: "#121418",
          800: "#1a1d24",
          700: "#262b36",
        },
        gatebreaker: "#d97706",
        marauder: "#10b981",
        desecrator: "#e11d48",
      },
    },
  },
  plugins: [],
};
export default config;
