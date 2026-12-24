<!-- Compiled by `vue-tsc -p tsconfig.template.json` in the build, never bundled: strict templates must accept the
     documented markup without any vueCompilerOptions beyond strictTemplates, and reject what Vue would get wrong. -->
<script setup lang="ts">
import { computed, ref, useTemplateRef } from 'vue';
import { DataTable, useKpValue } from '../src/index';

const amount = ref<number | null>(null);
const amountRef = useKpValue(amount);
const open = ref(true);
const grid = useTemplateRef('grid');
const rows = computed<number | undefined>(() => grid.value?.table?.rows.length);

function load(page: number): void {
  amount.value = page;
}
function activate(event: CustomEvent<{ row: unknown }>): void {
  console.log(event.detail.row, rows.value);
}
</script>

<template>
  <button kp-button type="button" variant="outlined" color="neutral" size="sm" loading>Save</button>
  <div kp-field><input type="text" kp-number group-separator="," precision="2" :ref="amountRef"></div>
  <nav kp-pagination pages="12" @kp-page-change="load($event.detail.page)"></nav>
  <ul @kp-list-change="open = false"></ul>
  <div kp-app-shell :collapsed="open ? '' : null"></div>
  <div kp-grid gap="2"><div span="6" span-md="3">A</div><div span="full">B</div></div>
  <div kp-alert type="success" @kp-dismiss="open = false">Saved</div>
  <fieldset kp-rating max="5" value="3"></fieldset>
  <select kp-tags multiple placeholder="Add" pattern="[a-z]+" transform="lower"></select>
  <pre kp-code language="json" wrap=""></pre>
  <div kp-filter-bar for="orders"></div>
  <DataTable id="orders" ref="grid" table="orders" class="wide" aria-label="Orders" column-fit="none" kp-busy :wrapper="{ class: 'area' }" @kp-row-activate="activate" @click="open = true" />

  <!-- @vue-expect-error Vue writes false as collapsed="false", which still turns the flag on. -->
  <div kp-app-shell :collapsed="false"></div>
  <!-- @vue-expect-error not an attribute of any component -->
  <nav kp-pagination pagez="12"></nav>
  <!-- @vue-expect-error table is required -->
  <DataTable aria-label="Orders" />
</template>
