import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';

// Exercise the pure modules without introducing a test framework or browser dependency.
async function loadModule(path) {
  const input = await readFile(new URL(path, import.meta.url), 'utf8');
  const { outputText } = ts.transpileModule(input, {
    compilerOptions: {
      module: ts.ModuleKind.ESNext,
      target: ts.ScriptTarget.ES2022,
    },
  });
  return import(
    `data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`
  );
}
const calendar = await loadModule('../lib/closures.ts');
const delivery = await loadModule('../lib/contact-delivery.ts');

for (const year of [2024, 2025, 2026, 2027, 2030, 2100]) {
  const days = calendar.statutoryHolidays(year);
  assert.equal(days.length, 10);
  assert.equal(new Set(days.map((day) => day.date)).size, 10);
  for (const { date, reason } of days)
    assert(calendar.closureReasons(date).includes(reason));
}
assert.deepEqual(
  calendar
    .statutoryHolidays(2026)
    .filter((d) =>
      ['Paasmaandag', 'Hemelvaart', 'Pinkstermaandag'].includes(d.reason),
    )
    .map((d) => d.date),
  ['2026-04-06', '2026-05-14', '2026-05-25'],
);
assert.deepEqual(
  calendar
    .statutoryHolidays(2027)
    .filter((d) =>
      ['Paasmaandag', 'Hemelvaart', 'Pinkstermaandag'].includes(d.reason),
    )
    .map((d) => d.date),
  ['2027-03-29', '2027-05-06', '2027-05-17'],
);
assert.deepEqual(calendar.closureReasons('2026-07-18'), []);
assert(calendar.closureReasons('2026-07-19').includes('Jaarlijkse vakantie'));
assert(calendar.closureReasons('2031-07-30').includes('Jaarlijkse vakantie'));
assert.deepEqual(calendar.closureReasons('2026-07-31'), []);
// Regression: Wednesday 11 November closes only that day, never Thursday 12th.
assert.deepEqual(calendar.closureReasons('2026-11-10'), []);
assert.deepEqual(calendar.closureReasons('2026-11-11'), ['Wapenstilstand']);
assert.deepEqual(calendar.closureReasons('2026-11-12'), []);
assert.deepEqual(calendar.closureReasons('2026-11-13'), []);
assert.equal(calendar.closureDemoEnabled, false);
assert.deepEqual(calendar.getClosureNotice(new Date('2026-11-11T12:00:00Z')), {
  title: 'Even gesloten',
  message: 'Mouline is vandaag gesloten.',
  detail: 'Wapenstilstand · 11 november 2026',
});
// Brussels midnight: the holiday ends at 23:00 UTC in November.
assert(calendar.getClosureNotice(new Date('2026-11-11T22:59:59Z')));
// The one-off announcement is informational, not a full-day closure.
const takeawayNotice = {
  title: 'Vrijdag enkel uithaal',
  message:
    'Wegens een familiaal overlijden zijn we vrijdag 13 november enkel open voor uithaal van 8u tot 14u. Sorry voor het ongemak en bedankt voor uw begrip!',
  detail: 'Vrijdag 13 november 2026 · 8u–14u',
};
for (const instant of [
  '2026-11-11T23:00:00Z', // Thursday 00:00 in Brussels
  '2026-11-12T09:24:00Z',
  '2026-11-12T23:00:00Z', // Friday 00:00 in Brussels
  '2026-11-13T07:00:00Z',
  '2026-11-13T13:00:00Z', // Still displayed after takeaway hours, as requested
  '2026-11-13T22:59:59Z',
])
  assert.deepEqual(calendar.getClosureNotice(new Date(instant)), takeawayNotice, instant);
assert.equal(calendar.getClosureNotice(new Date('2026-11-13T23:00:00Z')), null);
assert.equal(calendar.getClosureNotice(new Date('2026-11-14T12:00:00Z')), null);
assert.equal(calendar.getClosureNotice(new Date('2027-11-13T12:00:00Z')), null);
assert.equal(calendar.getTemporaryOpeningHours(new Date('2026-11-12T22:59:59Z')), null);
for (const instant of ['2026-11-12T23:00:00Z', '2026-11-13T12:00:00Z', '2026-11-13T22:59:59Z'])
  assert.deepEqual(calendar.getTemporaryOpeningHours(new Date(instant)), {
    date: '2026-11-13',
    opens: '08:00',
    closes: '14:00',
    display: '8u tot 14u · enkel uithaal',
  });
assert.equal(calendar.getTemporaryOpeningHours(new Date('2026-11-13T23:00:00Z')), null);
assert.equal(calendar.getTemporaryOpeningHours(new Date('2027-11-13T12:00:00Z')), null);
// Tuesday -> Monday bridge; Thursday -> Friday bridge, including movable holidays.
for (const date of ['2025-11-10', '2027-11-12', '2026-05-15', '2027-05-07', '2026-01-02', '2029-12-31'])
  assert(calendar.closureReasons(date).includes('Brugdag'), date);
// No added day for Monday, Wednesday, Friday, Saturday or Sunday holidays.
for (const date of ['2024-11-08', '2024-11-12', '2025-11-12', '2026-12-24', '2026-08-14', '2026-08-17', '2026-10-30', '2026-11-02'])
  assert.deepEqual(calendar.closureReasons(date), [], date);
assert.deepEqual(calendar.closureReasons('2026-12-28'), ['Kerstvakantie']);
// The festive notice runs ahead of the actual closure and expires at Brussels midnight.
assert.equal(calendar.getClosureNotice(new Date('2026-12-02T22:59:59Z')), null);
for (const instant of [
  '2026-12-02T23:00:00Z',
  '2026-12-03T10:00:00Z',
  '2026-12-24T22:59:59Z',
  '2026-12-24T23:00:00Z',
  '2026-12-31T23:00:00Z',
  '2027-01-03T22:59:59Z',
]) {
  const notice = calendar.getClosureNotice(new Date(instant));
  assert.equal(notice.title, 'Gesloten van', instant);
  assert.equal(notice.message, 'Fijne feestdagen!');
  assert.equal(notice.detail, 'Het hele Mouline-team');
  assert.deepEqual(notice.festive, {
    from: '25/12',
    through: '03/01',
    reopens: { day: 'maandag', date: '4 januari' },
  });
}
for (const instant of ['2027-01-03T23:00:00Z', '2027-01-04T08:00:00Z', '2027-12-03T10:00:00Z'])
  assert.equal(calendar.getClosureNotice(new Date(instant)), null, instant);
for (const instant of ['2026-12-03T10:00:00Z', '2026-12-24T22:59:59Z', '2027-01-03T23:00:00Z'])
  assert.equal(calendar.getTemporaryOpeningHours(new Date(instant)), null, instant);
for (const date of ['2026-12-25', '2026-12-26', '2026-12-27', '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03']) {
  assert(calendar.closureReasons(date).includes('Kerstvakantie'), date);
  assert.equal(calendar.getTemporaryOpeningHours(new Date(`${date}T12:00:00Z`)).opens, null, date);
}
assert.equal(calendar.getTemporaryOpeningHours(new Date('2026-12-24T23:00:00Z')).opens, null);
assert.equal(calendar.getTemporaryOpeningHours(new Date('2027-01-03T22:59:59Z')).opens, null);
assert.deepEqual(calendar.closureReasons('2027-01-04'), []);
assert(!calendar.closureReasons('2027-12-28').includes('Kerstvakantie'));
const tuesdayBridge = calendar.getClosureNotice(new Date('2025-11-10T12:00:00Z'));
assert.match(tuesdayBridge.detail, /10 november 2025 t.e.m. 11 november 2025/);
const newYearBridge = calendar.getClosureNotice(new Date('2029-12-31T12:00:00Z'));
assert.match(newYearBridge.detail, /31 december 2029 t.e.m. 1 januari 2030/);
assert.equal(
  calendar.brusselsDate(new Date('2026-12-31T23:30:00Z')),
  '2027-01-01',
);
assert.equal(
  calendar.brusselsDate(new Date('2026-07-18T22:30:00Z')),
  '2026-07-19',
);
assert.equal(calendar.getClosureNotice(new Date('2026-09-24T12:00:00Z')), null);
assert.match(
  calendar.getClosureNotice(new Date('2026-09-24T12:00:00Z'), true).detail,
  /^Demo/,
);
const bridge = calendar.getClosureNotice(new Date('2027-05-06T12:00:00Z'));
assert.match(bridge.detail, /Hemelvaart · Brugdag/);
assert.match(bridge.message, /7 mei 2027/);
assert.match(
  calendar.getClosureNotice(new Date('2026-07-21T12:00:00Z')).detail,
  /19 juli 2026 t.e.m. 30 juli 2026/,
);

const values = {
  intent: 'Andere vraag',
  name: ' Test ',
  email: ' test@example.com ',
  phone: '0312345678',
  date: '2026-10-01',
  time: '10:00',
  partySize: '4',
  occasion: '',
  message: 'Een testbericht.',
  website: '',
};
const original = structuredClone(values);
// Test-only URL passed to an injected fetch function: no network or mail is sent.
const testEndpoint = 'https://formspree.io/f/testonly';
let sent;
const success = await delivery.sendContact(
  testEndpoint,
  values,
  'test-id',
  async (url, request) => {
    sent = { url, ...request, body: JSON.parse(request.body) };
    return Response.json({ ok: true });
  },
);
assert.match(success, /Bedankt/);
assert.equal(sent.method, 'POST');
assert.equal(sent.headers.Accept, 'application/json');
assert.equal(sent.headers['Idempotency-Key'], undefined);
assert.equal(sent.body.email, 'test@example.com');
assert.equal(sent.body._gotcha, '');
assert.equal(sent.body.date, undefined); // stale hidden fields must not leak into another intent
assert.equal(sent.body.time, undefined);
await assert.rejects(
  delivery.sendContact('', values, 'test-id'),
  /nog niet beschikbaar/,
);
await assert.rejects(
  delivery.sendContact(testEndpoint, values, 'test-id', async () =>
    Response.json(
      { errors: [{ field: 'email', message: 'Invalid email' }] },
      { status: 422 },
    ),
  ),
  (error) => Boolean(error.fields.email),
);
await assert.rejects(
  delivery.sendContact(testEndpoint, values, 'test-id', async () =>
    Response.json({ error: 'Unavailable' }, { status: 503 }),
  ),
  /gegevens blijven ingevuld/,
);
await assert.rejects(
  delivery.sendContact(testEndpoint, values, 'test-id', async () =>
    Response.json({}),
  ),
  /Versturen lukt/,
);
await assert.rejects(
  delivery.sendContact(testEndpoint, values, 'test-id', async () => {
    throw new TypeError('Network unavailable');
  }),
  /Network unavailable/,
);
assert.deepEqual(values, original);
console.log(
  'Passed: statutory holidays, timezone and vacation boundaries, bridge-day ranges, demo isolation, Formspree POST/Reply-To/honeypot, success/error and input preservation. No email sent.',
);

// Own-host endpoint must explicitly acknowledge delivery; HTTP 200 alone is insufficient.
for (const response of [{}, {ok:false}]) {
  await assert.rejects(delivery.sendContact('/nieuw/api/contact.php', values, 'request-id', async()=>Response.json(response)), /Versturen lukt/);
}
assert.equal(await delivery.sendContact('/nieuw/api/contact.php', values, 'request-id', async(url, request)=>{
  assert.equal(request.headers['Idempotency-Key'], 'request-id');
  assert.equal(JSON.parse(request.body).website, '');
  return Response.json({ok:true, message:'Ontvangen door server'});
}), 'Ontvangen door server');
console.log('Own-host delivery acknowledgement and idempotency header passed.');
