import { parseHTML } from 'linkedom';

export function parseDoc(htmlStr) {
  return parseHTML(htmlStr).document;
}

export function select(doc, selector) {
  return [...doc.querySelectorAll(selector)];
}

export function selectOne(doc, selector) {
  return doc.querySelector(selector);
}

export function innerText(el) {
  return el?.textContent?.trim() ?? '';
}
