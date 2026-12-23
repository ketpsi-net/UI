// The published packages, in the order they must be published: a package comes after the packages it depends on.
export const workspaces = [
  { name: '@ketpsi/ui-core', dir: 'packages/core' },
  { name: '@ketpsi/ui-locale-fa', dir: 'packages/locale-fa' },
  { name: '@ketpsi/ui-locale-ar', dir: 'packages/locale-ar' },
  { name: '@ketpsi/ui-theme-base', dir: 'packages/theme-base' },
  { name: '@ketpsi/ui-theme-bootstrap', dir: 'packages/theme-bootstrap' },
  { name: '@ketpsi/ui-theme-fluent', dir: 'packages/theme-fluent' },
  { name: '@ketpsi/ui-theme-material', dir: 'packages/theme-material' },
  { name: '@ketpsi/ui', dir: 'packages/ui' },
  { name: '@ketpsi/ui-charts', dir: 'packages/charts' },
  { name: '@ketpsi/ui-flow', dir: 'packages/flow' },
  { name: '@ketpsi/ui-code', dir: 'packages/code' },
  { name: '@ketpsi/ui-forms', dir: 'packages/forms' },
];

/** The Angular adapter is built by its own workspace and published from its build output. */
export const angular = {
  name: '@ketpsi/ui-angular',
  dir: 'packages/angular/projects/ui-angular',
  output: 'packages/angular/dist/ui-angular',
};

/**
 * The React adapter installs React in its own folder (packages/react/node_modules) rather than in the root workspace,
 * and is published from its folder like a workspace.
 */
export const react = { name: '@ketpsi/ui-react', dir: 'packages/react' };

/** Every published package, in publishing order. */
export const all = [...workspaces, react, angular];
