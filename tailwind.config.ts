import type { Config } from "tailwindcss";

export default {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: { sans: ["var(--font-sans)", "system-ui", "sans-serif"] },
      colors: {
        ink: { DEFAULT: "#1f2328", soft: "#57606a", faint: "#8c959f" },
        line: "#e6e4df",
        paper: "#fbfaf7",
        accent: { DEFAULT: "#2f5d50", soft: "#e3ece8" },
      },
    },
  },
  plugins: [],
} satisfies Config;
