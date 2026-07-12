import Vapi from "@vapi-ai/web";

export function getVapiConfig() {
  const publicKey = process.env.NEXT_PUBLIC_VAPI_PUBLIC_KEY;
  if (!publicKey) {
    throw new Error("Missing NEXT_PUBLIC_VAPI_PUBLIC_KEY");
  }
  return { publicKey };
}

export function createVapiClient(): Vapi {
  return new Vapi(getVapiConfig().publicKey);
}
