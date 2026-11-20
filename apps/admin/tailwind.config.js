/** @type {import('tailwindcss').Config} */
const config = {
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "../../packages/ui/src/**/*.{ts,tsx,css}",
  ],
  theme: {
    extend: {
      colors: {
        ink: "var(--ink)",
        ink2: "var(--ink2)",
        icon: "var(--icon)",
        meta: "var(--meta)",
        faint: "var(--faint)",
        line: "var(--line)",
        fill: "var(--fill)",
        card: "var(--card)",
        blue: "var(--blue)",
        green: "var(--green)",
        amber: "var(--amber)",
        red: "var(--red)",
        "green-pill-bg": "var(--green-pill-bg)",
        "green-pill-border": "var(--green-pill-border)",
        "hover-dark": "var(--hover-dark)",
        "hover-ghost-bg": "var(--hover-ghost-bg)",
        "hover-ghost-border": "var(--hover-ghost-border)",
        "hover-card": "var(--hover-card)",
        "hover-tb": "var(--hover-tb)",
      },
      fontFamily: {
        sans: ["var(--sans)"],
      },
      /* Reference CSS writes offsets in px; map numeric utilities to px. */
      spacing: Object.fromEntries(
        Array.from({ length: 65 }, (_, i) => [String(i), `${i}px`]),
      ),
      borderRadius: {
        4: "4px",
        5: "5px",
        6: "6px",
        8: "8px",
        10: "10px",
        12: "12px",
      },
      maxWidth: {
        console: "1320px",
      },
    },
  },
  plugins: [],
};

export default config;
