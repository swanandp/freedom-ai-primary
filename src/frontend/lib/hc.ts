import type { AppType } from "@backend/index";
import { hc as _hc } from "hono/client";
import ky from "ky";
import { APIResponse } from "@shared/responses";

const instance = ky.create({
  retry: 0,
  timeout: 150 * 1000, // 2.5 minutes timeout for API requests (AI operations can take time)
  hooks: {
    beforeError: [
      async (error) => {
        const { response } = error;
        if (response && response.body) {
          try {
            const body = await response.json<APIResponse>();
            error.message = body.message || error.message;
          } catch {
            // If JSON parsing fails, keep original error
          }
        }
        return error;
      },
    ],
  },
});

export const hc = _hc<AppType>(`${import.meta.env.VITE_HOST}/api`, {
  fetch: instance,
});
