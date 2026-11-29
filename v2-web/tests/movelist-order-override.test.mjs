import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const o = JSON.parse(fs.readFileSync(new URL('../src/data/movelist-order-override-v74.json', import.meta.url), 'utf8'));
const fill = JSON.parse(fs.readFileSync(new URL('../src/data/SF6DNA_ALL32_OFFICIAL_MOVE_FILL_20261125.json', import.meta.url), 'utf8')).byCharacter;
for (const [slug, c] of Object.entries(o.characters)) {
  test(`${slug}: override is a permutation (no loss/duplicate)`, () => {
    const orig = fill[slug].filter((x) => x.t === c.category).map((x) => x.k).sort();
    assert.deepEqual([...c.orderedKeys].sort(), orig);
    assert.equal(new Set(c.orderedKeys).size, c.orderedKeys.length);
  });
  test(`${slug}: moved keys keep their entries`, () => {
    for (const k of c.movedKeys) assert.ok(c.orderedKeys.includes(k));
  });
}
test('ken: 火砕蹴 3 keys are last, mai: 飛翔龍炎陣 after 必殺忍蜂', () => {
  const ken = o.characters.ken.orderedKeys;
  assert.deepEqual(ken.slice(-3), ['ken:web:327', 'ken:web:330', 'ken:web:333']);
  const name = (k) => fill.mai.find((x) => x.k === k).n;
  const mai = o.characters.mai.orderedKeys.map(name);
  assert.ok(mai.findLastIndex((n) => n.includes('必殺忍蜂') && !n.includes('超')) < mai.findIndex((n) => n.includes('飛翔龍炎陣')));
});
