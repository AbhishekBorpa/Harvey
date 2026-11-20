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
        /* Document chip colors */
        "chip-pdf": "var(--chip-pdf)",
        "chip-doc": "var(--chip-doc)",
        "chip-xls": "var(--chip-xls)",
        /* Button hover states */
        "hover-dark": "var(--hover-dark)",
        "hover-ghost-bg": "var(--hover-ghost-bg)",
        "hover-ghost-border": "var(--hover-ghost-border)",
        "hover-card": "var(--hover-card)",
        "hover-tb": "var(--hover-tb)",
        sep: "var(--sep)",
        "chip-plain-bg": "var(--chip-plain-bg)",
        "divider-kv": "var(--divider-kv)",
        "avatar-bg": "var(--avatar-bg)",
        "avatar-text": "var(--avatar-text)",
        "green-pill-bg": "var(--green-pill-bg)",
        "green-pill-border": "var(--green-pill-border)",
        /* Connector rail theme */
        rail: "var(--rail)",
        "rail-icon": "var(--rail-icon)",
        muted: "var(--muted)",
        "muted2": "var(--muted2)",
        divider: "var(--divider)",
        page: "var(--page)",
        tile: "var(--tile)",
        "green-rail": "var(--green)",
      },
      fontFamily: {
        sans: ["var(--sans)"],
        serif: ["var(--serif)"],
      },
      /* The reference CSS writes every offset in px (7px, 9px, 14px, 17px…).
         Tailwind's default scale is rem-based, which renders those numbers 4x
         too large. Map the numeric utilities to px so `gap-7` means 7px. */
      spacing: Object.fromEntries(
        Array.from({ length: 65 }, (_, i) => [String(i), `${i}px`]),
      ),
      borderRadius: {
        4: "4px",
        5: "5px",
        6: "6px",
        7: "7px",
        8: "8px",
        10: "10px",
        11: "11px",
        12: "12px",
      },
    },
  },
  plugins: [],
};

export default config;
