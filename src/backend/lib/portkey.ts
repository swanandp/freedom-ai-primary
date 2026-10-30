import { createOpenAI } from "@ai-sdk/openai";
import { createHeaders, PORTKEY_GATEWAY_URL } from "portkey-ai";
import { env } from "./env";

const portkey = createOpenAI({
  baseURL: PORTKEY_GATEWAY_URL,
  apiKey: env.PORTKEY_API_KEY,
  headers: createHeaders({
    config: env.PORTKEY_CONFIG_ID,
    apiKey: env.PORTKEY_API_KEY,
  }),
});

export { portkey };
