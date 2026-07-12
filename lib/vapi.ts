import Vapi from "@vapi-ai/web";

export function getVapiConfig() {
  const publicKey = process.env.NEXT_PUBLIC_VAPI_PUBLIC_KEY;
  const assistantId = process.env.NEXT_PUBLIC_VAPI_ASSISTANT_ID;
  if (!publicKey || !assistantId) {
    throw new Error(
      "Missing NEXT_PUBLIC_VAPI_PUBLIC_KEY or NEXT_PUBLIC_VAPI_ASSISTANT_ID"
    );
  }
  return { publicKey, assistantId };
}

export function createVapiClient(): Vapi {
  return new Vapi(getVapiConfig().publicKey);
}
