// JSON-LD: does it parse, has it what Google asks for, does it say things that the page does not show.
import { oneLine } from './lib.mjs';

/** Types with no visible result in Google any more. Unused markup does no harm. Source: developers.google.com/search/updates */
const RETIRED = {
  FAQPage: 'since 7 May 2026',
  HowTo: 'since September 2023',
  SpecialAnnouncement: 'since July 2025',
  Quiz: 'since January 2026',
  LearningResource: 'since September 2025',
  OccupationAggregationByEmployer: 'since September 2025',
};
/** What Google requires. A list inside means: one of these. Checked on Google's page of each type, December 2026. */
const REQUIRED = {
  Product: ['name', ['offers', 'review', 'aggregateRating']],
  Event: ['name', 'startDate', 'location'],
  JobPosting: ['title', 'description', 'datePosted', 'hiringOrganization', ['jobLocation', 'applicantLocationRequirements']],
  Recipe: ['name', 'image'],
  VideoObject: ['name', 'thumbnailUrl', 'uploadDate'],
  BreadcrumbList: ['itemListElement'],
  SoftwareApplication: ['name', 'offers', ['aggregateRating', 'review']],
  Course: ['name', 'description'],
};
/** An organization that talks about itself. */
const BUSINESS =
  /(Organization|Business|Store|Shop|Corporation|School|University|College|Clinic|Hospital|Dentist|Physician|Restaurant|Cafe|Bakery|Hotel|Attorney|Agency|Salon|Gym|Plumber|Electrician|Contractor|Preschool|LegalService|FinancialService|ProfessionalService|LodgingBusiness|AutoRepair|AutoDealer)$/;

const listOf = (value) => (Array.isArray(value) ? value : value === undefined || value === null ? [] : [value]);
const typesOf = (node) => listOf(node['@type']).map((t) => String(t).replace(/^https?:\/\/schema\.org\//, ''));

/** Every object with a type, also in lists, in `@graph` and inside others. `parent` is the object around it. */
export function nodesOf(value, parent = null, out = []) {
  for (const node of listOf(value)) {
    if (!node || typeof node !== 'object') continue;
    if (node['@type']) out.push({ node, parent, types: typesOf(node) });
    for (const [key, inner] of Object.entries(node))
      if (inner && typeof inner === 'object') nodesOf(inner, node['@type'] ? node : parent, out, key);
  }
  return out;
}

const digits = (text) => String(text).replace(/\D/g, '');

export function checkMarkup(doc, url, r) {
  const nodes = [];
  const broken = [];
  for (const { text } of doc.jsonld) {
    if (!text.trim()) continue;
    try {
      nodes.push(
        ...nodesOf(JSON.parse(text.replace(/^\s*(<!--|\/\*<!\[CDATA\[\*\/|\/\/<!\[CDATA\[)|(-->|\/\*\]\]>\*\/|\/\/\]\]>)\s*$/g, ''))),
      );
    } catch (error) {
      const at = Number(/position (\d+)/.exec(error.message)?.[1]);
      broken.push(Number.isInteger(at) ? `near: ${oneLine(text.slice(Math.max(0, at - 40), at + 20))}` : error.message.slice(0, 120));
    }
  }
  const types = [...new Set(nodes.flatMap((n) => n.types))];
  if (broken.length) r.fail('JSON-LD does not parse', 'Google cannot use this block at all', broken);
  if (!nodes.length) return { types };
  if (!broken.length) r.pass('JSON-LD parses');
  r.info('markup on the page', types.join(', '));

  const retired = types.filter((t) => RETIRED[t]);
  if (retired.length)
    r.info(
      'markup without a result',
      'Google shows nothing for it any more. It does no harm',
      retired.map((t) => `${t}: ${RETIRED[t]}`),
    );

  const missing = [];
  const past = [];
  const now = Date.now();
  for (const { node, parent, types: own } of nodes) {
    const name = typeof node.name === 'string' ? node.name : (node.title ?? '');
    for (const type of own) {
      // A product or event that another object only points to does not need everything.
      if (
        !REQUIRED[type] ||
        (parent && !['BreadcrumbList', 'VideoObject'].includes(type)) ||
        (node['@id'] && Object.keys(node).length <= 2)
      )
        continue;
      const gaps = REQUIRED[type]
        .filter((need) => ![need].flat().some((key) => node[key] !== undefined && node[key] !== ''))
        .map((need) => [need].flat().join(' or '));
      if (gaps.length) missing.push(`${type}${name ? ` "${String(name).slice(0, 40)}"` : ''}: ${gaps.join(', ')}`);
    }
    for (const key of ['validThrough', 'priceValidUntil'])
      if (Date.parse(node[key]) < now - 864e5) past.push(`${own.join('+')} ${key} ${node[key]}`);
  }
  if (missing.length) r.look('markup lacks a field', 'Google needs it for the rich result. The page itself does not suffer', missing);
  else r.pass('markup has the needed fields');
  if (past.length) r.look('date in the past', 'Google may stop showing the offer or job', past);

  const stars = nodes.filter((n) => !n.parent && n.types.some((t) => BUSINESS.test(t)) && (n.node.aggregateRating || n.node.review));
  if (stars.length)
    r.look(
      'stars for yourself',
      'Google shows no stars when a business marks up reviews about itself on its own site',
      stars.map((n) => `${n.types.join('+')} "${n.node.name ?? ''}"`),
    );

  // Prices that a visitor cannot see
  const shown = doc.text
    .replace(/\d{1,3}(?:[.,\s\u00a0'’]\d{2,3})+(?!\d)/g, (n) => `${n} ${n.replace(/\D/g, '')} `)
    .replace(/[.,]00?(?=\D|$)/g, '');
  const hidden = nodes
    .filter((n) => n.types.includes('Offer') && n.node.price !== undefined && Number(n.node.price) > 0)
    .map((n) => String(n.node.price))
    .filter((price) => {
      const plain = price.replace(/[.,]00?$/, '');
      const numbers = shown.replace(/\D+/g, ' ').split(' ');
      // 1299.9 stands on the page as 1.299,90 or 1,299.90.
      const spellings = [digits(plain), digits(Number(price).toFixed(2))];
      return !shown.includes(plain) && !shown.includes(plain.replace('.', ',')) && !spellings.some((s) => numbers.includes(s));
    });
  if (hidden.length)
    r.look('price is not on the page', 'markup may only say what visitors can see. The text without JavaScript does not have it', [
      ...new Set(hidden),
    ]);
  return { types };
}
