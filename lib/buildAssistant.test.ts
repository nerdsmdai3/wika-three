import { describe, it, expect } from "vitest";
import { buildAssistant } from "./buildAssistant";

describe("buildAssistant", () => {
  it("builds a Tagalog→English assistant", () => {
    const a = buildAssistant("tl", "en", "beginner");
    expect(a.firstMessage).toContain("Kumusta");
    expect(a.firstMessage).toContain("Ingles");
    expect(a.transcriber).toMatchObject({ provider: "11labs" });
    expect(a.voice).toMatchObject({ provider: "11labs" });
    const prompt = a.model.messages[0].content;
    expect(prompt).toContain("COACHING MODE — always in Tagalog");
    expect(prompt).toContain("PRACTICE MODE — always in English");
    expect(prompt).toContain("BEGINNER");
  });

  it("builds an English→Spanish assistant", () => {
    const a = buildAssistant("en", "es", "advanced");
    expect(a.firstMessage).toContain("Spanish");
    const prompt = a.model.messages[0].content;
    expect(prompt).toContain("COACHING MODE — always in English");
    expect(prompt).toContain("PRACTICE MODE — always in Spanish");
  });

  it("throws on invalid pairs (neither side English)", () => {
    expect(() => buildAssistant("es", "tl", "beginner")).toThrow();
  });

  it("throws when native equals target", () => {
    expect(() => buildAssistant("en", "en", "beginner")).toThrow();
  });

  it("uses the practice (target) language's hand-picked voice", () => {
    // Non-English natives practice English → English voice
    expect(buildAssistant("es", "en", "beginner").voice.voiceId).toBe(
      "r1KmysJdVYZjJCm4mL3b"
    );
    expect(buildAssistant("tl", "en", "beginner").voice.voiceId).toBe(
      "r1KmysJdVYZjJCm4mL3b"
    );
    // English natives hear the voice of the language they practice
    expect(buildAssistant("en", "es", "beginner").voice.voiceId).toBe(
      "tTQzD8U9VSnJgfwC6HbY"
    );
    expect(buildAssistant("en", "zh", "beginner").voice.voiceId).toBe(
      "tOuLUAIdXShmWH7PEUrU"
    );
    expect(buildAssistant("en", "ht", "beginner").voice.voiceId).toBe(
      "zrSW32jq7VkNEcoH7dG7"
    );
  });
});
