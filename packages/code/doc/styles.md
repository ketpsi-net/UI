# styles.css
[Source](../src/styles.css) · Package: @ketpsi/ui-code

## Purpose
The code tokens, the syntax colours and the block styles, in the same cascade layers as `@ketpsi/ui` (`kp.tokens`, `kp.components`, `kp.theme`), so a theme can override the tokens. Import it as `@ketpsi/ui-code/styles.css`, after `@ketpsi/ui/styles.css` when that is used.

## Tokens
| Token | Default | Use |
|---|---|---|
| `--kp-code-background` | `--kp-color-surface-variant` | The block |
| `--kp-code-color` | `--kp-color-on-surface` | Uncoloured code |
| `--kp-code-border-color` | `--kp-color-outline-variant` | The border, the gutter line and the copy button |
| `--kp-code-radius` | `--kp-radius-md` | Corners |
| `--kp-code-font-family` | the system monospace fonts | The code |
| `--kp-code-font-size`, `--kp-code-line-height` | `0.875rem`, `1.6` | The code and the line numbers |
| `--kp-code-padding-block`, `--kp-code-padding-inline` | `0.75rem`, `1rem` | Around the code |
| `--kp-code-tab-size` | `4` | Tabs |
| `--kp-code-gutter-color` | light `#656b73`, dark `#969ca4` | Line numbers and the copy icon |
| `--kp-code-<type>` | one per token type, light and dark | The syntax colours: `comment`, `keyword`, `string`, `number`, `constant`, `type`, `function`, `tag`, `attribute`, `property`, `variable`, `regex`, `meta`, `operator`, `punctuation` |

## Parts
| Selector | Element |
|---|---|
| `pre[kp-code] > code` | The code; scrolls sideways |
| `[kp-code-gutter]` | The line numbers, with `line-numbers` |
| `[kp-code-copy]` | The copy button; `data-copied` for two seconds after copying |
| `[kp-code-status]` | The hidden status that announces "Copied" |
| `::highlight(kp-code-<type>)` | The colour of each token type |

## Notes
- The defaults follow `color-scheme` through `light-dark()`, and fall back to fixed colours where a `--kp-color-*` token is missing, so the block looks right without a theme.
- Every syntax colour and the line numbers keep at least 4.5:1 contrast on the default background and on the surfaces of the base, Bootstrap, Fluent and Material themes, light and dark.
