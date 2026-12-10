import JSON5 from 'json5';
import { KEYBOARD_USAGE_BASE } from './index.js';

const SOURCE = 'HIDKeyboardModifierMappingSrc';
const DESTINATION = 'HIDKeyboardModifierMappingDst';

export class ConfigImportError extends Error {}

const getPlistPayload = (xml) => {
  const { documentElement: root } = new DOMParser().parseFromString(xml, 'application/xml');
  const dict = root.firstElementChild;
  if (root.localName !== 'plist' || dict?.localName !== 'dict') {
    throw new ConfigImportError('Expected an XML LaunchAgent plist.');
  }

  const args = Array.from(dict.children).find(element =>
    element.localName === 'key' && element.textContent === 'ProgramArguments'
  )?.nextElementSibling;
  if (args?.localName !== 'array' || args.children.length !== 4 ||
      !Array.from(args.children).every(element => element.localName === 'string' && !element.childElementCount)) {
    throw new ConfigImportError('Expected ProgramArguments containing only hidutil property --set and its mapping payload.');
  }

  const [program, command, flag, payload] = Array.from(args.children, element => element.textContent);
  if (!['hidutil', '/usr/bin/hidutil'].includes(program) || command !== 'property' || flag !== '--set') {
    throw new ConfigImportError('Expected ProgramArguments containing hidutil property --set.');
  }
  return payload;
};

const toSelection = (value, row, endpoint) => {
  const id = typeof value === 'string' && /^(?:0x[\da-f]+|\d+)$/i.test(value) ? Number(value) : value;
  if (!Number.isSafeInteger(id) || id < 0 || id > 0xFFFFFFFFFFFF) {
    throw new ConfigImportError(`Mapping ${row}: expected a decimal or hexadecimal ${endpoint} HID usage ID.`);
  }
  return (id - KEYBOARD_USAGE_BASE).toString(16);
};

export const importConfig = (input) => {
  const text = input.trim();
  if (!text) {
    throw new ConfigImportError('Paste a config or choose a file to import.');
  }
  const payload = text.startsWith('<') ? getPlistPayload(text) : text;

  let config;
  try {
    config = JSON5.parse(payload);
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
    throw new ConfigImportError(`Invalid hidutil mapping payload: ${error.message}`);
  }
  if (!Array.isArray(config?.UserKeyMapping)) {
    throw new ConfigImportError('Expected a UserKeyMapping array.');
  }

  const sources = new Set();
  return config.UserKeyMapping.map((mapping, index) => {
    const row = index + 1;
    if (!mapping || typeof mapping !== 'object' ||
        !Object.hasOwn(mapping, SOURCE) || !Object.hasOwn(mapping, DESTINATION)) {
      throw new ConfigImportError(`Mapping ${row} must have both a source and a destination.`);
    }
    const from = toSelection(mapping[SOURCE], row, 'source');
    const to = toSelection(mapping[DESTINATION], row, 'destination');
    if (sources.has(from)) {
      throw new ConfigImportError(`Mapping ${row} repeats a source key.`);
    }
    sources.add(from);
    return { from, to };
  });
};
