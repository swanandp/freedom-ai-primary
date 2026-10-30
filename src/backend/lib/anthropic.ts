import { env } from "@backend/lib/env";
import { createAnthropic } from "@ai-sdk/anthropic";

export const anthropic = createAnthropic({
  apiKey: env.ANTHROPIC_API_KEY,
});
