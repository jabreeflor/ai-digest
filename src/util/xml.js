import { DOMParser } from 'linkedom';

const parser = new DOMParser();

export function parseXml(xmlStr) {
  return parser.parseFromString(xmlStr, 'text/xml');
}

export function parseRss(xmlStr) {
  const doc = parseXml(xmlStr);
  const items = [...doc.querySelectorAll('item')];
  return items.map(item => ({
    title: text(item, 'title'),
    link: text(item, 'link') || attr(item, 'enclosure', 'url'),
    pubDate: text(item, 'pubDate'),
    description: text(item, 'description'),
    guid: text(item, 'guid'),
    enclosureUrl: attr(item, 'enclosure', 'url'),
  }));
}

export function parseAtom(xmlStr) {
  const doc = parseXml(xmlStr);
  const entries = [...doc.querySelectorAll('entry')];
  return entries.map(entry => ({
    id: text(entry, 'id'),
    title: text(entry, 'title'),
    link: entry.querySelector('link[rel="alternate"]')?.getAttribute('href')
      || entry.querySelector('link')?.getAttribute('href'),
    published: text(entry, 'published') || text(entry, 'updated'),
    summary: text(entry, 'summary') || text(entry, 'content') || text(entry, 'media\\:description'),
    author: text(entry, 'name') || text(entry, 'author'),
  }));
}

function text(el, selector) {
  return el.querySelector(selector)?.textContent?.trim() || '';
}

function attr(el, selector, attribute) {
  return el.querySelector(selector)?.getAttribute(attribute) || '';
}
