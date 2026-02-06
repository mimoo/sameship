import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        space: {
          950: "#020408",
          900: "#0a0f1a",
          800: "#0f1629",
          700: "#1a2238",
        },
        cyber: {
          blue: "#00d9ff",
          cyan: "#00ffcc",
          purple: "#a855f7",
          orange: "#fb923c",
        },
        interface: {
          border: "rgba(0, 217, 255, 0.3)",
          glow: "rgba(0, 217, 255, 0.35)",
        },
      },
      fontFamily: {
        display: ["var(--font-display)", "system-ui"],
        body: ["var(--font-body)", "system-ui"],
        mono: ["var(--font-mono)", "monospace"],
      },
      borderRadius: {
        panel: "2px",
      },
      boxShadow: {
        glow: "0 0 26px rgba(0, 217, 255, 0.35)",
        "panel-glow": "0 28px 70px rgba(5, 8, 20, 0.45)",
      },
    },
  },
  plugins: [],
};

export default config;
