const templates = new Map<string, HTMLTemplateElement>();

/**
 * Turns a component's HTML template (imported from its `.html` file) into a fresh fragment.
 * The parsed `<template>` is cached, so each call only clones.
 */
export function renderTemplate(html: string): DocumentFragment {
  let template = templates.get(html);
  if (!template) {
    template = document.createElement('template');
    template.innerHTML = html.trim();
    templates.set(html, template);
  }
  return template.content.cloneNode(true) as DocumentFragment;
}
