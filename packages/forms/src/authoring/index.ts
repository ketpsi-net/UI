/**
 * `@ketpsi-net/ui-forms/authoring`: what a form designer or a server needs to work with forms written as HTML — read them
 * into a tree with line numbers, check them, write them back tidily, draw them on a canvas, and the catalog of
 * components to offer. Apps that only show forms never load it.
 */
export {
  actionProperties,
  behaviorProperties,
  findCatalogItem,
  formCatalog,
  formProperties,
  type KpCatalogCategory,
  type KpCatalogItem,
  type KpCatalogMatch,
  type KpPropertyKind,
  type KpPropertySpec,
} from './catalog';
export {
  BUILT_IN_ACTIONS,
  checkFormHtml,
  checkFormTree,
  isUnsafeAttribute,
  isUnsafeElement,
  outlineForm,
  type KpFormCheck,
  type KpFormCheckOptions,
  type KpFormField,
  type KpFormOutline,
} from './check';
export { catalogByCategory, describeElement, type KpElementDescription } from './describe';
export { createFormDom, treeNodeAt, type KpFormDom } from './dom';
export {
  ancestorsOf,
  cloneNode,
  contains,
  duplicateNode,
  findPlace,
  insertNodes,
  moveNode,
  removeNode,
  setGridSpan,
  unwrapNode,
  wrapNode,
  type KpCellSpan,
  type KpInsertPosition,
  type KpNodePlace,
} from './edit';
export type { KpFormIssue } from './issues';
export { formManifest, type KpFieldCondition, type KpFieldManifest, type KpFieldValueType, type KpFormManifest } from './manifest';
export { mountForm, type KpMountOptions, type KpMountResult } from './mount';
export { decodeEntities, parseFormHtml, type KpParseResult } from './parse';
export { fillSnippet } from './snippet';
export {
  attributeMap,
  createElement,
  createText,
  getAttribute,
  hasAttribute,
  RAW_TEXT_ELEMENTS,
  removeAttribute,
  setAttribute,
  textContent,
  uniqueName,
  usedNames,
  VOID_ELEMENTS,
  walkElements,
  type KpHtmlAttribute,
  type KpHtmlComment,
  type KpHtmlElement,
  type KpHtmlNode,
  type KpHtmlText,
  type KpSourcePosition,
} from './tree';
export { writeFormHtml, type KpWriteOptions } from './write';
