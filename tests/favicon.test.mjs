import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('the Career Journey root favicon has valid entries and is declared in HTML', () => {
  const icon = readFileSync(new URL('../public/favicon.ico', import.meta.url));
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /<link rel="icon" href="\/favicon\.ico" sizes="16x16 32x32 48x48" type="image\/x-icon"\s*\/>/);
  assert.equal(icon.readUInt16LE(0), 0);
  assert.equal(icon.readUInt16LE(2), 1);
  assert.equal(icon.readUInt16LE(4), 3);
  const sizes = [];
  for (let n = 0; n < 3; n++) {
    const entry = 6 + n * 16;
    const width = icon[entry], height = icon[entry + 1];
    assert.equal(width, height);
    const length = icon.readUInt32LE(entry + 8);
    const offset = icon.readUInt32LE(entry + 12);
    assert.ok(length > 0 && offset >= 54 && offset + length <= icon.length);
    assert.equal(icon.subarray(offset, offset + 8).toString('hex'), '89504e470d0a1a0a');
    assert.equal(icon.readUInt32BE(offset + 16), width);
    assert.equal(icon.readUInt32BE(offset + 20), height);
    sizes.push(width);
  }
  assert.deepEqual(sizes.sort((a,b) => a-b), [16,32,48]);
});
