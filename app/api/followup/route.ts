// Post-session follow-up email.
//
// Vapi posts an "end-of-call report" here when an opted-in session ends (the
// assistant only points at this URL when the learner gave an email). We do NOT
// trust the POST body: because Wika builds its assistant in the browser, anyone
// could forge a report. Instead we take the call id, re-fetch the call from the
// Vapi API with a server-only private key, and use THAT authoritative copy for
// the email address and the analysis. A forged id simply won't resolve, and the
// email can only ever go to the address the learner entered for their own call.

export const runtime = "nodejs";

const VAPI_BASE = "https://api.vapi.ai";
const FROM = "Wika <notify@nerdsmdai.com>";

type VapiCall = {
  name?: string;
  // For a transient assistant, the snapshot (incl. our metadata) lives here.
  assistant?: { name?: string; metadata?: { email?: string } };
  metadata?: { email?: string };
  analysis?: { summary?: string };
};

function isEmail(v: unknown): v is string {
  return typeof v === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

// The analysis summary is formatted as: recap text, then "TIPS:", then one
// "- tip" per line. Split it back into a recap paragraph and a tips list.
function parseRecap(raw: string): { recap: string; tips: string[] } {
  const parts = raw.split(/\n\s*tips:\s*/i);
  const recap = (parts[0] ?? "").trim();
  const tips = (parts[1] ? parts[1].split("\n") : [])
    .map((l) => l.replace(/^\s*[-*•]\s*/, "").trim())
    .filter((l) => l.length > 0)
    .slice(0, 3);
  return { recap, tips };
}

function buildEmail(recap: string, tips: string[]) {
  const recapBlock = recap
    ? `<p style="font-size:16px;line-height:1.5;margin:0 0 20px">${escapeHtml(recap)}</p>`
    : "";
  const tipsBlock = tips.length
    ? `<h2 style="font-size:16px;margin:0 0 10px">A few tips</h2><ul style="padding-left:20px;font-size:16px;line-height:1.5;margin:0 0 20px">${tips
        .map((t) => `<li style="margin:0 0 8px">${escapeHtml(t)}</li>`)
        .join("")}</ul>`
    : "";
  const html = `<!doctype html><html><body style="margin:0;background:#f8fafc;padding:24px;font-family:-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,sans-serif;color:#0f172a">
<div style="max-width:520px;margin:0 auto;background:#fff;border-radius:16px;padding:28px">
<h1 style="font-size:22px;margin:0 0 16px">Your Wika practice recap</h1>
${recapBlock}${tipsBlock}
<p style="color:#94a3b8;font-size:13px;margin:24px 0 0">Keep practicing anytime at wika-three-tau.vercel.app</p>
</div></body></html>`;

  const text = [
    "Your Wika practice recap",
    "",
    recap,
    tips.length ? "\nA few tips:" : "",
    ...tips.map((t, i) => `${i + 1}. ${t}`),
  ]
    .filter((l) => l !== "")
    .join("\n");

  return { html, text };
}

export async function POST(req: Request) {
  const vapiKey = process.env.VAPI_API_KEY;
  const resendKey = process.env.RESEND_API_KEY;
  if (!vapiKey || !resendKey) {
    console.error("[followup] missing VAPI_API_KEY or RESEND_API_KEY");
    return new Response("ok", { status: 200 });
  }

  let callId: string | undefined;
  try {
    const body = await req.json();
    const message = body?.message ?? body;
    if (message?.type && message.type !== "end-of-call-report") {
      console.log("[followup] ignored event:", message.type);
      return new Response("ignored", { status: 200 });
    }
    callId = message?.call?.id ?? message?.callId;
  } catch {
    console.error("[followup] bad request body");
    return new Response("bad request", { status: 200 });
  }
  if (!callId || typeof callId !== "string") {
    console.error("[followup] no call id in payload");
    return new Response("no call id", { status: 200 });
  }
  console.log("[followup] handling call", callId);

  // Authoritative re-fetch — this is the verification step.
  let call: VapiCall;
  try {
    const res = await fetch(`${VAPI_BASE}/call/${encodeURIComponent(callId)}`, {
      headers: { Authorization: `Bearer ${vapiKey}` },
    });
    if (!res.ok) {
      console.error("[followup] vapi refetch not ok:", res.status);
      return new Response("unverified", { status: 200 });
    }
    call = (await res.json()) as VapiCall;
  } catch (e) {
    console.error("[followup] vapi fetch error", e);
    return new Response("vapi fetch failed", { status: 200 });
  }

  const name = call.assistant?.name ?? call.name ?? "";
  if (!name.startsWith("Wika")) {
    console.log("[followup] not a wika call:", name);
    return new Response("not a wika call", { status: 200 });
  }

  // Metadata on a transient assistant lives under assistant.metadata.
  const email = call.assistant?.metadata?.email ?? call.metadata?.email;
  if (!isEmail(email)) {
    console.log("[followup] no valid email on call");
    return new Response("no email", { status: 200 });
  }

  const raw = (call.analysis?.summary ?? "").trim();
  const { recap, tips } = parseRecap(raw);
  if (!recap && tips.length === 0) {
    console.log("[followup] no analysis content to send");
    return new Response("nothing to send", { status: 200 });
  }

  const { html, text } = buildEmail(recap, tips);
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${resendKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: FROM,
        to: [email],
        subject: "Your Wika practice recap",
        html,
        text,
      }),
    });
    if (!res.ok) {
      console.error("[followup] resend failed", res.status, await res.text());
      return new Response("send failed", { status: 200 });
    }
    console.log("[followup] sent to", email, "tips:", tips.length);
  } catch (e) {
    console.error("[followup] resend error", e);
    return new Response("send error", { status: 200 });
  }

  return new Response("sent", { status: 200 });
}
