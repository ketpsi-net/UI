/** Where a floating element sits relative to its anchor. `start`/`end` follow the anchor's text direction. */
export type KpPlacement = 'top' | 'bottom' | 'start' | 'end';

export interface KpPlaceOptions {
  /** Preferred side; flipped to the opposite side when it doesn't fit there. Default `bottom`. */
  readonly placement?: KpPlacement;
  /** `start` / `end`: line up with the anchor's start or end edge. `center`: center on the anchor. Default `start`. */
  readonly align?: 'start' | 'center' | 'end';
  /** Gap to the anchor in pixels. Default 4. */
  readonly offset?: number;
  /** Make the floating element at least as wide as the anchor (dropdowns). */
  readonly matchWidth?: boolean;
}

/** Something to place next to that isn't an element, such as the pointer position of a context menu. */
export interface KpVirtualAnchor {
  getBoundingClientRect(): DOMRect;
}

/** An anchor at a point (zero size), e.g. `pointAnchor(event.clientX, event.clientY)`. */
export function pointAnchor(x: number, y: number): KpVirtualAnchor {
  return { getBoundingClientRect: () => new DOMRect(x, y, 0, 0) };
}

type Side = 'top' | 'bottom' | 'left' | 'right';

const OPPOSITE: Record<Side, Side> = { top: 'bottom', bottom: 'top', left: 'right', right: 'left' };
const VIEWPORT_MARGIN = 4;

/**
 * Positions `floating` (fixed) next to `anchor`, flipping to the other side when there is no room and keeping it
 * inside the viewport. Sets `data-placement` on `floating` to the physical side used (`top`, `bottom`, `left`,
 * `right`), so CSS can point an arrow. Call it again on scroll and resize while it is shown.
 */
export function placeFloating(anchor: Element | KpVirtualAnchor, floating: HTMLElement, options: KpPlaceOptions = {}): void {
  const { placement = 'bottom', align = 'start', offset = 4, matchWidth = false } = options;
  const anchorRect = anchor.getBoundingClientRect();
  const style = floating.style;
  style.position = 'fixed';
  style.margin = '0';
  style.right = 'auto';
  style.bottom = 'auto';
  if (matchWidth) style.minInlineSize = `${anchorRect.width}px`;

  const { width, height } = floating.getBoundingClientRect();
  const rtl = getComputedStyle(anchor instanceof Element ? anchor : document.documentElement).direction === 'rtl';
  const viewportWidth = document.documentElement.clientWidth || innerWidth;
  const viewportHeight = innerHeight;

  const room: Record<Side, boolean> = {
    top: anchorRect.top - offset >= height,
    bottom: viewportHeight - anchorRect.bottom - offset >= height,
    left: anchorRect.left - offset >= width,
    right: viewportWidth - anchorRect.right - offset >= width,
  };
  let side = toSide(placement, rtl);
  if (!room[side] && room[OPPOSITE[side]]) side = OPPOSITE[side];

  let top: number;
  let left: number;
  if (side === 'top' || side === 'bottom') {
    top = side === 'top' ? anchorRect.top - offset - height : anchorRect.bottom + offset;
    if (align === 'center') left = anchorRect.left + (anchorRect.width - width) / 2;
    else if ((align === 'end') !== rtl) left = anchorRect.right - width;
    else left = anchorRect.left;
  } else {
    left = side === 'left' ? anchorRect.left - offset - width : anchorRect.right + offset;
    top = align === 'center' ? anchorRect.top + (anchorRect.height - height) / 2 : anchorRect.top;
  }

  style.left = `${Math.round(clamp(left, viewportWidth - width))}px`;
  style.top = `${Math.round(clamp(top, viewportHeight - height))}px`;
  floating.dataset['placement'] = side;
}

function toSide(placement: KpPlacement, rtl: boolean): Side {
  if (placement === 'start') return rtl ? 'right' : 'left';
  if (placement === 'end') return rtl ? 'left' : 'right';
  return placement;
}

function clamp(position: number, max: number): number {
  return Math.max(VIEWPORT_MARGIN, Math.min(position, max - VIEWPORT_MARGIN));
}

/**
 * Whether some of `anchor` can still be seen: inside the viewport and not cut off by an ancestor that clips its
 * content (a scrolling panel, a dialog body). A popup placed with `placeFloating` is kept inside the viewport, so once
 * its anchor is scrolled out of sight it would stay pinned to the window's edge: pickers close then instead.
 */
export function isAnchorInView(anchor: Element): boolean {
  if (!anchor.isConnected) return false;
  const rect = anchor.getBoundingClientRect();
  let top = Math.max(rect.top, 0);
  let left = Math.max(rect.left, 0);
  let bottom = Math.min(rect.bottom, innerHeight);
  let right = Math.min(rect.right, document.documentElement.clientWidth || innerWidth);
  for (let parent = anchor.parentElement; parent && parent !== document.body && parent !== document.documentElement; parent = parent.parentElement) {
    const style = getComputedStyle(parent);
    if (style.overflowX === 'visible' && style.overflowY === 'visible') continue;
    const clip = parent.getBoundingClientRect();
    top = Math.max(top, clip.top);
    left = Math.max(left, clip.left);
    bottom = Math.min(bottom, clip.bottom);
    right = Math.min(right, clip.right);
  }
  // Inclusive, so an element without a size (or a test DOM without layout) counts as seen.
  return top <= bottom && left <= right;
}

/** Whether a `popover` element is shown (also true for a fallback element shown with the `hidden` attribute). */
export function isPopoverOpen(element: HTMLElement): boolean {
  try {
    if (element.hasAttribute('popover') && typeof element.showPopover === 'function') return element.matches(':popover-open');
  } catch {
    // `:popover-open` unknown to this browser.
  }
  return !element.hidden;
}

/**
 * Shows a `popover` element in the top layer, above modal dialogs, or with the `hidden` attribute where the Popover
 * API is missing. Showing it again moves it to the top of the top layer.
 */
export function showPopover(element: HTMLElement): void {
  element.hidden = false;
  if (!element.hasAttribute('popover') || typeof element.showPopover !== 'function') return;
  try {
    if (element.matches(':popover-open')) element.hidePopover();
    element.showPopover();
  } catch {
    // Not connected, or the Popover API is only partly there: the `hidden` fallback already shows it.
  }
}

/** Hides an element shown with `showPopover`. */
export function hidePopover(element: HTMLElement): void {
  if (element.hasAttribute('popover') && typeof element.hidePopover === 'function') {
    try {
      if (element.matches(':popover-open')) element.hidePopover();
    } catch {
      // Not open as a popover.
    }
  }
  element.hidden = true;
}
