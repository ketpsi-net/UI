import { KpBehavior, onLocaleChange } from '@ketpsi-net/ui-core';

const SVG = 'http://www.w3.org/2000/svg';

/**
 * `<span kp-sparkline values="3,5,4,8">`: the shape of a trend in a line as wide as its host, for a stat tile. No axes
 * and no values: the tile's figure carries the number, so it is hidden from screen readers. Values from the `values`
 * attribute (numbers separated by commas) or the `values` property; time runs in the reading direction.
 */
export class KpSparkline extends KpBehavior {
  static readonly attribute = 'kp-sparkline';
  static readonly observedAttributes = ['values', 'color'];

  #values: number[] = [];

  get values(): readonly number[] {
    return this.#values;
  }

  set values(values: readonly number[]) {
    this.#values = values.filter(value => Number.isFinite(value));
    this.#draw();
  }

  override connected(): void {
    this.host.setAttribute('aria-hidden', 'true');
    this.#read();
    // Time runs in the reading direction, which a new locale may change right after it is set.
    onLocaleChange(() => queueMicrotask(() => this.#draw()), this.signal);
  }

  override attributeChanged(name: string): void {
    if (name === 'values') this.#read();
    else this.#draw();
  }

  #read(): void {
    const text = this.host.getAttribute('values');
    if (text === null) return this.#draw();
    this.values = text
      .split(',')
      .map(part => part.trim())
      .filter(Boolean)
      .map(Number);
  }

  /** A 100×32 view box stretched to the host (`preserveAspectRatio="none"`), with a stroke that doesn't scale. */
  #draw(): void {
    const values = this.#values;
    if (values.length < 2) {
      this.host.replaceChildren();
      return;
    }
    const width = 100;
    const height = 32;
    const min = Math.min(...values);
    const max = Math.max(...values);
    const rtl = getComputedStyle(this.host).direction === 'rtl';
    const x = (index: number) => {
      const along = (index / (values.length - 1)) * width;
      return rtl ? width - along : along;
    };
    const y = (value: number) => height - 3 - ((value - min) / (max - min || 1)) * (height - 6);
    const svg = document.createElementNS(SVG, 'svg');
    svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
    svg.setAttribute('preserveAspectRatio', 'none');
    const path = document.createElementNS(SVG, 'path');
    path.setAttribute('d', values.map((value, index) => `${index ? 'L' : 'M'}${x(index)},${y(value)}`).join(''));
    const color = this.host.getAttribute('color');
    if (color) path.style.stroke = color;
    svg.append(path);
    this.host.replaceChildren(svg);
  }
}
