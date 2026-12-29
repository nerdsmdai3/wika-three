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

type VapiAnalysis = {
  summary?: string;
  structuredData?: { scenario?: string; tips?: unknown };
};
type VapiCall = {
  name?: string;
  assistant?: { name?: string };
  metadata?: { email?: string; level?: string };
  analysis?: VapiAnalysis;
};

function isEmail(v: unknown): v is string {
  return typeof v === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
}

function cleanTips(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((t): t is string => typeof t === "string" && t.trim().length > 0)
    .map((t) => t.trim())
    .slice(0, 3);
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function buildEmail(summary: string, tips: string[], scenario?: string) {
  const tipItems = tips.map((t) => `<li style="margin:0 0 8px">${escapeHtml(t)}</li>`).join("");
  const scenarioLine = scenario
    ? `<p style="color:#64748b;font-size:14px;margin:0 0 16px">Scenario practiced: ${escapeHtml(scenario)}</p>`
    : "";
  const summaryBlock = summary
    ? `<p style="font-size:16px;line-height:1.5;margin:0 0 20px">${escapeHtml(summary)}</p>`
    : "";
  const tipsBlock = tips.length
    ? `<h2 style="font-size:16px;margin:0 0 10px">A few tips</h2><ul style="padding-left:20px;font-size:16px;line-height:1.5;margin:0 0 20px">${tipItems}</ul>`
    : "";
  const html = `<!doctype html><html><body style="margin:0;background:#f8fafc;padding:24px;font-family:-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,sans-serif;color:#0f172a">
<div style="max-width:520px;margin:0 auto;background:#fff;border-radius:16px;padding:28px">
<h1 style="font-size:22px;margin:0 0 16px">Your Wika practice recap</h1>
${scenarioLine}${summaryBlock}${tipsBlock}
<p style="color:#94a3b8;font-size:13px;margin:24px 0 0">Keep practicing anytime at wika-three-tau.vercel.app</p>
</div></body></html>`;

  const textTips = tips.map((t, i) => `${i + 1}. ${t}`).join("\n");
  const text = [
    "Your Wika practice recap",
    scenario ? `Scenario practiced: ${scenario}` : "",
    "",
    summary,
    tips.length ? "\nA few tips:" : "",
    textTips,
  ]
    .filter(Boolean)
    .join("\n");

  return { html, text };
}

export async function POST(req: Request) {
  const vapiKey = process.env.VAPI_API_KEY;
  const resendKey = process.env.RESEND_API_KEY;
  if (!vapiKey || !resendKey) {
    console.error("followup: missing VAPI_API_KEY or RESEND_API_KEY");
    return new Response("ok", { status: 200 });
  }

  let callId: string | undefined;
  try {
    const body = await req.json();
    const message = body?.message ?? body;
    if (message?.type && message.type !== "end-of-call-report") {
      return new Response("ignored", { status: 200 });
    }
    callId = message?.call?.id ?? message?.callId;
  } catch {
    return new Response("bad request", { status: 200 });
  }
  if (!callId || typeof callId !== "string") {
    return new Response("no call id", { status: 200 });
  }

  // Authoritative re-fetch — this is the verification step.
  let call: VapiCall;
  try {
    const res = await fetch(`${VAPI_BASE}/call/${encodeURIComponent(callId)}`, {
      headers: { Authorization: `Bearer ${vapiKey}` },
    });
    if (!res.ok) {
      // Unknown/forged id, or not ready — nothing we can trust to send.
      return new Response("unverified", { status: 200 });
    }
    call = (await res.json()) as VapiCall;
  } catch {
    return new Response("vapi fetch failed", { status: 200 });
  }

  const name = call.assistant?.name ?? call.name ?? "";
  if (!name.startsWith("Wika")) {
    return new Response("not a wika call", { status: 200 });
  }

  const email = call.metadata?.email;
  if (!isEmail(email)) {
    return new Response("no email", { status: 200 });
  }

  const summary = (call.analysis?.summary ?? "").trim();
  const tips = cleanTips(call.analysis?.structuredData?.tips);
  const scenario =
    typeof call.analysis?.structuredData?.scenario === "string"
      ? call.analysis.structuredData.scenario
      : undefined;
  if (!summary && tips.length === 0) {
    return new Response("nothing to send", { status: 200 });
  }

  const { html, text } = buildEmail(summary, tips, scenario);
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
      console.error("followup: resend failed", res.status, await res.text());
      return new Response("send failed", { status: 200 });
    }
  } catch (e) {
    console.error("followup: resend error", e);
    return new Response("send error", { status: 200 });
  }

  return new Response("sent", { status: 200 });
}
