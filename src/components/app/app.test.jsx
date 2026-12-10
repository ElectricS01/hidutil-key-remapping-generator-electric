// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import App from './index.jsx';

afterEach(() => {
  cleanup();
  localStorage.clear();
});

const openImport = () => fireEvent.click(screen.getByText('Import existing config'));

it('exports the physical Spotlight media key as a consumer HID usage', () => {
  render(<App />);
  const from = screen.getByLabelText('From key 1');
  fireEvent.change(from, { target: { value: within(from).getByRole('option', { name: 'spotlight (F4 media key)' }).value } });

  const to = screen.getByLabelText('To key 1');
  fireEvent.change(to, { target: { value: within(to).getByRole('option', { name: 'dictation (voice command)' }).value } });

  expect(screen.getByText(/"HIDKeyboardModifierMappingSrc": 0xC00000221/)).toBeTruthy();
});

it('previews a config file, then replaces and persists the mappings on submit', async () => {
  localStorage.setItem('hidutil-keys', JSON.stringify([{ from: '4', to: '5' }]));
  const { unmount } = render(<App />);
  openImport();

  const config = `{"UserKeyMapping": [
    {"HIDKeyboardModifierMappingSrc": 0x70000003E, "HIDKeyboardModifierMappingDst": 0xFF00000009},
    {"HIDKeyboardModifierMappingSrc": 0x700010002, "HIDKeyboardModifierMappingDst": 0xFF00000008},
    {"HIDKeyboardModifierMappingSrc": 0x700000064, "HIDKeyboardModifierMappingDst": 0xFF0200000012}
  ]}`;
  const file = new File([config], 'keymap.json', { type: 'application/json' });
  fireEvent.change(screen.getByLabelText('Config file'), { target: { files: [file] } });
  await waitFor(() => expect(screen.getByLabelText('Config text').value).toBe(config));
  expect(screen.getByLabelText('From key 1').selectedOptions[0].text).toBe('a');

  fireEvent.click(screen.getByRole('button', { name: 'Import mappings' }));
  expect(screen.getByRole('status').textContent).toBe('Imported 3 mappings.');
  expect(screen.getByLabelText('To key 1').selectedOptions[0].text).toBe('illumination_decrement');
  expect(screen.getByLabelText('From key 2').selectedOptions[0].text).toBe('fn (alternate)');
  expect(screen.getByLabelText('To key 2').selectedOptions[0].text).toBe('illumination_increment');
  expect(screen.getByLabelText('From key 3').selectedOptions[0].text).toContain('section');

  unmount();
  render(<App />);
  expect(screen.getByLabelText('To key 3').selectedOptions[0].text).toBe('Custom HID key (0xFF0200000012)');
  expect(screen.getByText(/"HIDKeyboardModifierMappingDst": 0xFF0200000012/)).toBeTruthy();
});

it('leaves the existing mappings intact when pasted input is invalid', () => {
  const original = [{ from: '4', to: '5' }];
  localStorage.setItem('hidutil-keys', JSON.stringify(original));
  render(<App />);
  openImport();

  fireEvent.change(screen.getByLabelText('Config text'), { target: { value: '{"UserKeyMapping":[{}]}' } });
  fireEvent.click(screen.getByRole('button', { name: 'Import mappings' }));

  expect(screen.getByRole('alert').textContent).toContain('Mapping 1 must have both a source and a destination.');
  expect(screen.getByLabelText('From key 1').value).toBe('4');
  expect(JSON.parse(localStorage.getItem('hidutil-keys'))).toEqual(original);
});
