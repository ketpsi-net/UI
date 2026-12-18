# provide-ketpsi-ui.ts
[Source](../../src/lib/provide-ketpsi-ui.ts) · Package: @ketpsi-net/ui-angular

## Purpose
Installs KetPsi.UI in an Angular app from `app.config.ts`: the components, extra plugins (locales and themes to switch between), the locale, the theme and the lookups. Without it the app would call `KetPsiUI.use(...)` by hand and could not use Angular services (such as `HttpClient`) inside lookups.

```ts
import { fa } from '@ketpsi-net/ui-locale-fa';
import { materialTheme } from '@ketpsi-net/ui-theme-material';

export const appConfig: ApplicationConfig = {
  providers: [
    provideHttpClient(),
    provideKetPsiUi({
      locale: fa,
      theme: materialTheme,
      lookups: {
        currency: () => {
          const http = inject(HttpClient);
          return defineLookup({
            load: () => firstValueFrom(http.get<Currency[]>('/api/currencies')),
            value: c => c.code,
            display: c => `${c.code} - ${c.name}`,
            search: [c => c.code, c => c.name],
          });
        },
      },
    }),
  ],
};
```

## How it works
`provideKetPsiUi(options = {})` returns `EnvironmentProviders` with one `provideAppInitializer`. The initializer runs, in order:
1. `KetPsiUI.use(kpComponents)` ([index](../../../../../ui/doc/index.md)).
2. `KetPsiUI.use(plugin)` for each entry of `options.plugins`.
3. For each entry of `options.lookups`: `KetPsiUI.lookup(name, factory())` ([lookup](../../../../../core/doc/lookups/lookup.md)). For each entry of `options.masks`: `KetPsiUI.mask(name, definition)` ([mask](../../../../../core/doc/masks/mask.md)). For each entry of `options.uploaders`: `KetPsiUI.uploader(name, factory())` ([upload](../../../../../core/doc/uploads/upload.md)); the factory runs in the injection context, so it can `inject(HttpClient)`.
4. When `options.locale` is set (a `KpLocale`, or the code of a registered locale): `KetPsiUI.locale = locale`, and `applyLocaleToDocument(KetPsiUI.locale, inject(DOCUMENT))` unless `applyLocaleToDocument` is `false`. The active locale is read back, so a code works too.
5. When `options.theme` is set: `setTheme(theme, inject(DOCUMENT))` ([theme](../../../../../core/doc/themes/theme.md)).

`KetPsiUiOptions`: `plugins?: readonly KpPlugin[]`, `locale?: KpLocale | string`, `theme?: KpTheme`, `applyLocaleToDocument?: boolean` (default `true` when a locale is given), `lookups?: Record<string, () => KpAnyLookup>`, `masks?: Record<string, KpMaskDefinition>`, `uploaders?: Record<string, () => KpUploaderDefinition>`.

## Decisions and why
- **Lookups are factories, run in the injection context.** A lookup usually loads from an API; a factory can `inject(HttpClient)` (or any service) and close over it, which a plain object could not.
- **The factory runs inside an app initializer.** Registration happens at start-up, before the first render in the usual case, and the registry replaces a name that is registered again, so tests that create the app repeatedly work ([lookup](../../../../../core/doc/lookups/lookup.md)).
- **The `@ketpsi-net/ui` components are always installed.** An Angular app that uses this package wants the components; extra plugins are added to them.
- **Locales and themes are plain plugins, so they go in `plugins` too.** List `fa`, `ar` or several themes there to register them for a language or theme picker; `locale` and `theme` choose the active ones.
- **The theme is applied to the injected `DOCUMENT`,** like `lang` and `dir`, so it also works for server rendering.
- **`lang` and `dir` are applied by default with a locale.** The locale already says the direction; the option exists for apps that manage the document themselves. It uses the injected `DOCUMENT`, which also works for server rendering.

## Pitfalls
- If the lookup is registered after a `kp-lookup` attached (components are installed first), the select waits for it and loads when it is registered ([lookup component](../../../../../ui/doc/lookup/lookup.md)).
- The factory runs once per initializer run; the definition it returns is shared by every select.
- The reason the locale is applied in the same initializer, and not in a separate provider, is not stated in the code.

## Related
[kp-value-accessor](kp-value-accessor.md) · [ketpsi-ui](../../../../../core/doc/plugins/ketpsi-ui.md) · [locale](../../../../../core/doc/locale/locale.md) · [theme](../../../../../core/doc/themes/theme.md) · [Package README](../README.md)
