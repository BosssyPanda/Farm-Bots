/**
 * Replaces Next's default PostCSS chain (M2.4): Tailwind 4 compiles
 * app/globals.css, which imports v1's legacy.css and the design system.
 */
const config = {
  plugins: {
    "@tailwindcss/postcss": {},
  },
};

export default config;
