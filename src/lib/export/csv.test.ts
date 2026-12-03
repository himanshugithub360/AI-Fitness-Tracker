import { describe, expect, it } from "vitest";
import { csvCell, toCsv } from "./csv";

describe("csvCell", () => {
  it("leaves plain values alone and blanks out empty ones", () => {
    expect(csvCell("Dal")).toBe("Dal");
    expect(csvCell(205)).toBe("205");
    expect(csvCell(null)).toBe("");
    expect(csvCell(undefined)).toBe("");
  });

  it("quotes commas, quotes and line breaks", () => {
    expect(csvCell("Dal, rice")).toBe('"Dal, rice"');
    expect(csvCell('Say "hi"')).toBe('"Say ""hi"""');
    expect(csvCell("two\nlines")).toBe('"two\nlines"');
  });

  it("defuses spreadsheet formulas in text but not in numbers", () => {
    expect(csvCell("=SUM(A1:A9)")).toBe("'=SUM(A1:A9)");
    expect(csvCell("+1 234")).toBe("'+1 234");
    expect(csvCell("@cmd")).toBe("'@cmd");
    expect(csvCell(-5)).toBe("-5");
  });

  it("writes dates in a standard format", () => {
    expect(csvCell(new Date("2026-11-08T07:30:00Z"))).toBe("2026-11-08T07:30:00.000Z");
  });
});

describe("toCsv", () => {
  it("writes a header row, then one line per row, in column order", () => {
    const csv = toCsv(
      [
        { name: "Dal tadka", calories: 205, extra: "ignored" },
        { name: 'Roti, "plain"', calories: 130 },
      ],
      ["name", "calories"],
    );
    expect(csv).toBe('name,calories\r\nDal tadka,205\r\n"Roti, ""plain""",130\r\n');
  });

  it("is just a header for no rows", () => {
    expect(toCsv([], ["a", "b"])).toBe("a,b\r\n");
  });
});
