/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        brand: {
          50: "#eef8f7",
          100: "#d6efec",
          200: "#b0dfda",
          300: "#7fc8c1",
          400: "#4ea9a2",
          500: "#2f8f89",
          600: "#24726f",
          700: "#1f5c5a",
          800: "#1d4a49",
          900: "#1b3f3e",
        },
        sand: "#faf8f5",
      },
      fontFamily: {
        sans: ["DM Sans", "system-ui", "sans-serif"],
        display: ["Fraunces", "Georgia", "serif"],
      },
      boxShadow: {
        soft: "0 8px 30px rgba(27, 63, 62, 0.08)",
      },
    },
  },
  plugins: [],
};
