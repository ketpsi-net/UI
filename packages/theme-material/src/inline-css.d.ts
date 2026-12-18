/** A CSS file imported as text (Vite's `?inline`; the build puts the text in the JavaScript). */
declare module '*.css?inline' {
  const css: string;
  export default css;
}
