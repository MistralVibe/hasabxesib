import { HOURS, MINUTES, formatTime, parseTime, wheelIndex, wheelOffset, DEFAULT_REMINDER_TIME } from '../timeOfDay';

describe('time of day lists', () => {
  it('lists every hour of a 24-hour day, zero-padded', () => {
    expect(HOURS).toHaveLength(24);
    expect(HOURS[0]).toBe('00');
    expect(HOURS[7]).toBe('07');
    expect(HOURS[23]).toBe('23');
    expect(HOURS.every((h) => /^\d{2}$/.test(h))).toBe(true);
  });

  it('lists every minute of an hour, zero-padded', () => {
    expect(MINUTES).toHaveLength(60);
    expect(MINUTES[0]).toBe('00');
    expect(MINUTES[5]).toBe('05');
    expect(MINUTES[59]).toBe('59');
  });

  it('is made of plain strings so a list can key on the value', () => {
    expect(new Set(HOURS).size).toBe(24);
    expect(new Set(MINUTES).size).toBe(60);
  });
});

describe('formatTime', () => {
  it('formats an hour and a minute as zero-padded HH:MM', () => {
    expect(formatTime(20, 0)).toBe('20:00');
    expect(formatTime(7, 30)).toBe('07:30');
    expect(formatTime(0, 5)).toBe('00:05');
    expect(formatTime(23, 59)).toBe('23:59');
  });

  it('refuses a value that is not a real time', () => {
    expect(formatTime(24, 0)).toBeNull();
    expect(formatTime(-1, 0)).toBeNull();
    expect(formatTime(12, 60)).toBeNull();
    expect(formatTime(12, -1)).toBeNull();
    expect(formatTime(12.5, 0)).toBeNull();
    expect(formatTime(12, 0.5)).toBeNull();
  });
});

describe('parseTime', () => {
  it('parses HH:MM', () => {
    expect(parseTime('20:00')).toEqual({ hour: 20, minute: 0 });
    expect(parseTime('23:59')).toEqual({ hour: 23, minute: 59 });
  });

  it('parses H:MM with a single-digit hour', () => {
    expect(parseTime('7:30')).toEqual({ hour: 7, minute: 30 });
    expect(parseTime('0:05')).toEqual({ hour: 0, minute: 5 });
  });

  it('ignores surrounding whitespace', () => {
    expect(parseTime(' 07:30 ')).toEqual({ hour: 7, minute: 30 });
  });

  it('rejects hours above 23 and minutes above 59', () => {
    expect(parseTime('24:00')).toBeNull();
    expect(parseTime('12:60')).toBeNull();
    expect(parseTime('99:99')).toBeNull();
  });

  it('rejects anything that is not H:MM or HH:MM', () => {
    expect(parseTime('')).toBeNull();
    expect(parseTime('7:3')).toBeNull(); // one-digit minute
    expect(parseTime('7')).toBeNull();
    expect(parseTime('0730')).toBeNull();
    expect(parseTime('ab:cd')).toBeNull();
    expect(parseTime('07:30:00')).toBeNull();
    expect(parseTime('19:00 PM')).toBeNull();
    expect(parseTime('007:30')).toBeNull();
  });
});

describe('wheel geometry', () => {
  const ITEM = 40;

  it('maps a resting offset to the centred value index', () => {
    expect(wheelIndex(0, ITEM, 24)).toBe(0);
    expect(wheelIndex(40, ITEM, 24)).toBe(1);
    expect(wheelIndex(40 * 7, ITEM, 24)).toBe(7);
    expect(wheelIndex(40 * 23, ITEM, 24)).toBe(23);
  });

  it('rounds an offset that is a pixel or two off the snap point', () => {
    expect(wheelIndex(41, ITEM, 24)).toBe(1);
    expect(wheelIndex(39, ITEM, 24)).toBe(1);
    expect(wheelIndex(40 * 9 + 12, ITEM, 60)).toBe(9);
    expect(wheelIndex(40 * 9 + 21, ITEM, 60)).toBe(10);
  });

  it('never returns an index outside the list', () => {
    expect(wheelIndex(-80, ITEM, 24)).toBe(0);
    expect(wheelIndex(40 * 30, ITEM, 24)).toBe(23);
    expect(wheelIndex(40 * 100, ITEM, 60)).toBe(59);
  });

  it('maps an index to the offset that centres it', () => {
    expect(wheelOffset(0, ITEM)).toBe(0);
    expect(wheelOffset(5, ITEM)).toBe(200);
    expect(wheelOffset(23, ITEM)).toBe(920);
  });

  it('is the inverse of wheelIndex on every valid index', () => {
    for (let i = 0; i < 60; i++) {
      expect(wheelIndex(wheelOffset(i, ITEM), ITEM, 60)).toBe(i);
    }
  });
});

describe('DEFAULT_REMINDER_TIME', () => {
  it('is a valid 20:00, the time the picker falls back to', () => {
    expect(DEFAULT_REMINDER_TIME).toEqual({ hour: 20, minute: 0 });
    const formatted = formatTime(DEFAULT_REMINDER_TIME.hour, DEFAULT_REMINDER_TIME.minute);
    expect(formatted).toBe('20:00');
    expect(parseTime(formatted!)).toEqual(DEFAULT_REMINDER_TIME);
  });
});
