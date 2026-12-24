// The skills folder holds copies of seven released skills. They are changed in their own projects, never here.
//   node tools/copy-skills.mjs            take the newest release of each skill
//   node tools/copy-skills.mjs --check    are the copies the same as the release that they name? Exit 1 if not
//   node tools/copy-skills.mjs --local    take them from the folders beside this one, to test before a release
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const SKILLS = ['vibe-ui', 'vibe-performance', 'vibe-security', 'vibe-copywriting', 'vibe-seo', 'vibe-researcher', 'vibe-marketing'];
const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const address = (skill) => `https://github.com/imrishabhchauhan/${skill}.git`;

function git(...args) {
  const r = spawnSync('git', args, { encoding: 'utf8', windowsHide: true });
  if (r.status !== 0) throw new Error(`git ${args[0]}: ${r.stderr.trim()}`);
  return r.stdout;
}

export const versionOf = (folder) => /^\s+version: "([^"]+)"/m.exec(readFileSync(join(folder, 'SKILL.md'), 'utf8'))?.[1];

/** The newest tag of the form v1.2.3. */
export function newest(tags) {
  const versions = [...tags.matchAll(/refs\/tags\/v(\d+)\.(\d+)\.(\d+)$/gm)].map((m) => m.slice(1).map(Number));
  versions.sort((a, b) => b[0] - a[0] || b[1] - a[1] || b[2] - a[2]);
  return versions[0]?.join('.');
}

const files = (folder) =>
  readdirSync(folder, { recursive: true })
    .map((name) => String(name).replaceAll('\\', '/'))
    .filter((name) => statSync(join(folder, name)).isFile())
    .sort();
const text = (file) => readFileSync(file, 'latin1').replaceAll('\r\n', '\n');

/** Names of files that are missing, extra or different. */
export function differences(copy, original) {
  const [a, b] = [existsSync(copy) ? files(copy) : [], files(original)];
  return [...new Set([...a, ...b])].filter(
    (name) => !a.includes(name) || !b.includes(name) || text(join(copy, name)) !== text(join(original, name)),
  );
}

function main() {
  const check = process.argv.includes('--check');
  const local = process.argv.includes('--local');
  const work = mkdtempSync(join(tmpdir(), 'vibe-skills-'));
  let wrong = 0;
  try {
    for (const skill of SKILLS) {
      const copy = join(ROOT, 'skills', skill);
      let original = join(dirname(ROOT), skill, 'skills', skill);
      if (!local) {
        const version = check ? versionOf(copy) : newest(git('ls-remote', '--tags', address(skill)));
        git('-c', 'advice.detachedHead=false', 'clone', '-q', '--depth', '1', '--branch', `v${version}`, address(skill), join(work, skill));
        original = join(work, skill, 'skills', skill);
      }
      const changed = differences(copy, original);
      if (changed.length && !check) {
        rmSync(copy, { recursive: true, force: true });
        cpSync(original, copy, { recursive: true });
      }
      if (changed.length && check) wrong++;
      const state = !changed.length ? 'the same' : check ? `DIFFERENT: ${changed.join(', ')}` : `${changed.length} files taken over`;
      console.log(`${skill} ${versionOf(original)}  ${state}`);
    }
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
  process.exitCode = wrong ? 1 : 0;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) main();
