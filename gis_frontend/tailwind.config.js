/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      clipPath: {
        polygon: "polygon(0 0,100% 0,100% 100%,0 100%)",
        triangle: "polygon(50% 0,50% 0,100% 100%,0 100%)",
      },
    },
  },
  plugins: [],
}
