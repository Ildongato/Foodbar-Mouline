/** Date-limited announcements plus configured holidays, vacation and bridge days. */
export const closureDemoEnabled = false;

export type ClosureNotice = {
  title: string;
  message: string;
  detail: string;
  festive?: {
    from: string;
    through: string;
    reopens: { day: string; date: string };
  };
};

type TemporaryHours = {
  date: string;
  opens: string | null;
  closes: string | null;
  display: string;
};

type Announcement = {
  start: string;
  end: string;
  hours?: TemporaryHours;
  notice: ClosureNotice;
};

export const closureConfig: {
  timeZone: string;
  annualVacation: { start: string; end: string };
  exceptionalClosures: { start: string; end: string; reason: string }[];
  announcements: Announcement[];
} = {
  timeZone: 'Europe/Brussels',
  annualVacation: { start: '07-19', end: '07-30' },
  exceptionalClosures: [
    { start: '2026-12-25', end: '2027-01-03', reason: 'Kerstvakantie' },
  ],
  announcements: [
    {
      start: '2026-12-03',
      end: '2027-01-03',
      notice: {
        title: 'Gesloten van',
        message: 'Fijne feestdagen!',
        detail: 'Het hele Mouline-team',
        festive: {
          from: '25/12',
          through: '03/01',
          reopens: { day: 'maandag', date: '4 januari' },
        },
      },
    },
    {
      start: '2026-11-12',
      end: '2026-11-13',
      hours: {
        date: '2026-11-13',
        opens: '08:00',
        closes: '14:00',
        display: '8u tot 14u · enkel uithaal',
      },
      notice: {
        title: 'Vrijdag enkel uithaal',
        message:
          'Wegens een familiaal overlijden zijn we vrijdag 13 november enkel open voor uithaal van 8u tot 14u. Sorry voor het ongemak en bedankt voor uw begrip!',
        detail: 'Vrijdag 13 november 2026 · 8u–14u',
      },
    },
  ],
};

const fixedHolidays = [
  ['01-01', 'Nieuwjaar'],
  ['05-01', 'Dag van de Arbeid'],
  ['07-21', 'Nationale feestdag'],
  ['08-15', 'Onze-Lieve-Vrouw Hemelvaart'],
  ['11-01', 'Allerheiligen'],
  ['11-11', 'Wapenstilstand'],
  ['12-25', 'Kerstmis'],
] as const;

function shiftDate(date: string, days: number) {
  const value = new Date(`${date}T12:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

/** Gregorian Easter (Meeus/Jones/Butcher); date arithmetic stays in UTC. */
function easter(year: number) {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function statutoryHolidays(year: number) {
  const sunday = easter(year);
  return [
    ...fixedHolidays.map(([date, reason]) => ({
      date: `${year}-${date}`,
      reason,
    })),
    { date: shiftDate(sunday, 1), reason: 'Paasmaandag' },
    { date: shiftDate(sunday, 39), reason: 'Hemelvaart' },
    { date: shiftDate(sunday, 50), reason: 'Pinkstermaandag' },
  ].sort((a, b) => a.date.localeCompare(b.date));
}

export function closureReasons(date: string): string[] {
  const monthDay = date.slice(5);
  const { annualVacation } = closureConfig;
  // Client rule: Monday before a Tuesday holiday, Friday after a Thursday holiday.
  // Look up the adjacent date's year too, so New Year's Day is handled correctly.
  const weekday = new Date(`${date}T12:00:00Z`).getUTCDay();
  const adjacentDate =
    weekday === 1 ? shiftDate(date, 1) : weekday === 5 ? shiftDate(date, -1) : null;
  const bridgeDay =
    adjacentDate !== null &&
    statutoryHolidays(Number(adjacentDate.slice(0, 4))).some(
      (holiday) => holiday.date === adjacentDate,
    );
  return [
    ...closureConfig.exceptionalClosures
      .filter(({ start, end }) => date >= start && date <= end)
      .map(({ reason }) => reason),
    ...(monthDay >= annualVacation.start && monthDay <= annualVacation.end
      ? ['Jaarlijkse vakantie']
      : []),
    ...statutoryHolidays(Number(date.slice(0, 4)))
      .filter((holiday) => holiday.date === date)
      .map((holiday) => holiday.reason),
    ...(bridgeDay ? ['Brugdag'] : []),
  ];
}

export function brusselsDate(now: Date) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: closureConfig.timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const get = (type: string) => parts.find((part) => part.type === type)!.value;
  return `${get('year')}-${get('month')}-${get('day')}`;
}

export function getTemporaryOpeningHours(now: Date): TemporaryHours | null {
  const date = brusselsDate(now);
  const hours = closureConfig.announcements.find(
    ({ hours }) => hours?.date === date,
  )?.hours;
  if (hours) return hours;
  // An advance notice never closes the business before the actual holiday.
  return closureReasons(date).length
    ? { date, opens: null, closes: null, display: 'Gesloten' }
    : null;
}

function formatDate(date: string) {
  return new Intl.DateTimeFormat('nl-BE', {
    timeZone: closureConfig.timeZone,
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date(`${date}T12:00:00Z`));
}

/** No demo data enters the production calendar, regular hours or structured data. */
export function getClosureNotice(
  now: Date,
  demo = false,
): ClosureNotice | null {
  const date = brusselsDate(now);
  if (demo)
    return {
      title: 'Even gesloten',
      message:
        'Mouline is vandaag gesloten. We zien je graag terug vanaf morgen.',
      detail: `Demo · Uitzonderlijke sluiting · ${formatDate(date)}`,
    };
  const announcement = closureConfig.announcements.find(
    ({ start, end }) => date >= start && date <= end,
  );
  if (announcement) return announcement.notice;
  const reasons = closureReasons(date);
  if (!reasons.length) return null;
  let start = date;
  let end = date;
  const allReasons = new Set(reasons);
  // Combine adjacent holidays, bridge days and vacation, also across a year boundary.
  while (closureReasons(shiftDate(start, -1)).length)
    start = shiftDate(start, -1);
  while (closureReasons(shiftDate(end, 1)).length) end = shiftDate(end, 1);
  for (let day = start; day <= end; day = shiftDate(day, 1))
    closureReasons(day).forEach((reason) => allReasons.add(reason));
  return {
    title: 'Even gesloten',
    message:
      start === end
        ? 'Mouline is vandaag gesloten.'
        : `Mouline is vandaag gesloten. We zijn gesloten tot en met ${formatDate(end)}.`,
    detail: `${[...allReasons].join(' · ')} · ${formatDate(start)}${start !== end ? ` t.e.m. ${formatDate(end)}` : ''}`,
  };
}
