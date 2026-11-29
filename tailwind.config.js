/** @type {import('tailwindcss').Config} */
export default {
    content: [
        "./index.html",
        "./src/**/*.{js,ts,jsx,tsx}",
        "./components/**/*.{js,ts,jsx,tsx}",
    ],
    theme: {
        extend: {
            colors: {
                primary: 'var(--color-primary)',
                'primary-light': 'var(--color-primary-light)',
                'primary-dark': 'var(--color-primary-dark)',
                // Hex brand scale (supports opacity modifiers like bg-brand/10) — used by the admin UI kit
                brand: {
                    DEFAULT: '#084C3E',
                    dark: '#052D24',
                    mint: '#13DEB9',
                    50: '#EEF6F3',
                    100: '#D6EBE3',
                    200: '#AED6C7',
                },
                secondary: 'var(--color-secondary)',
                'secondary-light': 'var(--color-secondary-light)',
                warm: 'var(--color-warm)',
                accent: 'var(--color-accent)',
                canvas: '#F4F7FB',
                card: 'var(--color-card)',
                'card-border': '#EAEFF4',
                input: 'var(--color-input)',
                'input-focus': 'var(--color-input-focus)',
                error: 'var(--color-error)',
                'text-body': 'var(--color-text-body)',
                'text-muted': 'var(--color-text-muted)',
                
                // Modern React Dashboard Palette (Flexy Inspired)
                cyan: {
                    50: '#E8F7F9',
                    100: '#C7EDF2',
                    400: '#22D3EE',
                    500: '#03C9D7',
                    600: '#00A1AD',
                },
                coral: {
                    50: '#FEF2EE',
                    100: '#FDE4DC',
                    400: '#FB7185',
                    500: '#FA896B',
                    600: '#E06B4C',
                },
                indigo: {
                    50: '#F0F5FF',
                    100: '#DBE7FE',
                    400: '#818CF8',
                    500: '#5D87FF',
                    600: '#4069E5',
                },
                mint: {
                    50: '#EDFCF7',
                    100: '#D5F9EE',
                    400: '#34D399',
                    500: '#13DEB9',
                    600: '#0EB899',
                },
                amber: {
                    50: '#FEF8EE',
                    100: '#FDEED4',
                    400: '#FBBF24',
                    500: '#FFAE1F',
                    600: '#D98F0D',
                }
            },
            borderColor: {
                card: 'var(--color-card-border, #EAEFF4)',
                input: 'var(--color-input)',
                'input-focus': 'var(--color-input-focus)',
            },
            boxShadow: {
                card: '0 4px 20px -2px rgba(0, 0, 0, 0.05), 0 2px 6px -1px rgba(0, 0, 0, 0.02)',
                'card-hover': '0 10px 25px -3px rgba(0, 0, 0, 0.08), 0 4px 10px -2px rgba(0, 0, 0, 0.03)',
                widget: '0 8px 24px rgba(149, 157, 165, 0.1)',
            },
            borderRadius: {
                card: '1rem',
                '2xl': '1rem',
                '3xl': '1.5rem',
            },
            ringColor: {
                primary: 'var(--color-primary)',
            },
            fontFamily: {
                sans: ['Inter', 'Plus Jakarta Sans', 'system-ui', 'sans-serif'],
                heading: ['Plus Jakarta Sans', 'Inter', 'system-ui', 'sans-serif'],
            },
            // ── Global font scale — all Tailwind text-* classes reduced ~15%
            // so text-6xl (3.75rem) → 3.0rem, text-5xl (3rem) → 2.4rem, etc.
            fontSize: {
                xs:   ['0.68rem',  { lineHeight: '1rem' }],
                sm:   ['0.78rem',  { lineHeight: '1.2rem' }],
                base: ['0.875rem', { lineHeight: '1.5rem' }],
                lg:   ['0.95rem',  { lineHeight: '1.6rem' }],
                xl:   ['1.05rem',  { lineHeight: '1.65rem' }],
                '2xl':['1.3rem',   { lineHeight: '1.75rem' }],
                '3xl':['1.6rem',   { lineHeight: '2rem' }],
                '4xl':['1.9rem',   { lineHeight: '2.2rem' }],
                '5xl':['2.3rem',   { lineHeight: '1.1' }],
                '6xl':['2.8rem',   { lineHeight: '1.05' }],
                '7xl':['3.3rem',   { lineHeight: '1' }],
                '8xl':['4rem',     { lineHeight: '1' }],
                '9xl':['5rem',     { lineHeight: '1' }],
            },
        },
    },
    plugins: [],
}

