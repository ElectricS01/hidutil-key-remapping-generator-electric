// @vitest-environment jsdom

import { describe, expect, it } from 'vitest';
import { generateConfig } from './index.js';
import { importConfig } from './import-config.js';

describe('importConfig', () => {
  it('round-trips the generated XML LaunchAgent with Apple vendor keys', () => {
    const config = generateConfig([
      { from: '3e', to: (0xFF00000009 - 0x700000000).toString(16) },
      { from: '3f', to: (0xFF0100000010 - 0x700000000).toString(16) }
    ]);

    expect(config).toContain('"HIDKeyboardModifierMappingDst": 0xFF00000009');
    expect(config).toContain('"HIDKeyboardModifierMappingDst": 0xFF0100000010');
    expect(generateConfig(importConfig(config))).toBe(config);
  });

  it('imports decimal, bare hex and quoted IDs without losing custom keys', () => {
    const mappings = importConfig(`{"UserKeyMapping": [
      {"HIDKeyboardModifierMappingSrc": 30064771076, "HIDKeyboardModifierMappingDst": 0x10000009B},
      {"HIDKeyboardModifierMappingSrc": "0x700000005", "HIDKeyboardModifierMappingDst": "281474976710655"}
    ]}`);

    expect(mappings.map(({ from }) => from)).toEqual(['4', '5']);
    const config = generateConfig(mappings);
    expect(config).toContain('"HIDKeyboardModifierMappingDst": 0x10000009B');
    expect(config).toContain('"HIDKeyboardModifierMappingDst": 0xFFFFFFFFFFFF');
  });

  it('accepts a valid empty mapping list', () => {
    expect(importConfig('{"UserKeyMapping": []}')).toEqual([]);
  });

  it.each([
    ['<plist><dict></plist>', /XML LaunchAgent/],
    [generateConfig([]).replace('<string>--set</string>', '<string>--matching</string><string>{}</string><string>--set</string>'), /ProgramArguments/],
    ['{"UserKeyMapping": [}', /Invalid hidutil mapping payload/],
    ['{"UserKeyMapping": [{"HIDKeyboardModifierMappingSrc": 0x700000004}]}', /Mapping 1 must have both/],
    ['{"UserKeyMapping": [{"HIDKeyboardModifierMappingSrc": 0x700000004, "HIDKeyboardModifierMappingDst": -1}]}', /Mapping 1: expected.*destination/],
    ['{"UserKeyMapping": [{"HIDKeyboardModifierMappingSrc": 0x700000004, "HIDKeyboardModifierMappingDst": 0x700000005}, {"HIDKeyboardModifierMappingSrc": "30064771076", "HIDKeyboardModifierMappingDst": 0x700000006}]}', /Mapping 2 repeats a source/]
  ])('rejects invalid or unsupported input: %s', (input, error) => {
    expect(() => importConfig(input)).toThrow(error);
  });
});
