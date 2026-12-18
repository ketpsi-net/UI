# toast.ts / toast.css
[Source (ts)](../../src/toast/toast.ts) · [Source (css)](../../src/toast/toast.css) · Package: @ketpsi-net/ui

## Purpose
Short, non-blocking notices. `KpToastRegion` (`<div kp-toast-region>`) is where toasts appear; the `toast` service (`show`, `info`, `success`, `warning`, `danger`, `dismissAll`, `configure`) creates the region when the page has none and adds toasts to it.

```ts
toast.success('Saved');
toast.danger('Could not save', { title: 'Server error', duration: 0 });
toast.show({ message: 'Row deleted', action: { label: 'Undo', run: undo } });
toast.info('Synced', { duration: 3000, progress: false });
toast.configure({ duration: 8000 }); // the default for every toast after this
```

## How it works
### Service
- `region()` calls `ensureDefined(KpToastRegion)` ([ensure-defined](../internal/ensure-defined.md)), uses the first `[kp-toast-region]` in the page, or appends `<div kp-toast-region popover="manual">` to `<body>`, then upgrades it and gets its behavior.
- `toast.configure({ duration?, progress? })` changes the page-wide defaults for toasts shown afterwards (undefined fields are ignored) and returns the defaults now in force (`KpToastDefaults`; initially `{ duration: 5000, progress: true }`).
- **Duration precedence:** the `duration` option, then the region's `duration` attribute (milliseconds, ignored when empty or not a number), then `configure()`, then 5000. A negative value counts as 0.
- `toast.show(options | string)` adds a toast; `info`, `success`, `warning`, `danger` are `show` with `type` set and a message first (`(message, options)`). `toast.dismissAll()` dismisses the toasts of every region on the page.

`KpToastOptions`: `message` (`string | Node`), `title`, `type` (`info` default, `success`, `warning`, `danger`), `duration` (ms, `0` = stays until dismissed; default see below), `progress` (countdown bar, default from `configure()`: `true`), `action` (`{ label, run }`), `dismissible` (default `true`). `KpToastDefaults`: `{ duration, progress }`. `KpToastRef`: `element`, `dismissed` (promise, resolves when the toast has left the page), `dismiss()`.

### Behavior (`KpToastRegion`)
`attribute = 'kp-toast-region'`, `hosts = ['div', 'section', 'aside']`. Attribute `position`: `bottom-end` (default), `bottom-start`, `bottom-center`, `top-end`, `top-start`, `top-center` (CSS only). `duration`: default milliseconds for toasts in this region.
- `connected()` creates two hidden live regions inside the host (`kp-toast-announcer`, `aria-live` polite and assertive, `aria-atomic`). If the host has no `aria-label` it gets the localized `notifications` text, kept in sync with the locale.
- `add(options)` builds the toast (`[kp-toast="type"]` with content, optional title, message, action button, × button), then:
  1. An action button is a `kp-button` (text, small); choosing it runs `run()` and dismisses the toast.
  2. The × button has the localized `close` label.
  3. The toast is appended; when there are more than 5, the oldest is dismissed.
  4. If the region is a popover, `showPopover` is called again ([floating](../../../core/doc/dom/floating.md)), so the region is on top of any dialog opened since.
  5. The text (`title. message`) goes to the assertive announcer for `danger`, otherwise the polite one. The announcer is emptied and filled 50 ms later, so repeated text is announced again.
  6. When the duration is above 0 and `progress` is on (option, else `configure()`), a `div[kp-toast-progress][aria-hidden]` is added and `--kp-toast-duration` is set on the toast to the duration.
  7. The timer starts.
- Timer (`PausableTimer`): pauses on `pointerenter` and `focusin`; resumes on `pointerleave` and `focusout` when neither hover nor focus remains inside. The remaining time is kept across pauses. The timer tells the toast when it pauses or runs, and the toast toggles `data-paused` accordingly.
- `dismiss()` (once only): stops the timer, removes the toast from the set, sets `data-leaving`, waits for the CSS leave animation (`getAnimations()`), removes the element and resolves `dismissed`.
- `disconnected()` dismisses every toast and removes the announcers.

### CSS
The region is `position: fixed`, a flex column, `pointer-events: none` (only toasts take clicks), 24rem wide at most, with the corner from `position`. A toast has a colored `border-inline-start` by type, `--kp-shadow-2`, `position: relative` and `overflow: hidden` (to clip the bar to the rounded corners), and fades in; the progress bar `[kp-toast-progress]` is 3px high along the bottom edge in the toast's tone, animated from full to empty (`scale: 0 1`) over `var(--kp-toast-duration, 5000ms)`, linear, anchored at the inline start (left, right in RTL), and `animation-play-state: paused` under `[data-paused]`; `[data-leaving]` fades out. `z-index: 1100` is used only where the Popover API is missing. Animations are off under `prefers-reduced-motion`.

## Decisions and why
- **The region is a manual popover, shown again on each toast.** The top layer draws above a modal `<dialog>`, which a normal `z-index` cannot do; re-showing moves the region above a dialog opened after the first toast. The reason for `manual` over `auto` is not stated in the code.
- **Known limitation: toasts are inert while a modal dialog is open.** Showing a modal makes everything outside it inert, including a top-layer region. Toasts show above the dialog but cannot be clicked, focused or paused by hover until the dialog closes. That is a browser rule, not fixable here; their timer keeps running meanwhile.
- **Announcements use two hidden live regions, not `role` on the toast.** Polite for ordinary toasts and assertive only for `danger`, so errors interrupt and others do not. The announcers are emptied and refilled in a new task so the same text is announced again (code comment). The toast itself is not a live region.
- **The timer pauses on hover and focus.** Users need time to read and use the content (WCAG 2.2.1). `duration: 0` keeps the toast until dismissed, for errors that need action.
- **At most 5 toasts; the oldest is dismissed.** A flood of toasts must not cover the page.
- **The countdown bar is a CSS animation as long as the timer, paused through `data-paused`.** No per-frame JavaScript; the bar stops when the timer stops, on hover and focus (code comment).
- **Duration precedence is option, region attribute, `configure()`, 5000.** The most specific setting wins: one toast, then its region, then the page. The code gives no further reason.
- **The leave animation runs before removal.** `dismissed` resolves after the element is gone, so callers can wait for it.
- **The region name is localized (`notifications`).** A landmark-like region needs a name ([locale](../../../core/doc/locale/locale.md)).
- **Content is text or a node, never HTML.**
- **The region is created automatically, but a page can place its own.** The first `[kp-toast-region]` is used.

## Pitfalls
- `configure()` affects toasts shown after the call only, and is page-wide (module state), not per region.
- No bar is shown for `duration: 0`, whatever `progress` says.
- Toasts behind an open modal dialog are visible but not operable (see above); `dismissed` and timers still work.
- The service uses the first region it finds; a second region is only reached by `region.add` through its behavior, and `toast.dismissAll()` clears every region.
- The region is laid out (`display: flex`) only while it has no `popover` attribute or is open as a popover, so a closed popover region keeps the browser's `display: none`. Toasts re-show it on use.
- `kp-button` on action buttons needs only the CSS; `ensureDefined` does not define `KpButton`.
- A user-provided region without `popover` is not shown in the top layer and is below modal dialogs.

## Related
[dialog](../dialog/dialog.md) · [message-box](../message-box/message-box.md) · [floating](../../../core/doc/dom/floating.md) · [locale](../../../core/doc/locale/locale.md) · [KpToast (Angular)](../../../angular/projects/ui-angular/doc/lib/feedback.md) · [index](../index.md)
