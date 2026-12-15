/** @type {import('tailwindcss').Config} */
export default {
      content: ['./index.html', './src/**/*.{ts,tsx}', './public/legacy/**/*.js'],
      theme: {
        extend: {
          colors: {
            cwBlue: '#0066CC',
            cwBlueDark: '#004C99',
            cwBlueLight: '#E6F0FA',
            cwRed: '#E60000',
            cwRedDark: '#B80000',
            cwRedLight: '#FDE8E8',
            cwNavy: '#0F172A',
          },
          fontFamily: {
            sans: ['"Inter"', '"Noto Sans Khmer"', 'sans-serif'],
            display: ['"Plus Jakarta Sans"', '"Noto Sans Khmer"', 'sans-serif'],
          },
        },
      },
    };
