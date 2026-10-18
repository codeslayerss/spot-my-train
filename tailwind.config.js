// Colour-opacity modifiers (`border-white/12`) resolve against `theme.opacity`,
// whose default scale skips most integers. Widen it to every percent so the
// palette can be tuned in 1 % steps.
const opacity = Object.fromEntries(
  Array.from({ length: 101 }, (_, i) => [String(i), String(i / 100)])
)

/**
 * SPOT MY TRAIN — midnight system.
 *
 * The site used to be a light, warm-concrete build. It is now midnight dark.
 * Rather than rewrite the class names on every one of ~200 surfaces, the token
 * VALUES are inverted here and the names are left alone:
 *
 *   canvas-*  page grounds        light concrete  →  midnight slate
 *   ink-*     type and hairlines  dark on light   →  light on dark
 *             (ink-900 is still "strongest type colour"; it is now near-white)
 *   burgundy-*  the accent ramp   espresso→vermilion → deep→bright signal amber
 *
 * That keeps `text-ink-900 on bg-canvas` reading as maximum contrast in both
 * directions, so every page flips together and nothing has to be hunted down.
 *
 * Solid #000000 and solid #FFFFFF. No accent hue at all: hierarchy comes from
 * contrast, weight and space, which is the harder and quieter way to do it.
 * The only colour left in the system is alert red, and only because an
 * emergency control must not look like an ordinary one.
 */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      opacity,
      borderRadius: {
        none: '0px',
        sm: '8px',
        DEFAULT: '10px',
        md: '12px',
        lg: '14px',
        xl: '18px',
        '2xl': '22px',
        '3xl': '28px',
        full: '9999px',
      },
      colors: {
        // There is no accent colour. `burgundy` is kept as a name only because
        // ~200 existing classes reference it; it is now a white→grey ramp, so
        // "the accent" resolves to white and the palette stays two values.
        // Emphasis is carried by weight, scale and contrast instead of by hue —
        // which is what makes the layout do the work.
        burgundy: {
          50: '#FFFFFF',
          100: '#FFFFFF',
          200: '#FFFFFF',
          300: '#FFFFFF',
          400: '#FFFFFF',
          500: '#FFFFFF',
          600: '#E6E6E6',
          700: '#999999',
          800: '#4D4D4D',
          900: '#1A1A1A',
        },
        // Solid black grounds. No off-blacks anywhere: the absolute contrast
        // is the design, and softening it to #0A0A0A quietly undoes it.
        canvas: {
          DEFAULT: '#000000',
          alt: '#000000',
          deep: '#000000',
          veil: '#0A0A0A', // the single lifted surface, for dense data panels
        },
        // Type + hairlines. 900 = pure white, 200 = faintest rule.
        ink: {
          900: '#FFFFFF',
          800: '#EDEDED',
          700: '#CFCFCF',
          600: '#A3A3A3',
          500: '#7A7A7A',
          400: '#5C5C5C',
          300: '#404040',
          200: '#282828',
        },
        saffron: { DEFAULT: '#FFFFFF', 400: '#FFFFFF', 600: '#E6E6E6' },
        // Status stays legible but is deliberately near-monochrome: on a live
        // train product "on time" and "delayed" are information, not styling,
        // so they keep a trace of hue and nothing else on the page does.
        emerald: {
          200: '#E8E8E8', 300: '#D6D6D6', 400: '#C4C4C4',
          500: '#A8A8A8', 600: '#8A8A8A', 700: '#6B6B6B',
        },
        sky: { 200: '#E0E0E0', 300: '#C2C2C2', 400: '#A3A3A3', 500: '#858585' },
        // The one exception. An emergency control that looks like every other
        // control is a safety problem, so alert red survives the palette.
        crimson: '#FF3B30',
        navy: { DEFAULT: '#0A0A0A', 400: '#404040' },
      },
      // Three faces, three jobs — the @font-face declarations and the global
      // element rules live in src/styles/fonts.css. These utilities exist so a
      // component can reach a ROLE (`font-display`) rather than a font name,
      // and so the whole site re-typesets by editing one file.
      //
      //   display / hero  font 1 · Moderniz     the display voice (h1, h2)
      //   heading         font 2 · Modern Age   structural (h3 … h6)
      //   sans            font 3 · Roboto       body, paragraphs, explanations
      //   mono            —        JetBrains Mono  times, platforms, the board
      fontFamily: {
        sans: ['Roboto', 'ui-sans-serif', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['Moderniz', '"Modern Age"', 'Roboto', 'ui-sans-serif', 'sans-serif'],
        heading: ['"Modern Age"', 'Roboto', 'ui-sans-serif', 'sans-serif'],
        hero: ['Moderniz', '"Modern Age"', 'Roboto', 'ui-sans-serif', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      boxShadow: {
        // On a dark ground a shadow reads as depth only if it is nearly black
        // and generous; a tinted one just looks like dirt.
        soft: '0 1px 0 0 rgba(255,255,255,0.04), 0 14px 34px -18px rgba(0,0,0,0.9)',
        lift: '0 1px 0 0 rgba(255,255,255,0.06), 0 30px 66px -28px rgba(0,0,0,0.95)',
        glow: '0 0 0 1px rgba(255,255,255,0.22), 0 20px 52px -20px rgba(255,255,255,0.18)',
      },
      keyframes: {
        float: { '0%,100%': { transform: 'translateY(0)' }, '50%': { transform: 'translateY(-8px)' } },
        pulseRing: { '0%': { transform: 'scale(0.6)', opacity: '0.85' }, '100%': { transform: 'scale(2.4)', opacity: '0' } },
        shimmer: { '0%': { backgroundPosition: '-200% 0' }, '100%': { backgroundPosition: '200% 0' } },
        marquee: { '0%': { transform: 'translateX(0)' }, '100%': { transform: 'translateX(-50%)' } },
        drift: {
          '0%,100%': { transform: 'translate3d(0,0,0) scale(1)' },
          '33%': { transform: 'translate3d(3%,-4%,0) scale(1.06)' },
          '66%': { transform: 'translate3d(-3%,3%,0) scale(0.97)' },
        },
      },
      animation: {
        float: 'float 6s ease-in-out infinite',
        pulseRing: 'pulseRing 2.2s cubic-bezier(0.2,0.8,0.2,1) infinite',
        shimmer: 'shimmer 2.6s linear infinite',
        marquee: 'marquee var(--marquee-duration, 42s) linear infinite',
        drift: 'drift 22s ease-in-out infinite',
      },
    },
  },
  plugins: [],
}
