// The published packages, in the order they must be published: a package comes after the packages it depends on.
export const workspaces = [
  { name: '@ketpsi-net/ui-core', dir: 'packages/core' },
  { name: '@ketpsi-net/ui-locale-fa', dir: 'packages/locale-fa' },
  { name: '@ketpsi-net/ui-locale-ar', dir: 'packages/locale-ar' },
  { name: '@ketpsi-net/ui-theme-base', dir: 'packages/theme-base' },
  { name: '@ketpsi-net/ui-theme-bootstrap', dir: 'packages/theme-bootstrap' },
  { name: '@ketpsi-net/ui-theme-fluent', dir: 'packages/theme-fluent' },
  { name: '@ketpsi-net/ui-theme-material', dir: 'packages/theme-material' },
  { name: '@ketpsi-net/ui', dir: 'packages/ui' },
  { name: '@ketpsi-net/ui-charts', dir: 'packages/charts' },
  { name: '@ketpsi-net/ui-flow', dir: 'packages/flow' },
  { name: '@ketpsi-net/ui-forms', dir: 'packages/forms' },
];

/** The Angular adapter is built by its own workspace and published from its build output. */
export const angular = {
  name: '@ketpsi-net/ui-angular',
  dir: 'packages/angular/projects/ui-angular',
  output: 'packages/angular/dist/ui-angular',
};

/** Every published package, in publishing order. */
export const all = [...workspaces, angular];
