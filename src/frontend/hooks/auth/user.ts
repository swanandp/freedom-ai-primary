import { useQuery } from "@tanstack/react-query";
import { hc } from "@frontend/lib/hc";
import type { APIResponse } from "@shared/responses";
import type { MeResponseData } from "@shared/types/auth";

export const userQueryKey = ["user"];

/**
 * Fetches the authenticated user's basic info.
 * @return {import("@tanstack/react-query").UseQueryResult<APIResponse<MeResponseData>>}
 */
export const useUser = () => {
  return useQuery<APIResponse<MeResponseData>>({
    queryKey: userQueryKey,
    queryFn: async () => {
      const res = await hc.v1.auth.me.$get();
      return (await res.json()) as APIResponse<MeResponseData>;
    },
  });
};
