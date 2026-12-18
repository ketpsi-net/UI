import type { KpAnyBehaviorType } from '../behaviors/behavior';
import { defineBehavior } from '../behaviors/registry';
import { registerIcons, type KpIconSet } from '../icons/icons';
import { registerCalendar } from '../dates/get-calendar';
import type { KpCalendar } from '../dates/calendar';
import { getLocale, setLocale, type KpLocale } from '../locale/locale';
import { registerLookup, type KpAnyLookup } from '../lookups/lookup';
import { registerMask, type KpMaskDefinition } from '../masks/mask';
import { registerTable, type KpAnyTable } from '../tables/table';
import { getTheme, setTheme, type KpTheme } from '../themes/theme';
import { registerUploader, type KpUploaderDefinition } from '../uploads/upload';

/** Something that extends KetPsi.UI: components, locales, themes, calendars, icon sets, lookups, tables, or app-specific setup. */
export interface KpPlugin {
  /** Unique name; a plugin with the same name is installed only once. */
  readonly name: string;
  install(ui: KetPsiUIApi): void;
}

/** The entry point of KetPsi.UI: install plugins, define behaviors and choose the locale. */
export class KetPsiUIApi {
  readonly #installed = new Set<string>();

  /** Installs a plugin. Installing the same plugin name again does nothing. */
  use(plugin: KpPlugin): this {
    if (this.#installed.has(plugin.name)) return this;
    this.#installed.add(plugin.name);
    plugin.install(this);
    return this;
  }

  /** True when a plugin with this name was installed. */
  isInstalled(name: string): boolean {
    return this.#installed.has(name);
  }

  /** Registers behaviors (components). */
  define(...types: KpAnyBehaviorType[]): this {
    for (const type of types) defineBehavior(type);
    return this;
  }

  /** Registers a lookup used by `<select kp-lookup="name">`. */
  lookup(name: string, definition: KpAnyLookup): this {
    registerLookup(name, definition);
    return this;
  }

  /** Registers a mask used by `<input kp-mask="name">`. */
  mask(name: string, definition: KpMaskDefinition): this {
    registerMask(name, definition);
    return this;
  }

  /** Registers an uploader used by `<input type="file" kp-file upload="name">`. */
  uploader(name: string, definition: KpUploaderDefinition): this {
    registerUploader(name, definition);
    return this;
  }

  /** Registers icons used by `<span kp-icon="name">`; a name registered again is replaced. */
  icons(set: KpIconSet): this {
    registerIcons(set);
    return this;
  }

  /** Registers a table definition used by `<table kp-data-table="name">`. */
  table(name: string, definition: KpAnyTable): this {
    registerTable(name, definition);
    return this;
  }

  /** Registers a calendar used by locales and by `calendar="id"` on date inputs. */
  calendar(calendar: KpCalendar): this {
    registerCalendar(calendar);
    return this;
  }

  /** The active locale. Setting a locale (or a registered locale's code) registers it and makes it active. */
  get locale(): KpLocale {
    return getLocale();
  }

  set locale(locale: KpLocale | string) {
    setLocale(locale);
  }

  /** The active theme, or `null`. Setting a theme (or a registered theme's id, or `null`) makes it active. */
  get theme(): KpTheme | null {
    return getTheme();
  }

  set theme(theme: KpTheme | string | null) {
    setTheme(theme);
  }
}

export const KetPsiUI = new KetPsiUIApi();
