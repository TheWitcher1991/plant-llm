const config = {
  plugins: { tailwindcss: {} },
  tailwindcss: {
    darkMode: 'class',
    plugins: [require('tailwindcss-animate')],
  }
}
module.exports = config