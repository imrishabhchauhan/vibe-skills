// The five skills must work beside each other: every skill names its neighbors, and no rule stands in two of them.
import assert from 'node:assert/strict';
import { cpSync, existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { SKILLS, differences, newest, versionOf } from '../tools/copy-skills.mjs';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const folder = (skill) => join(root, 'skills', skill);
const work = mkdtempSync(join(tmpdir(), 'family-test-'));
after(() => rmSync(work, { recursive: true, force: true }));

test('exactly these five skills are here, each with its map, its license and a version', () => {
  assert.deepEqual(readdirSync(join(root, 'skills')).sort(), [...SKILLS].sort());
  for (const skill of SKILLS) {
    assert.match(versionOf(folder(skill)), /^\d+\.\d+\.\d+$/);
    assert.ok(existsSync(join(folder(skill), 'LICENSE.txt')), skill);
  }
});

test('each skill says where it ends and names the skills beside it', () => {
  const neighbors = {
    'vibe-ui': ['vibe-performance', 'vibe-security', 'vibe-copywriting', 'vibe-seo'],
    'vibe-performance': ['vibe-ui', 'vibe-security', 'vibe-seo'],
    'vibe-security': ['vibe-ui', 'vibe-performance', 'vibe-seo'],
    'vibe-copywriting': ['vibe-ui', 'vibe-performance', 'vibe-seo'],
    'vibe-seo': ['vibe-ui', 'vibe-performance', 'vibe-security', 'vibe-copywriting'],
  };
  for (const [skill, names] of Object.entries(neighbors)) {
    const border = /^\*\*Where this skill ends.*$/m.exec(readFileSync(join(folder(skill), 'SKILL.md'), 'utf8'))?.[0] ?? '';
    for (const name of names) assert.ok(border.includes(`\`${name}\``), `${skill} does not name ${name} where it ends`);
  }
});

/** Long sentences that stand in two skills. The few house rules about the skill itself are the same on purpose. */
function repeated(texts) {
  const HOUSE =
    /home folder|this skill|not in the project|environment variables and are not printed|depend on the answer|script could not tell/i;
  const seen = new Map();
  const found = [];
  for (const [skill, all] of texts)
    for (const part of all.split(/(?<=[.!?])\s+|\n|\|/)) {
      const sentence = part
        .replace(/[*`#-]/g, '')
        .trim()
        .toLowerCase();
      if (sentence.length < 60 || HOUSE.test(sentence)) continue;
      if (seen.has(sentence) && seen.get(sentence) !== skill) found.push(`${seen.get(sentence)} and ${skill}: ${sentence}`);
      seen.set(sentence, skill);
    }
  return found;
}
const allText = (skill) =>
  ['SKILL.md', ...readdirSync(join(folder(skill), 'references')).map((f) => join('references', f))]
    .map((f) => readFileSync(join(folder(skill), f), 'utf8').replace(/^---[\s\S]*?\n---\r?\n/, ''))
    .join('\n');

test('no rule stands in two skills', () => {
  const texts = SKILLS.map((skill) => [skill, allText(skill)]);
  assert.deepEqual(repeated(texts), []);
  const planted = 'A button that waits for the server keeps its size and shows that it works.';
  texts[0][1] += `\n- ${planted}`;
  texts[2][1] += `\n- ${planted}`;
  assert.equal(repeated(texts).length, 1, 'the check must find a planted repeat');
});

test('the comparison finds a changed, a missing and an extra file, and takes the newest version', () => {
  const [skill] = SKILLS;
  const copy = join(work, 'copy');
  cpSync(folder(skill), copy, { recursive: true });
  assert.deepEqual(differences(copy, folder(skill)), []);
  writeFileSync(join(copy, 'SKILL.md'), 'changed');
  writeFileSync(join(copy, 'extra.md'), 'x');
  rmSync(join(copy, 'LICENSE.txt'));
  assert.deepEqual(differences(copy, folder(skill)).sort(), ['LICENSE.txt', 'SKILL.md', 'extra.md']);
  assert.equal(newest('a refs/tags/v1.9.0\nb refs/tags/v1.10.0\nc refs/tags/v1.10.0-beta\nd refs/tags/v1.2.12'), '1.10.0');
});
