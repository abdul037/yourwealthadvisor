// Lets people say when something happened in typed entries ("yesterday", "last Friday").

const DAY_MS = 24 * 60 * 60 * 1000;
const UAE_OFFSET_MS = 4 * 60 * 60 * 1000;

/** The day as milliseconds at midnight UTC, or null if it is not a real yyyy-MM-dd date. */
const parseDay = (value: unknown): number | null => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const time = Date.parse(`${value}T00:00:00Z`);
  return !Number.isNaN(time) && toDay(time) === value ? time : null;
};

const toDay = (time: number) => new Date(time).toISOString().slice(0, 10);

/**
 * Today on the person's own clock, as sent by the app. Anything that cannot be today
 * somewhere in the world is ignored, and the UAE date is used instead.
 */
export const resolveToday = (sent: unknown): string => {
  const now = Date.now();
  const time = parseDay(sent);
  const possible = time !== null && time > now - 2 * DAY_MS && time < now + DAY_MS;
  return possible ? toDay(time) : toDay(now + UAE_OFFSET_MS);
};

/** Schema property for the date. Add 'date' to the schema's required list. */
export const DATE_PROPERTY = {
  type: ['string', 'null'],
  description: 'The day it happened as yyyy-MM-dd, or null if the text does not say when',
};

/** Prompt section. Lists the last two weeks so weekdays are looked up, not worked out. */
export const dateRules = (today: string): string => {
  const start = Date.parse(`${today}T00:00:00Z`);
  const days = Array.from({ length: 14 }, (_, ago) => {
    const time = start - ago * DAY_MS;
    const weekday = new Date(time).toLocaleDateString('en-US', { weekday: 'long', timeZone: 'UTC' });
    return `${toDay(time)} ${weekday}${ago === 0 ? ' (today)' : ago === 1 ? ' (yesterday)' : ''}`;
  });
  return `DATE:
- Set date only when the text says when it happened ("yesterday", "last Friday", "on the 5th", "3 days ago"). Otherwise date is null.
- A weekday means the most recent one before today. "Last night" means yesterday.
- A day or month without a year means the most recent one that is not after today.
- Use a date after today only when the text clearly says so ("tomorrow", "next Monday").
- Numeric dates are day first: 5/12 is 5 December.
- Months such as "December rent" say what it is for, not when it was paid.
- Leave the words about the date out of the description.
Recent days:
${days.join('\n')}`;
};

/** The date from the AI answer, or null if it is missing, not a real date, or far from today. */
export const cleanDate = (value: unknown, today: string): string | null => {
  const time = parseDay(value);
  const start = Date.parse(`${today}T00:00:00Z`);
  if (time === null || time < start - 3660 * DAY_MS || time > start + 366 * DAY_MS) return null;
  return toDay(time);
};
