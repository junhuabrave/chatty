import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./lib/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // Warm, neutral, Claude-style palette
        paper: {
          DEFAULT: "#FAF9F6",
          soft: "#F3F1EC",
          sunk: "#EDEAE2",
        },
        ink: {
          DEFAULT: "#1F1E1C",
          soft: "#3B3A36",
          muted: "#6B6A64",
        },
        accent: {
          DEFAULT: "#C15F3C", // terracotta
          soft: "#E8B49E",
        },
        night: {
          DEFAULT: "#1A1916",
          soft: "#23221E",
          sunk: "#2C2A25",
        },
      },
      fontFamily: {
        sans: [
          "ui-sans-serif",
          "system-ui",
          "-apple-system",
          "Segoe UI",
          "Inter",
          "sans-serif",
        ],
        serif: ["ui-serif", "Georgia", "serif"],
        mono: ["ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
      },
      boxShadow: {
        soft: "0 1px 2px rgba(0,0,0,0.04), 0 8px 24px rgba(0,0,0,0.06)",
      },
      animation: {
        "fade-in": "fadeIn 240ms ease-out",
        "slide-up": "slideUp 260ms cubic-bezier(.2,.8,.2,1)",
        "caret-blink": "caretBlink 1s steps(1) infinite",
      },
      keyframes: {
        fadeIn: { "0%": { opacity: "0" }, "100%": { opacity: "1" } },
        slideUp: {
          "0%": { opacity: "0", transform: "translateY(6px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        caretBlink: { "50%": { opacity: "0" } },
      },
    },
  },
  plugins: [],
};

export default config;
