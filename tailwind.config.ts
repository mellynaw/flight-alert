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
        mesa: "#efc154",
        tinta: "#381a0d",
        folha: "#fbf9f5",
        rosa: "#ffb0bd",
        azul: "#234a9a",
      },
      fontFamily: { sans: ["var(--font-gabarito)", "system-ui", "sans-serif"] },
      minHeight: { 11: "2.75rem" },
    },
  },
  plugins: [],
};

export default config;
