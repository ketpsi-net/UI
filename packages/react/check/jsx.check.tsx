// Compiled by `tsc -p tsconfig.jsx.json` in the build, never bundled. It sits outside src, so neither the declarations
// nor the root type-check see it. The attribute types must accept the documented JSX and reject what React would drop.
import { DataTable, useKpValue } from '../src/index';

export function Accepted() {
  const ref = useKpValue<number | null>(null, () => {});
  return (
    <>
      <button kp-button="" type="button" variant="outlined" color="neutral" kp-size="sm" loading="">Save</button>
      <nav kp-pagination="" pages="12" page={3} siblings="1"></nav>
      <input type="text" kp-number="" group-separator="," precision="2" negative="" digits="latn" ref={ref} />
      <input type="text" kp-date="" calendar="persian" time="seconds" />
      <ul kp-list="" multiple required readOnly disabled aria-label="Branches"></ul>
      <ul kp-tree="" multiple aria-label="Tree"></ul>
      <div kp-app-shell="" collapsed=""></div>
      <div kp-grid="" gap="2"><div span="6" span-md="3" start="1">A</div><div kp-span="full">B</div></div>
      <div kp-splitter=""><div size="30">A</div><div size={70}>B</div></div>
      <div kp-alert="" type="success">Saved</div>
      <fieldset kp-rating="" max="5" value="3"></fieldset>
      <select kp-tags="" multiple placeholder="Add" pattern="[a-z]+" transform="lower"></select>
      <pre kp-code="" language="json" wrap=""></pre>
      <div kp-filter-bar="" htmlFor="orders"></div>
      <dialog kp-dialog="" drawer="end" persistent="" kp-size="lg"></dialog>
      <select kp-lookup="currency" searchable="" selectable="leaf"></select>
      <input type="range" kp-slider="" min="0" max="100" step="10" ticks="" />
      <div kp-tabs="" activation="manual" orientation="vertical">
        <button type="button" aria-selected="true">One</button>
      </div>
      <DataTable table="rows" aria-label="Rows" />
    </>
  );
}

export function Rejected() {
  return (
    <>
      {/* @ts-expect-error React drops `true` on attributes it doesn't know. */}
      <div kp-app-shell="" collapsed={true}></div>
      {/* @ts-expect-error React removes a size that is not a number: kp-size="sm". */}
      <button kp-button="" size="sm"></button>
      {/* @ts-expect-error React removes a span that is not a number: kp-span="full". */}
      <div span="full"></div>
      {/* @ts-expect-error not an attribute of any component */}
      <nav kp-pagination="" pagez="12"></nav>
    </>
  );
}
