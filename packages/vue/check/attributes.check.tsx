// Compiled by `tsc -p tsconfig.check.json` in the build, never bundled. It sits outside src, so neither the
// declarations nor the root type-check see it. The attribute types must accept the documented markup and reject what
// Vue would get wrong.
import { DataTable } from '../src/index';

export const accepted = (
  <>
    <button kp-button="" type="button" variant="outlined" color="neutral" size="sm" loading="">Save</button>
    <nav kp-pagination="" pages="12" page={3} siblings="1"></nav>
    <input type="text" kp-number="" group-separator="," precision="2" negative digits="latn" />
    <input type="text" kp-date="" calendar="persian" time="seconds" />
    <ul kp-list="" multiple required readonly disabled={false} aria-label="Branches"></ul>
    <div kp-app-shell="" collapsed={null}></div>
    <div kp-grid="" gap="2"><div span="6" span-md="3" start="1">A</div></div>
    <dialog kp-dialog="" drawer="end" persistent="" size="lg"></dialog>
    <select kp-lookup="currency" searchable selectable="leaf"></select>
    <div kp-tabs="" activation="manual" orientation="vertical"><button type="button" selected>One</button></div>
    <DataTable table="rows" aria-label="Rows" />
  </>
);

export const rejected = (
  <>
    {/* @ts-expect-error Vue writes false as collapsed="false", which still turns the flag on. */}
    <div kp-app-shell="" collapsed={false}></div>
    {/* @ts-expect-error not an attribute of any component */}
    <nav kp-pagination="" pagez="12"></nav>
  </>
);
