#!/usr/bin/env node
// Changes its mind halfway through an animation, as people do, and measures what the page does.
import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { CannotCheck, launch, samePage, showUrl, signIn, sleep, toUrl } from './lib/browser.mjs';

const USAGE = `Usage: node interrupt.mjs <url or file.html> [options]
  --click <selector>     what opens the menu, dialog or panel; repeat for more. Without it: every element with
                         aria-haspopup or aria-expanded, and every <summary>; one of each kind, at most 6
  --width <number>       default 1440; under 700 acts as a phone
  --wait <selector>      wait until this is on the page
  --header "Name: env:X" value from the environment variable X, sent only to the page's own origin
  --storage <file>       cookies and localStorage, as saved by Playwright's storageState
  --browser <path>       browser to use; --no-sandbox only for pages you trust, in containers
  --json                 results as data
It really clicks. Use demo data, and never point --click at something that sends, pays or deletes.
Exit 0 nothing found, 1 findings, 2 a trigger or the page could not be checked.`;

const MOST = 6;
const SLOW = 0.2;
const FIX = {
  jump: 'keyframes start from their first frame: use a transition between two states (motion, Interruption)',
  lock: 'delete the isAnimating guard or the disabled trigger; change the state on the click',
  blocked: 'pointer-events: none on the closing layer from the first moment',
};
const script = readFileSync(new URL('./lib/interrupt-page.js', import.meta.url), 'utf8');
const plain = (text) => String(text).replace(/[\u0000-\u001f\u007f-\u009f]+/g, ' ');

// All events go out at once and in order: the answers are only waited for at the end.
function click(page, { x, y }, times = 1) {
  const event = { x, y, button: 'left', clickCount: 1 };
  const both = [
    { ...event, type: 'mousePressed', buttons: 1 },
    { ...event, type: 'mouseReleased' },
  ];
  return Promise.all(Array.from({ length: times }, () => both.map((e) => page.send('Input.dispatchMouseEvent', e))).flat());
}

// Opens or closes, and says if anything happened. Closing: a click on the trigger or on what covers it, else Escape.
async function run(page, act) {
  await page.call('begin');
  await act();
  await page.call('settled');
  return page.call('motion');
}

async function checkTrigger(page, selector, index) {
  const name = await page.call('choose', selector, index);
  if (!name) throw new CannotCheck(`"${selector}" is not on the page.`);
  await page.frames();
  const speed = (rate) => page.send('Animation.setPlaybackRate', { playbackRate: rate });
  const spot = await page.call('spot');
  const result = { trigger: plain(name), findings: [], notes: [] };
  if (spot.cover) return { ...result, skipped: `${plain(spot.cover)} covers it.` };
  const press = () => click(page, spot);
  const escape = () => page.press('Escape', 27);

  const opened = await run(page, press);
  await page.call('keepOpen');
  if (opened.unseen) result.notes.push('a pseudo-element moves here, such as ::details-content or ::view-transition: not measured');
  if (!opened.changed && opened.unseen) return result;
  if (!opened.changed)
    return {
      ...result,
      notes: ['no movement seen, so nothing to interrupt (movement inside ::details-content is not visible to this script)'],
    };
  let close = press;
  let closed = await run(page, close);
  if (!closed.changed) {
    close = escape;
    closed = await run(page, close);
  }
  if (!closed.changed) return { ...result, skipped: 'neither a second click nor Escape closes it.' };
  await page.call('keepShut');
  // Only now are both ends known. Elements that are new at each opening get their first look here.
  await run(page, press);
  await page.call('keepOpen');
  const covered = (await page.call('spot')).cover;
  await run(page, close);
  await page.call('keepShut');
  const movers = await page.call('movers');
  result.open = opened.ms;
  result.close = closed.ms;
  if (!movers.length) return { ...result, notes: [...result.notes, 'nothing travels far enough to jump'] };

  const turn = async (opening) => {
    const [first, second] = opening ? [close, press] : [press, close];
    if (opening) await run(page, press);
    await speed(SLOW);
    await page.call('begin');
    await first();
    const half = await page.call('halfway', !opening);
    let blocked = null;
    if (half) {
      if (opening) blocked = (await page.call('spot')).cover;
      await second();
      await page.call('settled', 300, 6000);
    }
    await speed(1);
    await page.call('settled');
    return { half, blocked, jumps: half ? await page.call('jumps', opening) : [] };
  };
  const reset = async (wanted) => {
    if ((await page.call('isOpen')) !== wanted) await run(page, wanted ? press : close);
  };

  const words = { opacity: 'opacity', x: 'position', y: 'position', w: 'width', h: 'height' };
  const say = (jumps, when) => {
    for (const j of new Map(jumps.map((j) => [`${j.what} ${words[j.prop]}`, j])).values())
      result.findings.push({
        rule: 'jump',
        what: plain(j.what),
        measured: `${when}: ${words[j.prop]} jumps from ${Math.round(j.from * 100)}% to ${Math.round(j.to * 100)}% open in one frame`,
      });
  };
  const back = await turn(false);
  if (back.half) say(back.jumps, 'closed while opening');
  else result.notes.push('opening is too short or not driven by the browser: not interrupted');
  await reset(false);

  const again = await turn(true);
  if (again.blocked)
    result.findings.push({
      rule: 'blocked',
      what: plain(again.blocked),
      measured: 'still catches clicks while it closes; the page behind cannot be used',
    });
  else if (again.half) say(again.jumps, 'opened while closing');
  else result.notes.push('closing is too short or not driven by the browser: not interrupted');
  await reset(false);

  // Two clicks at the same moment from shut must end shut. Sent without waiting, so a slow computer changes nothing.
  if (covered || close !== press)
    result.notes.push('quick clicks not tested: the open layer covers the trigger, or a click does not close it');
  else if (!(await page.call('isOpen'))) {
    await page.call('begin');
    await click(page, spot, 2);
    await page.call('settled', 400, 4000);
    if (await page.call('isOpen'))
      result.findings.push({
        rule: 'lock',
        what: result.trigger,
        measured: 'two quick clicks end open, not shut: the second one was ignored',
      });
  }
  return result;
}

async function main() {
  const text = { type: 'string' };
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      click: { ...text, multiple: true },
      width: { ...text, default: '1440' },
      wait: text,
      header: { ...text, multiple: true },
      storage: text,
      browser: text,
      'no-sandbox': { type: 'boolean' },
      json: { type: 'boolean' },
      help: { type: 'boolean' },
    },
  });
  if (values.help || positionals.length !== 1) {
    console.log(USAGE);
    return values.help ? 0 : 2;
  }
  const width = Number(values.width);
  if (!(width >= 200 && width <= 3840)) throw new CannotCheck('--width takes a number from 200 to 3840.');
  const url = toUrl(positionals[0]);
  const browser = await launch({ path: values.browser, noSandbox: values['no-sandbox'] });
  const results = [];
  try {
    const fresh = async () => {
      const page = await browser.newPage(script);
      await signIn(page, { url, header: values.header, storage: values.storage });
      await page.viewport(width, width < 700 ? 844 : 900, width < 700);
      const { status } = await page.goto(url);
      if (status >= 400) throw new CannotCheck(`The server answered with status ${status}.`);
      if (!samePage(page.response?.url ?? url, url)) throw new CannotCheck(`The server sent the browser to ${showUrl(page.response.url)}.`);
      if (values.wait) await waitFor(page, values.wait);
      await page.send('Animation.enable');
      await page.call('settled');
      return page;
    };
    let jobs = (values.click ?? []).map((selector) => ({ selector, index: 0 }));
    if (!jobs.length) {
      const all = await (await fresh()).call('triggers');
      // Twenty rows of one accordion are one component: the first of each kind is enough.
      const found = [...new Map(all.toReversed().map((t) => [t.name, t])).values()].toReversed();
      if (!found.length) throw new CannotCheck('No element with aria-haspopup or aria-expanded and no <summary>. Name one with --click.');
      if (found.length > MOST)
        console.error(`${found.length} kinds of trigger found, the first ${MOST} are checked. Name others with --click.`);
      jobs = found.slice(0, MOST).map(({ index, label }) => ({ selector: null, index, label }));
    }
    // One new page for each trigger, so that no state is left from the one before.
    for (const { selector, index, label } of jobs) {
      try {
        results.push({ label: plain(label ?? selector), ...(await checkTrigger(await fresh(), selector, index)) });
      } catch (error) {
        if (process.env.DEBUG) console.error(error);
        results.push({ label: plain(label ?? selector), findings: [], notes: [], skipped: error.message });
      }
    }
  } finally {
    await browser.close();
  }
  const found = results.flatMap((r) => r.findings);
  if (values.json) console.log(JSON.stringify(results, null, 2));
  else {
    console.log(`${showUrl(url)} at ${width}px`);
    for (const r of results) {
      const times = r.open === undefined ? '' : ` (opens in ${r.open} ms, closes in ${r.close} ms)`;
      console.log(`\n${r.trigger ?? ''} "${r.label}"${times}`);
      if (r.skipped) console.log(`  COULD NOT CHECK: ${plain(r.skipped)} This is not a pass.`);
      for (const f of r.findings) console.log(`  ${f.rule}: ${f.what}: ${f.measured}\n    Fix: ${FIX[f.rule]}`);
      for (const n of r.notes) console.log(`  Note: ${n}`);
      if (!r.skipped && !r.findings.length && !r.notes.length) console.log('  Turns around from where it is.');
    }
    console.log(
      '\nNot checked: dragging, a real finger, where focus goes, reduced motion, things that open on hover. Each result is one press in each direction.',
    );
  }
  return results.some((r) => r.skipped) ? 2 : found.length ? 1 : 0;
}

async function waitFor(page, selector) {
  for (let i = 0; i < 75; i += 1) {
    if (await page.call('has', selector)) return;
    await sleep(200);
  }
  throw new CannotCheck(`"${selector}" did not appear within 15 seconds.`);
}

main().then(
  (code) => {
    process.exitCode = code;
  },
  (error) => {
    console.error(`Could not check: ${error.message}`);
    if (process.env.DEBUG) console.error(error);
    process.exitCode = 2;
  },
);
