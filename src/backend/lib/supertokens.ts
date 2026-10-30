import { env } from "@backend/lib/env";
import { MiddlewareHandler } from "hono";
import { getCookie } from "hono/cookie";
import { serialize } from "hono/utils/cookie";
import {
  PreParsedRequest,
  CollectingResponse,
  middleware,
} from "supertokens-node/framework/custom";
import { verifySession as stVerifySession } from "supertokens-node/recipe/session/framework/custom";
import Session from "supertokens-node/recipe/session";
import { HTTPMethod } from "supertokens-node/types";
import type { TypeInput } from "supertokens-node/types";

import ThirdParty from "supertokens-node/recipe/thirdparty";
import Passwordless from "supertokens-node/recipe/passwordless";
import { HTTPException } from "hono/http-exception";
import { clientErrorResponse } from "../../shared/responses";

function setCookiesInHeaders(
  headers: Headers,
  cookies: CollectingResponse["cookies"],
) {
  for (const cookie of cookies) {
    headers.append(
      "Set-Cookie",
      serialize(cookie.key, cookie.value, {
        domain: cookie.domain,
        expires: new Date(cookie.expires),
        httpOnly: cookie.httpOnly,
        path: cookie.path,
        sameSite: cookie.sameSite,
        secure: cookie.secure,
      }),
    );
  }
}

function copyHeaders(source: Headers, destination: Headers): void {
  source.forEach((header) => {
    const value = source.get(header);
    if (value) {
      destination.append(header, value);
    }
  });
}

export const supertokensConfig: TypeInput = {
  // debug: true,
  framework: "custom",
  supertokens: {
    connectionURI: env.SUPERTOKENS_CONNECTION_URI as string,
    apiKey: env.SUPERTOKENS_API_KEY as string,
  },
  appInfo: {
    appName: "Freedom AI - Add-in",
    apiDomain: env.HOST as string,
    websiteDomain: env.HOST as string,
    apiBasePath: "/api/v1/auth",
    websiteBasePath: "/taskpane.html",
  },
  recipeList: [
    Session.init(),
    ThirdParty.init({
      signInAndUpFeature: {
        providers: [
          {
            config: {
              thirdPartyId: "google",
              clients: [
                {
                  clientId: env.GOOGLE_CLIENT_ID as string,
                  clientSecret: env.GOOGLE_CLIENT_SECRET as string,
                },
              ],
            },
          },
        ],
      },
    }),
    Passwordless.init({
      flowType: "USER_INPUT_CODE",
      contactMethod: "EMAIL",
    }),
  ],
};

export function supertokensMiddleware(): MiddlewareHandler {
  return async function (c, next) {
    const request = new PreParsedRequest({
      method: c.req.method as HTTPMethod,
      url: c.req.url,
      query: Object.fromEntries(new URL(c.req.url).searchParams.entries()),
      cookies: getCookie(c),
      headers: c.req.raw.headers as Headers,
      getFormBody: () => c.req.formData(),
      getJSONBody: () => c.req.json(),
    });
    const baseResponse = new CollectingResponse();

    const stMiddleware = middleware(() => request);

    const { handled, error } = await stMiddleware(request, baseResponse);

    if (error) {
      throw error;
    }

    if (handled) {
      setCookiesInHeaders(baseResponse.headers, baseResponse.cookies);
      return new Response(baseResponse.body, {
        status: baseResponse.statusCode,
        headers: baseResponse.headers,
      });
    }

    // Add session to c.req if it exists
    try {
      c.req.session = await Session.getSession(request, baseResponse, {
        sessionRequired: false,
      });

      await next();

      // Add cookies that were set by `getSession` to response
      setCookiesInHeaders(c.res.headers, baseResponse.cookies);
      // Copy headers that were set by `getSession` to response
      copyHeaders(baseResponse.headers, c.res.headers);
      return c.res;
    } catch (err) {
      if (Session.Error.isErrorFromSuperTokens(err)) {
        if (
          err.type === Session.Error.TRY_REFRESH_TOKEN ||
          err.type === Session.Error.INVALID_CLAIMS
        ) {
          return new Response("Unauthorized", {
            status: err.type === Session.Error.INVALID_CLAIMS ? 403 : 401,
          });
        }
      }
    }
  };
}

export function verifySession(): MiddlewareHandler {
  return async (c, next) => {
    const request = new PreParsedRequest({
      method: c.req.method as HTTPMethod,
      url: c.req.url,
      query: Object.fromEntries(new URL(c.req.url).searchParams.entries()),
      cookies: getCookie(c),
      headers: c.req.raw.headers as Headers,
      getFormBody: () => c.req.formData(),
      getJSONBody: () => c.req.json(),
    });

    const baseResponse = new CollectingResponse();
    const internalVerifySession = stVerifySession();

    const verifySessionResponse = (await internalVerifySession(
      request,
      baseResponse,
    )) as Error | undefined;

    if (typeof verifySessionResponse === "undefined") {
      await next();
    } else {
      throw new HTTPException(401, {
        res: c.json(clientErrorResponse("Unauthorized", 401)),
      });
    }
  };
}
