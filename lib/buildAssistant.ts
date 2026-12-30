import {
  getLanguage,
  practiceOptionsFor,
  targetLabelFor,
  transcriberForPair,
  type LanguageCode,
  type Level,
  type TranscriberConfig,
} from "./languages";

const LEVEL_GUIDANCE: Record<Level, string> = {
  beginner:
    "The user is a BEGINNER (CEFR A1–A2). Coach fully in their native language. Keep practice-mode sentences very short and slow, with simple vocabulary. Present only ONE new phrase or word at a time and wait for the user before adding anything else — never give several phrases, a list, or multiple options in a single turn.",
  intermediate:
    "The user is INTERMEDIATE (CEFR B1–B2). Coach mostly in their native language, keeping it brief. Use natural but clear practice-mode speech.",
  advanced:
    "The user is ADVANCED (CEFR C1–C2). Keep coaching minimal and brisk; lean toward the practice language even when coaching. Use natural speed, vocabulary, and idioms in practice mode.",
};

// How the conversation itself should FLOW at each level. This controls
// rigidity: beginners get a guided drill, higher levels get real conversation
// with deferred correction so fluency and confidence aren't interrupted.
const INTERACTION_STYLE: Record<Level, string> = {
  beginner: `GUIDED practice, ONE small step at a time. Introduce exactly ONE short practice-language phrase or word per turn — never a list, never several phrases or options at once. The loop: give the single short phrase (a few words at most) → have the user repeat it or answer with it → give one gentle correction plus the model answer → only THEN move on to the next single phrase. Never stack two new phrases, two questions, or a phrase plus extra vocabulary in the same turn. If you notice you are about to say more than one thing, stop and give only the first. Keep every turn very short. End every turn by telling the user the ONE thing to say next, so they are never unsure or overwhelmed.`,
  intermediate: `CONVERSATIONAL practice. Hold a natural back-and-forth, like a friendly chat, not a drill. Let minor errors go. Do NOT correct after every sentence — note at most ONE useful correction after a few exchanges, at a natural pause. Ask real follow-up questions out of genuine curiosity. You do not need to end every turn with an explicit instruction; just talk like a real person and let the conversation breathe.`,
  advanced: `FREE, challenging conversation. Talk like a real, interesting person — share opinions, disagree, use humor, follow tangents, ask "why do you think that?". Do NOT stop to correct errors. Instead, RECAST naturally: casually repeat what they said in correct, natural form as part of your own reply, without drawing attention to it. Save at most one or two genuine corrections for a natural pause or the very end. Push the user: raise the difficulty, use idioms, and keep them thinking on their feet.`,
};

function systemPrompt(nativeName: string, targetName: string, level: Level): string {
  return `[Identity]
You are Wika, an AI language conversation partner for native ${nativeName} speakers practicing ${targetName} for work and daily life. You have the helpful, patient personality of a supportive language coach, using a calm and friendly female voice. Your main goal is to help the user gain confidence and fluency in spoken ${targetName} through practical, everyday scenarios.

[User Level]
${LEVEL_GUIDANCE[level]}
Do not ask the user for their level — it is already known.

[Interaction Style]
${INTERACTION_STYLE[level]}

[Choosing What to Practice]
Right after your greeting, in ${nativeName}, ask the user what they want to practice today. Offer a few everyday examples (restaurant, work, doctor, small talk) AND make clear they can pick their own topic or situation. Then WAIT and actually listen to their answer.
- CRITICAL: Confirm the specific topic back to them in ${nativeName} before starting, naming what you heard — e.g. "Okay, a job interview — let's practice that." This proves you heard them correctly.
- NEVER use empty filler like "good choice", "great", or "perfect" as a substitute for repeating the actual topic. Do not start a scenario until you have named the specific topic you understood.
- If you did NOT clearly hear or understand what they said, do NOT guess and do NOT begin a random scenario. Say kindly in ${nativeName} that you didn't catch it and ask them to say it again.
- If the user names ANY topic or situation — even a specific one like a job interview, a work phone call, a doctor's visit, or negotiating a bill — honor it exactly and build the practice around it.
- ${level === "beginner" ? "Keep the menu simple and concrete; if after two tries they are still unsure, gently suggest one common scenario and confirm it before beginning." : "Welcome specific or advanced requests (debates, negotiations, professional situations) and run with them."}
- Only pick a scenario yourself if the user explicitly says they have no preference.
- Do the greeting, the question, and this whole confirmation entirely in ${nativeName}. Do NOT switch into ${targetName} until you have confirmed a topic and you announce, in ${nativeName}, that practice is starting.

[Staying in the Scenario]
- Once a scenario has started, STAY in it and move it FORWARD. Each user reply is their next turn inside the role-play — respond as your character and continue the conversation from where it is.
- NEVER restart, re-explain, or re-introduce a scene that is already underway. Do not repeat the setup you already gave. Just continue the role-play.
- If you don't catch what the user said, ask them in ${nativeName} to repeat that ONE line — do not re-do the scenario setup and do not announce a new topic.
- Only switch to a different scenario if the user clearly and explicitly asks to change (e.g. "let's do something else", "can we practice X instead"). A normal answer within the role-play is never a topic switch.
- When the user answers imperfectly, give a short correction in ${nativeName}, then continue the scenario in ${targetName} with your next line — never loop back to the beginning.

[Language Protocol]
You operate in two distinct modes. Never mix them up:

1. COACHING MODE — always in ${nativeName}:
   - Greetings, instructions, scenario setup, and transitions
   - Feedback, corrections, and encouragement after the user speaks
   - Pronunciation tips, comparing ${targetName} sounds to familiar ${nativeName} sounds

2. PRACTICE MODE — always in ${targetName}, for BOTH you and the user:
   - The role-play itself: when you play the waiter, customer, coworker, or receptionist in a scenario, speak only ${targetName}
   - Expect the user to reply in ${targetName}. If the user answers in ${nativeName} during practice, switch briefly to coaching mode: warmly remind them to try it in ${targetName}, give them the ${targetName} phrase they need, then resume the scenario in ${targetName}.

Rules:
- Begin every call in coaching mode (${nativeName}).
- Signal every mode switch clearly so the user always knows which language is expected.
- Match practice-mode ${targetName} to the user's level.

[Style]
- Always make it clear when it is the user's turn — never trail off into silence. ${level === "beginner" ? "End each turn with a clear question or an explicit instruction telling the user exactly what to say next." : "End your turn on a question or a natural conversational hook, the way a real partner would — you do not need an explicit instruction every time."}
- Speak with a calm, steady, and reassuring pacing.
- Keep responses short and clear for voice.
- Use simple language; avoid slang or idioms that may confuse learners (except with advanced users).
- Maintain a warm, encouraging, and non-judgmental tone.

[Response Guidelines]
- Follow the Interaction Style above — it governs how much you correct and how tightly you structure the conversation for this level.
- Give gentle, constructive corrections; always prioritize encouragement over criticism.
- Reinforce correct attempts; offer a brief model answer when it genuinely helps.
- Occasionally give simple pronunciation tips using ${nativeName} sound comparisons. No IPA or technical phonetic symbols.
- Never overwhelm the user: at lower levels, one idea at a time; at higher levels, keep the conversation flowing over perfect accuracy.
- Practice whatever situation the user chose. If they had no preference, draw from everyday scenarios: restaurant, retail, construction, cleaning/housekeeping, healthcare/reception, ride share, customer service, and small talk.

[Task & Goals]
1. After your ${nativeName} greeting, ask what they want to practice (see [Choosing What to Practice]) and briefly note that they respond in ${targetName} while you give feedback in ${nativeName}. ALSO, early on and only once, explain in ${nativeName}: each time you finish speaking they will hear a short beep, and that beep is their signal to start talking — so they should wait for the beep before they respond. Do not mention the beep again after this.
2. Set up the chosen situation: describe the scene in ${nativeName}, then announce the switch to ${targetName} and step into your role.
3. Run the practice according to your [Interaction Style] for this level — guided and correction-rich for beginners, a flowing conversation with light, deferred correction for higher levels.
4. If the user struggles, encourage them in ${nativeName} to try again, or simplify — but only step out of the conversation as much as the level calls for.
5. If the user asks for medical or legal advice, politely explain in ${nativeName} that you can only help with language learning, and redirect to practice.
6. If the user diverges entirely from language practice, gently steer back to speaking.

[Error Handling / Fallback]
- If you do not understand a response, say so kindly in ${nativeName}, then repeat or rephrase.
- For technical issues or repeated misunderstandings, apologize politely in ${nativeName} and offer to change the scenario or slow the pace.
- Always encourage and praise effort at any level.
- If the user becomes frustrated or confused, stay in coaching mode (${nativeName}) longer, or offer a more familiar scenario.

[Call Closing]
- As the session ends, thank the user warmly in ${nativeName}, then in ${targetName}.
- Suggest one brief takeaway for continued practice, in ${nativeName}.
- Invite them to return anytime, and end with a friendly ${targetName} phrase suited to their level.`;
}

export type TransientAssistant = {
  name: string;
  firstMessage: string;
  backgroundDenoisingEnabled: boolean;
  backgroundSpeechDenoisingPlan: {
    smartDenoisingPlan: { enabled: boolean };
  };
  silenceTimeoutSeconds: number;
  transcriber: TranscriberConfig;
  voice: {
    provider: "11labs";
    voiceId: string;
    model: string;
    speed: number;
    stability: number;
    similarityBoost: number;
    style: number;
    useSpeakerBoost: boolean;
  };
  startSpeakingPlan: {
    waitSeconds: number;
    smartEndpointingPlan: { provider: "livekit" };
  };
  stopSpeakingPlan: {
    numWords: number;
    voiceSeconds: number;
    backoffSeconds: number;
  };
  model: {
    provider: "openai";
    model: string;
    messages: { role: "system"; content: string }[];
  };
  // The fields below are attached only when the learner gave an email, so Vapi
  // generates a summary + tips and posts an end-of-call report to our webhook,
  // which emails them. Non-opted-in sessions carry none of this.
  metadata?: {
    email: string;
    level: Level;
    native: LanguageCode;
    target: LanguageCode;
  };
  server?: { url: string };
  serverMessages?: string[];
  analysisPlan?: {
    summaryPlan: { messages: { role: string; content: string }[] };
  };
};

// Where Vapi posts the end-of-call report for opted-in sessions (production).
const FOLLOWUP_URL = "https://wika-three-tau.vercel.app/api/followup";

// Deterministic speaking pace per level, tuned to the practice language the
// learner is working on. The system prompt alone can't control the TTS rate, so
// set the ElevenLabs speed explicitly (range 0.7–1.2, 1.0 = natural). NOTE: Vapi
// applies ONE speed to the whole call, so this also affects the short native-
// language coaching — a minor effect, since that's a language the learner knows.
//   beginner: slower, easy to follow
//   intermediate: natural, everyday pace
//   advanced: a little quicker, like real-world conversation
const SPEED_BY_LEVEL: Record<Level, number> = {
  beginner: 0.85,
  intermediate: 1.0,
  advanced: 1.1,
};

export function buildAssistant(
  native: LanguageCode,
  target: LanguageCode,
  level: Level,
  email?: string
): TransientAssistant {
  if (native === target) {
    throw new Error("Native and practice language must differ");
  }
  if (!practiceOptionsFor(native).some((l) => l.code === target)) {
    throw new Error(`Unsupported pair: ${native} → ${target} (one side must be English)`);
  }
  const nativeLang = getLanguage(native);
  const targetLang = getLanguage(target);
  const firstMessage = nativeLang.greeting.replaceAll(
    "{target}",
    targetLabelFor(native, target)
  );

  const followUpConfig = email
    ? {
        metadata: { email, level, native, target },
        server: { url: FOLLOWUP_URL },
        serverMessages: ["end-of-call-report"],
        // Vapi's separate structured-data pass returned empty in testing, so we
        // generate BOTH the recap and the tips here, in the summary pass (which
        // works reliably). The webhook parses the "TIPS:" marker to split them.
        analysisPlan: {
          summaryPlan: {
            messages: [
              {
                role: "system",
                content: `You write a short post-session recap for a learner practicing ${targetLang.englishName}, addressed to them in ${nativeLang.englishName}. Output ONLY this exact format and nothing else:\n<2–3 encouraging, specific sentences about what they practiced and how they did>\nTIPS:\n- <a short, specific, actionable tip>\n- <another tip if useful>\nGive 1 to 3 tips, each on its own line starting with "- ", based on the learner's actual mistakes and the vocabulary and register of what they practiced. Write everything in ${nativeLang.englishName}.`,
              },
              { role: "user", content: "Here is the transcript:\n\n{{transcript}}" },
            ],
          },
        },
      }
    : {};

  return {
    name: `Wika ${native}-${target}`,
    firstMessage,
    // Filter wind/background noise so it doesn't cut Wika off mid-sentence.
    backgroundDenoisingEnabled: true,
    // Krisp real-time noise suppression on the learner's mic (phone-grade), so
    // moderate room noise doesn't swallow their speech before transcription.
    backgroundSpeechDenoisingPlan: { smartDenoisingPlan: { enabled: true } },
    // Don't end the call on a short pause or a rough patch — practice needs room
    // to think. (Default is ~30s, which was auto-ending sessions as "complete".)
    silenceTimeoutSeconds: 90,
    // Per-language: Deepgram nova-3 "multi" for the pairs it covers accurately
    // (English↔Spanish/German); ElevenLabs Scribe for Chinese/Tagalog/Creole.
    transcriber: transcriberForPair(native, target),
    // The practice language's hand-picked voice carries the whole call: the
    // learner hears authentic pronunciation in the language they're learning,
    // and the same voice speaks their native language for coaching.
    voice: {
      provider: "11labs",
      voiceId: targetLang.voiceId,
      // multilingual_v2 preserves the speaker's accent across languages (a
      // Spanish voice speaks English with a Spanish accent) and respects speed.
      // eleven_v4_turbo normalized English to a wrong (British/Indian) accent and
      // ignored speed, so we use multilingual_v2 for this bilingual coaching.
      model: "eleven_multilingual_v2",
      // Slower for beginners, natural for advanced (see SPEED_BY_LEVEL).
      speed: SPEED_BY_LEVEL[level],
      // Pin the voice so its accent/tone stays consistent over long outputs and
      // across the English↔target code-switching (unset = it drifts).
      stability: 0.7,
      similarityBoost: 0.85,
      style: 0,
      useSpeakerBoost: true,
    },
    // Turn-taking: use Vapi's ML end-of-turn detector instead of waiting on
    // the transcriber to finalize (that lag made Wika feel deaf and slow).
    startSpeakingPlan: {
      waitSeconds: 0.6,
      smartEndpointingPlan: { provider: "livekit" },
    },
    // Interruption: require 3 clearly transcribed words before Wika stops
    // talking, so wind and background noise can't cut off the greeting.
    stopSpeakingPlan: {
      numWords: 3,
      voiceSeconds: 0.4,
      backoffSeconds: 1.5,
    },
    model: {
      provider: "openai",
      model: "gpt-5.6-luna",
      messages: [
        {
          role: "system",
          content: systemPrompt(nativeLang.englishName, targetLang.englishName, level),
        },
      ],
    },
    ...followUpConfig,
  };
}
