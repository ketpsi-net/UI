export interface KpRovingOptions {
  /** Which arrow keys move: left/right, up/down or both. Default `horizontal`. */
  readonly orientation?: 'horizontal' | 'vertical' | 'both';
  /** Right-to-left: ArrowLeft moves forward. Default: the document's direction. */
  readonly rtl?: boolean;
  /** Wrap from the last item to the first and back. Default `true`. */
  readonly loop?: boolean;
}

/**
 * The index an arrow/Home/End key moves to in a list of `count` items, or `null` when the key doesn't move.
 * `disabled(index)` items are skipped. Used for tabs, toolbars and menus (roving focus).
 */
export function nextRovingIndex(
  key: string,
  current: number,
  count: number,
  options: KpRovingOptions = {},
  disabled: (index: number) => boolean = () => false,
): number | null {
  const { orientation = 'horizontal', loop = true } = options;
  const rtl = options.rtl ?? document.dir === 'rtl';
  const horizontal = orientation !== 'vertical';
  const vertical = orientation !== 'horizontal';

  let step: number;
  let start = current;
  switch (key) {
    case 'ArrowRight':
      if (!horizontal) return null;
      step = rtl ? -1 : 1;
      break;
    case 'ArrowLeft':
      if (!horizontal) return null;
      step = rtl ? 1 : -1;
      break;
    case 'ArrowDown':
      if (!vertical) return null;
      step = 1;
      break;
    case 'ArrowUp':
      if (!vertical) return null;
      step = -1;
      break;
    case 'Home':
      step = 1;
      start = -1;
      break;
    case 'End':
      step = -1;
      start = count;
      break;
    default:
      return null;
  }

  let index = start;
  for (let tried = 0; tried < count; tried += 1) {
    index += step;
    if (index < 0 || index >= count) {
      if (!loop || key === 'Home' || key === 'End') return null;
      index = (index + count) % count;
    }
    if (!disabled(index)) return index;
  }
  return null;
}
