export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        primary: {
          50: '#fafafa',
          100: '#f4f4f5',
          200: '#e4e4e7',
          300: '#d4d4d8',
          400: '#a1a1aa',
          500: '#71717a',
          600: '#52525b',
          700: '#3f3f46',
          800: '#27272a',
          900: '#18181b',
        },
        // Linear.app inspired dark theme colors
        dark: {
          bg: '#0a0a0b',
          card: '#111113',
          elevated: '#18181b',
          border: '#27272a',
          hover: '#1f1f23',
          muted: '#71717a',
          text: '#fafafa',
          'text-secondary': '#a1a1aa',
        }
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        'glow': '0 0 20px rgba(113, 113, 122, 0.15)',
        'glow-sm': '0 0 10px rgba(113, 113, 122, 0.1)',
      }
    },
  },
  plugins: [],
};
