import { isMonday, mondayOf, mondayParam, parseIsoDate, toIsoDate } from './monday.js';

describe('parseIsoDate', () => {
  it('parses a real date as UTC midnight', () => {
    expect(parseIsoDate('2026-11-30')?.toISOString()).toBe('2026-11-30T00:00:00.000Z');
  });

  it.each(['2026-02-30', '2026-13-01', '2026-11-31', '26-11-30', '2026-11-30T00:00', 'monday', ''])(
    'rejects %j',
    (value) => {
      expect(parseIsoDate(value)).toBeNull();
    },
  );

  it('accepts 29 February only in leap years', () => {
    expect(parseIsoDate('2028-02-29')).not.toBeNull();
    expect(parseIsoDate('2027-02-29')).toBeNull();
  });

  it('round-trips with toIsoDate', () => {
    expect(toIsoDate(parseIsoDate('2026-01-05')!)).toBe('2026-01-05');
  });
});

describe('isMonday', () => {
  it('knows Mondays from other days', () => {
    expect(isMonday(parseIsoDate('2026-11-30')!)).toBe(true);
    expect(isMonday(parseIsoDate('2026-12-01')!)).toBe(false); // Tuesday
    expect(isMonday(parseIsoDate('2026-11-29')!)).toBe(false); // Sunday
  });
});

describe('mondayParam', () => {
  it('turns a Monday into a Date', () => {
    const result = mondayParam.safeParse('2026-11-30');
    expect(result.success && toIsoDate(result.data)).toBe('2026-11-30');
  });

  it('explains what is wrong', () => {
    const tuesday = mondayParam.safeParse('2026-12-01');
    expect(tuesday.success).toBe(false);
    expect(tuesday.error?.issues[0]?.message).toBe('2026-12-01 is not a Monday');

    const garbage = mondayParam.safeParse('2026-02-30');
    expect(garbage.error?.issues[0]?.message).toMatch(/YYYY-MM-DD/);
  });
});

describe('mondayOf', () => {
  it.each([
    ['2026-11-30T00:00:00Z', '2026-11-30'], // Monday itself
    ['2026-12-05T13:45:00Z', '2026-11-30'], // Saturday
    ['2026-12-06T23:59:59Z', '2026-11-30'], // Sunday, last second
    ['2026-12-07T00:00:00Z', '2026-12-07'], // next Monday
    ['2027-01-01T10:00:00Z', '2026-12-28'], // across a year boundary
  ])('%s → %s', (now, monday) => {
    expect(toIsoDate(mondayOf(new Date(now)))).toBe(monday);
  });
});
