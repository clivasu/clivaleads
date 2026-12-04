import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["class"],
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./lib/**/*.{ts,tsx}",
  ],
  theme: {
    container: {
      center: true,
      padding: "2rem",
      screens: { "2xl": "1400px" },
    },
    extend: {
      colors: {
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
        },
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
        // Landing "pérola e menta": tons tirados do logo (menta #3ee0a0 → teal #0f8f8f).
        pearl: { 50: "#FCFDFC", 100: "#F5F8F7", 200: "#ECF2F0", 300: "#DEE8E4" },
        mint: { 50: "#EFFBF6", 100: "#DAF6EA", 200: "#B8EDD6", 300: "#8EE2C0", 400: "#5FD3A6", 500: "#34BE90", 600: "#1A9A79", 700: "#127A62" },
        lagoon: { 400: "#2AA9A2", 500: "#0F8F8F", 600: "#0C7676", 700: "#0A6364", 800: "#0A4C4D", 900: "#093A3B" },
        ink: { DEFAULT: "#0F2A29", soft: "#465B58", mute: "#5F716D" },
        silver: { 100: "#EEF2F1", 200: "#DCE4E1", 300: "#C3CFCB" },
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
      },
      fontFamily: {
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        tight: ["var(--font-tight)", "var(--font-sans)", "system-ui", "sans-serif"],
        accent: ["var(--font-accent)", "Georgia", "serif"],
        spec: ["var(--font-spec)", "ui-monospace", "monospace"],
      },
      keyframes: {
        "fade-in": {
          from: { opacity: "0", transform: "translateY(8px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
      },
      animation: {
        "fade-in": "fade-in 300ms ease-out",
      },
    },
  },
  plugins: [],
};

export default config;
