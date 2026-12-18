import { DOCUMENT, inject, makeEnvironmentProviders, provideAppInitializer, type EnvironmentProviders } from '@angular/core';
import { kpComponents } from '@ketpsi-net/ui';
import { applyLocaleToDocument, KetPsiUI, setTheme, type KpAnyLookup, type KpLocale, type KpMaskDefinition, type KpPlugin, type KpTheme, type KpUploaderDefinition } from '@ketpsi-net/ui-core';

export interface KetPsiUiOptions {
  /**
   * Extra plugins: locales and themes to switch between (`fa`, `materialTheme`), icons, app components, … The
   * `@ketpsi-net/ui` components are always installed.
   */
  readonly plugins?: readonly KpPlugin[];
  /** Active locale (texts, digits, direction, calendar), such as `fa` from `@ketpsi-net/ui-locale-fa`, or a registered code. */
  readonly locale?: KpLocale | string;
  /** Active theme, such as `materialTheme` from `@ketpsi-net/ui-theme-material`. Without one, the default tokens apply. */
  readonly theme?: KpTheme;
  /** Set `lang` and `dir` on `<html>` from the locale. Default `true` when a locale is given. */
  readonly applyLocaleToDocument?: boolean;
  /**
   * Lookups by name. Each factory runs in an injection context, so it can `inject(HttpClient)`:
   *
   * ```ts
   * lookups: {
   *   currency: () => {
   *     const http = inject(HttpClient);
   *     return defineLookup({
   *       load: () => firstValueFrom(http.get<Currency[]>('/api/currencies')),
   *       value: c => c.code,
   *       display: c => `${c.code} - ${c.name}`,
   *     });
   *   },
   * }
   * ```
   */
  readonly lookups?: Readonly<Record<string, () => KpAnyLookup>>;
  /** Masks by name, used by `<input kp-mask="name">`: `masks: { card: { pattern: '9999 9999 9999 9999' } }`. */
  readonly masks?: Readonly<Record<string, KpMaskDefinition>>;
  /**
   * Uploaders by name, used by `<input type="file" kp-file upload="name">`. Each factory runs in an injection
   * context, so it can `inject(HttpClient)`:
   *
   * ```ts
   * uploaders: { documents: () => defineUploader({ upload: (file, { signal }) => … }) }
   * ```
   */
  readonly uploaders?: Readonly<Record<string, () => KpUploaderDefinition>>;
}

/** Installs KetPsi.UI for an Angular app: `providers: [provideKetPsiUi({ locale: fa, theme: materialTheme, lookups: { … } })]` in `app.config.ts`. */
export function provideKetPsiUi(options: KetPsiUiOptions = {}): EnvironmentProviders {
  return makeEnvironmentProviders([
    provideAppInitializer(() => {
      KetPsiUI.use(kpComponents);
      options.plugins?.forEach(plugin => KetPsiUI.use(plugin));
      for (const [name, factory] of Object.entries(options.lookups ?? {})) {
        KetPsiUI.lookup(name, factory());
      }
      for (const [name, definition] of Object.entries(options.masks ?? {})) KetPsiUI.mask(name, definition);
      for (const [name, factory] of Object.entries(options.uploaders ?? {})) KetPsiUI.uploader(name, factory());
      if (options.locale) {
        KetPsiUI.locale = options.locale;
        if (options.applyLocaleToDocument !== false) applyLocaleToDocument(KetPsiUI.locale, inject(DOCUMENT));
      }
      if (options.theme) setTheme(options.theme, inject(DOCUMENT));
    }),
  ]);
}
