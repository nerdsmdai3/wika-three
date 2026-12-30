import { describe, it, expect } from "vitest";
import { buildAssistant } from "./buildAssistant";

describe("buildAssistant", () => {
  it("builds a Tagalog→English assistant", () => {
    const a = buildAssistant("tl", "en", "beginner");
    expect(a.firstMessage).toContain("Kumusta");
    expect(a.firstMessage).toContain("Ingles");
    expect(a.transcriber).toMatchObject({ provider: "11labs" }); // Tagalog → Scribe
    expect(a.voice).toMatchObject({ provider: "11labs" });
    expect(a.startSpeakingPlan.smartEndpointingPlan).toEqual({ provider: "livekit" });
    expect(a.stopSpeakingPlan.numWords).toBeGreaterThanOrEqual(3);
    expect(a.backgroundDenoisingEnabled).toBe(true);
    const prompt = a.model.messages[0].content;
    expect(prompt).toContain("COACHING MODE — always in Tagalog");
    expect(prompt).toContain("PRACTICE MODE — always in English");
    expect(prompt).toContain("BEGINNER");
    expect(prompt).toContain("[Staying in the Scenario]");
    expect(prompt).toContain("NEVER restart, re-explain, or re-introduce");
  });

  it("builds an English→Spanish assistant", () => {
    const a = buildAssistant("en", "es", "advanced");
    expect(a.firstMessage).toContain("Spanish");
    const prompt = a.model.messages[0].content;
    expect(prompt).toContain("COACHING MODE — always in English");
    expect(prompt).toContain("PRACTICE MODE — always in Spanish");
  });

  it("asks what to practice regardless of level", () => {
    for (const level of ["beginner", "intermediate", "advanced"] as const) {
      const prompt = buildAssistant("tl", "en", level).model.messages[0].content;
      expect(prompt).toContain("[Choosing What to Practice]");
      expect(prompt).toContain("honor it exactly");
    }
  });

  it("beginner gets the guided loop and explicit-turn rule", () => {
    const prompt = buildAssistant("tl", "en", "beginner").model.messages[0].content;
    expect(prompt).toContain("GUIDED practice");
    expect(prompt).toContain("exactly what to say");
  });

  it("advanced gets free conversation with recasting, not the rigid loop", () => {
    const prompt = buildAssistant("tl", "en", "advanced").model.messages[0].content;
    expect(prompt).toContain("FREE, challenging conversation");
    expect(prompt).toContain("RECAST");
    expect(prompt).not.toContain("End each turn with a clear question or an explicit instruction");
  });

  it("intermediate is conversational with deferred correction", () => {
    const prompt = buildAssistant("tl", "en", "intermediate").model.messages[0].content;
    expect(prompt).toContain("CONVERSATIONAL practice");
    expect(prompt).toContain("at most ONE useful correction");
  });

  it("uses Deepgram for Spanish and German pairs, Scribe for zh/tl/ht", () => {
    expect(buildAssistant("en", "es", "beginner").transcriber).toMatchObject({
      provider: "deepgram",
      model: "nova-3",
      language: "multi",
    });
    expect(buildAssistant("es", "en", "beginner").transcriber.provider).toBe("deepgram");
    expect(buildAssistant("en", "de", "beginner").transcriber.provider).toBe("deepgram");
    for (const x of ["zh", "tl", "ht"] as const) {
      expect(buildAssistant("en", x, "beginner").transcriber.provider).toBe("11labs");
      expect(buildAssistant(x, "en", "beginner").transcriber.provider).toBe("11labs");
    }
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
      "ZpEtuMdTIlJXYXAhevhG"
    );
    expect(buildAssistant("en", "zh", "beginner").voice.voiceId).toBe(
      "tOuLUAIdXShmWH7PEUrU"
    );
    expect(buildAssistant("en", "ht", "beginner").voice.voiceId).toBe(
      "zrSW32jq7VkNEcoH7dG7"
    );
  });

  it("omits follow-up config when no email is given", () => {
    const a = buildAssistant("en", "es", "beginner");
    expect(a.metadata).toBeUndefined();
    expect(a.server).toBeUndefined();
    expect(a.serverMessages).toBeUndefined();
    expect(a.analysisPlan).toBeUndefined();
  });

  it("attaches follow-up config when an email is given", () => {
    const a = buildAssistant("en", "es", "intermediate", "learner@example.com");
    expect(a.metadata).toEqual({
      email: "learner@example.com",
      level: "intermediate",
      native: "en",
      target: "es",
    });
    expect(a.server?.url).toContain("/api/followup");
    expect(a.serverMessages).toContain("end-of-call-report");
    // Recap + tips are generated in the summary pass, in the learner's language.
    const sys = a.analysisPlan?.summaryPlan.messages[0].content ?? "";
    expect(sys).toContain("TIPS:");
    expect(sys).toContain("English");
  });
});
