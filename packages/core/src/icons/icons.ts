/** An icon: SVG markup, and whether it points somewhere (an arrow) and so is mirrored in right-to-left text. */
export interface KpIconDefinition {
  /** A whole `<svg>` document, or only the shapes of a 24×24 icon (they are wrapped in a 24×24 `<svg>`). */
  readonly svg: string;
  /** Mirror the icon in right-to-left text (arrows, chevrons pointing "back" or "forward"). Default `false`. */
  readonly mirror?: boolean;
}

/** Icons by name: SVG markup, or a definition with `mirror`. */
export type KpIconSet = Readonly<Record<string, string | KpIconDefinition>>;

/** A registered icon, ready for CSS. */
export interface KpRegisteredIcon {
  /** A CSS `url(...)` of the SVG as a data URL, for `mask-image` or `background-image`. */
  readonly url: string;
  readonly mirror: boolean;
}

const icons = new Map<string, KpRegisteredIcon>();
const registrations = new EventTarget();

/**
 * Registers icons used by `<span kp-icon="name">`. Registering a name again replaces it (an app's own icons
 * override a set registered earlier). Elements already showing an icon of the set update.
 *
 * ```ts
 * KetPsiUI.icons({
 *   bank: '<path d="M3 10h18L12 4 3 10zM5 10v8M19 10v8M9 10v8M15 10v8M3 20h18" fill="none" stroke="#000" stroke-width="2"/>',
 *   back: { svg: '<path d="m15 6-6 6 6 6" fill="none" stroke="#000" stroke-width="2"/>', mirror: true },
 * });
 * ```
 */
export function registerIcons(set: KpIconSet): void {
  for (const [name, entry] of Object.entries(set)) {
    const definition = typeof entry === 'string' ? { svg: entry } : entry;
    icons.set(name, { url: toCssUrl(definition.svg), mirror: definition.mirror === true });
  }
  registrations.dispatchEvent(new Event('register'));
}

/** The icon registered under `name`. */
export function getIcon(name: string): KpRegisteredIcon | undefined {
  return icons.get(name);
}

/** Calls `listener` after every `registerIcons`, until `signal` aborts. */
export function onIconsRegistered(listener: () => void, signal: AbortSignal): void {
  registrations.addEventListener('register', listener, { signal });
}

/** The SVG as a CSS `url("data:...")`. Shapes alone get a 24×24 `<svg>` around them. */
function toCssUrl(svg: string): string {
  let markup = svg.trim();
  if (!markup.startsWith('<svg')) markup = `<svg viewBox="0 0 24 24">${markup}</svg>`;
  // A data URL is an SVG document of its own, so it needs the namespace.
  if (!/^<svg[^>]*\sxmlns=/.test(markup)) markup = markup.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
  return `url("data:image/svg+xml,${encodeURIComponent(markup)}")`;
}
