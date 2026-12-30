import { describe, it, expect } from "vitest";
import {
  LANGUAGES,
  getLanguage,
  practiceOptionsFor,
  statusTextFor,
  targetLabelFor,
  startLabelFor,
} from "./languages";

describe("languages map", () => {
  it("has exactly the launch languages", () => {
    expect(Object.keys(LANGUAGES).sort()).toEqual([
      "de",
      "en",
      "es",
      "ht",
      "ja",
      "tl",
      "zh",
    ]);
  });

  it("every language has the required display fields", () => {
    for (const lang of Object.values(LANGUAGES)) {
      expect(lang.englishName).toBeTruthy();
      expect(lang.nativeName).toBeTruthy();
      expect(lang.flag).toBeTruthy();
      expect(lang.greeting).toBeTruthy();
      expect(lang.englishWord).toBeTruthy();
    }
  });
});

describe("practiceOptionsFor", () => {
  it("English natives may practice all other languages", () => {
    expect(practiceOptionsFor("en").map((l) => l.code).sort()).toEqual([
      "de",
      "es",
      "ht",
      "ja",
      "tl",
      "zh",
    ]);
  });

  it("non-English natives practice English only", () => {
    for (const code of ["es", "tl", "zh", "ht", "de", "ja"] as const) {
      expect(practiceOptionsFor(code).map((l) => l.code)).toEqual(["en"]);
    }
  });
});

describe("statusTextFor", () => {
  it("resolves the target-language token in the native language", () => {
    const status = statusTextFor("tl", "en");
    expect(status.listening).toContain("Ingles");
  });

  it("uses target English name for English natives", () => {
    const status = statusTextFor("en", "es");
    expect(status.listening).toContain("Spanish");
  });
});

describe("targetLabelFor", () => {
  it("names the target in the speaker's native language", () => {
    expect(targetLabelFor("es", "en")).toBe("inglés");
    expect(targetLabelFor("en", "zh")).toBe("Chinese");
  });
});

describe("startLabelFor", () => {
  it("shows native start word then target start word", () => {
    expect(startLabelFor("en", "zh")).toBe("Start · 开始");
    expect(startLabelFor("tl", "en")).toBe("Magsimula · Start");
    expect(startLabelFor("es", "en")).toBe("Empezar · Start");
    expect(startLabelFor("ht", "en")).toBe("Kòmanse · Start");
  });
});

describe("getLanguage", () => {
  it("returns the entry", () => {
    expect(getLanguage("ht").englishName).toBe("Haitian Creole");
  });
});
