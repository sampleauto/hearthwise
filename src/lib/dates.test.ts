import { describe, expect, it } from "vitest";
import {
  addDays,
  addMonths,
  addYears,
  compareISODate,
  daysInMonth,
  diffDays,
  formatDate,
  isLeapYear,
  isValidISODate,
  maxISODate,
  parseISODate,
  toISODate,
  todayISO,
} from "./dates";

describe("isLeapYear", () => {
  it.each([
    [2024, true],
    [2025, false],
    [2028, true],
    [1900, false],
    [2000, true],
    [2100, false],
    [2400, true],
  ])("%i -> %s", (year, expected) => {
    expect(isLeapYear(year)).toBe(expected);
  });
});

describe("daysInMonth", () => {
  it("handles every month of a common year", () => {
    expect(Array.from({ length: 12 }, (_, i) => daysInMonth(2025, i + 1))).toEqual([
      31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31,
    ]);
  });

  it("gives February 29 days in leap years only", () => {
    expect(daysInMonth(2024, 2)).toBe(29);
    expect(daysInMonth(2000, 2)).toBe(29);
    expect(daysInMonth(1900, 2)).toBe(28);
  });
});

describe("isValidISODate", () => {
  it.each(["2025-01-01", "2024-02-29", "2000-02-29", "2025-12-31"])("accepts %s", (value) => {
    expect(isValidISODate(value)).toBe(true);
  });

  it.each([
    "2025-02-29",
    "1900-02-29",
    "2025-04-31",
    "2025-13-01",
    "2025-00-10",
    "2025-01-00",
    "2025-1-01",
    "25-01-01",
    "2025-01-01T00:00:00Z",
    "",
    "not a date",
    null,
    undefined,
    20250101,
  ])("rejects %s", (value) => {
    expect(isValidISODate(value)).toBe(false);
  });
});

describe("parseISODate / toISODate", () => {
  it("round-trips", () => {
    expect(parseISODate("2024-02-29")).toEqual({ year: 2024, month: 2, day: 29 });
    expect(toISODate({ year: 2024, month: 2, day: 29 })).toBe("2024-02-29");
  });

  it("pads small values", () => {
    expect(toISODate({ year: 999, month: 1, day: 5 })).toBe("0999-01-05");
  });

  it("throws on invalid input", () => {
    expect(() => parseISODate("2025-02-30")).toThrow(RangeError);
  });
});

describe("addDays", () => {
  it("adds and subtracts within a month", () => {
    expect(addDays("2025-03-10", 5)).toBe("2025-03-15");
    expect(addDays("2025-03-10", -5)).toBe("2025-03-05");
    expect(addDays("2025-03-10", 0)).toBe("2025-03-10");
  });

  it("crosses month and year boundaries", () => {
    expect(addDays("2025-01-31", 1)).toBe("2025-02-01");
    expect(addDays("2025-12-31", 1)).toBe("2026-01-01");
    expect(addDays("2026-01-01", -1)).toBe("2025-12-31");
  });

  it("respects leap days", () => {
    expect(addDays("2024-02-28", 1)).toBe("2024-02-29");
    expect(addDays("2024-02-29", 1)).toBe("2024-03-01");
    expect(addDays("2025-02-28", 1)).toBe("2025-03-01");
    expect(addDays("2024-01-01", 366)).toBe("2025-01-01");
    expect(addDays("2025-01-01", 365)).toBe("2026-01-01");
  });

  it("is unaffected by daylight saving transitions", () => {
    // US and EU DST changes fall in these windows.
    expect(addDays("2025-03-08", 1)).toBe("2025-03-09");
    expect(addDays("2025-03-09", 1)).toBe("2025-03-10");
    expect(addDays("2025-10-26", 1)).toBe("2025-10-27");
    expect(addDays("2025-11-02", 1)).toBe("2025-11-03");
  });
});

describe("addMonths", () => {
  it("adds months keeping the day", () => {
    expect(addMonths("2025-01-15", 1)).toBe("2025-02-15");
    expect(addMonths("2025-01-15", 3)).toBe("2025-04-15");
    expect(addMonths("2025-01-15", 0)).toBe("2025-01-15");
  });

  it("rolls over the year", () => {
    expect(addMonths("2025-11-15", 3)).toBe("2026-02-15");
    expect(addMonths("2025-12-01", 1)).toBe("2026-01-01");
    expect(addMonths("2025-01-15", 24)).toBe("2027-01-15");
  });

  it("goes backwards", () => {
    expect(addMonths("2025-03-15", -1)).toBe("2025-02-15");
    expect(addMonths("2025-01-15", -1)).toBe("2024-12-15");
    expect(addMonths("2025-03-31", -1)).toBe("2025-02-28");
    expect(addMonths("2025-01-15", -13)).toBe("2023-12-15");
  });

  describe("month-end clamping", () => {
    it.each([
      ["2025-01-31", 1, "2025-02-28"],
      ["2024-01-31", 1, "2024-02-29"],
      ["2025-01-30", 1, "2025-02-28"],
      ["2025-01-29", 1, "2025-02-28"],
      ["2024-01-29", 1, "2024-02-29"],
      ["2025-03-31", 1, "2025-04-30"],
      ["2025-05-31", 1, "2025-06-30"],
      ["2025-08-31", 1, "2025-09-30"],
      ["2025-10-31", 1, "2025-11-30"],
      ["2025-08-31", 6, "2026-02-28"],
      ["2027-08-31", 6, "2028-02-29"],
      ["2025-12-31", 2, "2026-02-28"],
      ["2025-11-30", 3, "2026-02-28"],
    ])("%s + %i month(s) = %s", (start, months, expected) => {
      expect(addMonths(start, months)).toBe(expected);
    });

    it("does not clamp when the target month is long enough", () => {
      expect(addMonths("2025-01-31", 2)).toBe("2025-03-31");
      expect(addMonths("2025-02-28", 1)).toBe("2025-03-28");
      expect(addMonths("2025-04-30", 1)).toBe("2025-05-30");
    });
  });
});

describe("addYears", () => {
  it("adds whole years", () => {
    expect(addYears("2025-06-15", 1)).toBe("2026-06-15");
    expect(addYears("2025-06-15", 10)).toBe("2035-06-15");
    expect(addYears("2025-06-15", -2)).toBe("2023-06-15");
  });

  it("maps Feb 29 to Feb 28 in non-leap years", () => {
    expect(addYears("2024-02-29", 1)).toBe("2025-02-28");
    expect(addYears("2024-02-29", 2)).toBe("2026-02-28");
    expect(addYears("2024-02-29", -1)).toBe("2023-02-28");
  });

  it("keeps Feb 29 when landing on a leap year", () => {
    expect(addYears("2024-02-29", 4)).toBe("2028-02-29");
    expect(addYears("1996-02-29", 4)).toBe("2000-02-29");
    expect(addYears("2096-02-29", 4)).toBe("2100-02-28");
  });
});

describe("diffDays", () => {
  it("counts days between dates", () => {
    expect(diffDays("2025-01-01", "2025-01-01")).toBe(0);
    expect(diffDays("2025-01-01", "2025-01-02")).toBe(1);
    expect(diffDays("2025-01-02", "2025-01-01")).toBe(-1);
    expect(diffDays("2025-01-01", "2026-01-01")).toBe(365);
    expect(diffDays("2024-01-01", "2025-01-01")).toBe(366);
    expect(diffDays("2024-02-28", "2024-03-01")).toBe(2);
    expect(diffDays("2025-02-28", "2025-03-01")).toBe(1);
  });

  it("is unaffected by daylight saving transitions", () => {
    expect(diffDays("2025-03-01", "2025-04-01")).toBe(31);
    expect(diffDays("2025-10-01", "2025-11-30")).toBe(60);
  });
});

describe("compareISODate / maxISODate", () => {
  it("compares", () => {
    expect(compareISODate("2025-01-01", "2025-01-02")).toBe(-1);
    expect(compareISODate("2025-01-02", "2025-01-01")).toBe(1);
    expect(compareISODate("2025-01-01", "2025-01-01")).toBe(0);
    expect(compareISODate("2025-12-01", "2026-01-01")).toBe(-1);
  });

  it("finds the latest date", () => {
    expect(maxISODate([])).toBeNull();
    expect(maxISODate(["2025-03-01", "2026-01-01", "2025-12-31"])).toBe("2026-01-01");
  });
});

describe("todayISO", () => {
  it("uses the local calendar date", () => {
    expect(todayISO(new Date(2025, 0, 31, 23, 59))).toBe("2025-01-31");
    expect(todayISO(new Date(2024, 1, 29, 0, 0))).toBe("2024-02-29");
  });
});

describe("formatDate", () => {
  it("formats without shifting the day", () => {
    expect(formatDate("2025-01-01", "en-US")).toBe("Jan 1, 2025");
    expect(formatDate("2024-02-29", "en-US")).toBe("Feb 29, 2024");
    expect(formatDate("2025-12-31", "en-US")).toBe("Dec 31, 2025");
  });
});
