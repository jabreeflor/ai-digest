import yaml from 'js-yaml';
import { readFileSync, writeFileSync, existsSync } from 'fs';

export function loadYaml(path) {
  if (!existsSync(path)) return null;
  return yaml.load(readFileSync(path, 'utf8'));
}

export function dumpYaml(data) {
  return yaml.dump(data, { lineWidth: 120, noRefs: true });
}

export function saveYaml(path, data) {
  writeFileSync(path, dumpYaml(data), 'utf8');
}
