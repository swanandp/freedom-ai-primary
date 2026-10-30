import { Hono } from "hono";
import { verifySession } from "@backend/lib/supertokens";
import { clientErrorResponse, successResponse } from "@shared/responses";
import { getUser } from "supertokens-node";
import { Dependency } from "@backend/lib/dependency";
import AuthService from "./auth.service";
import { PrismaClient } from "@prisma/client";

type AuthContext = {
  Variables: {
    authService: AuthService;
  };
  db: PrismaClient;
};

const auth = new Hono<AuthContext>()
  .use(verifySession())
  .use(new Dependency((c) => new AuthService(c.db)).middleware("authService"))
  .get("/me", async (c) => {
    const userId = c.req.session?.getUserId();

    if (!userId) {
      return c.json(clientErrorResponse("Unauthorized", 401), 401);
    }

    // Get user data from SuperTokens
    const superTokensUser = await getUser(userId!);

    // Process user and organization data
    const { user } = await c.var.authService.processUserFromSuperTokens(
      superTokensUser?.id || userId,
      superTokensUser?.tenantIds?.[0]!, // Use tenantIds array - always present
      superTokensUser?.emails?.[0],
      undefined, // SuperTokens doesn't provide firstName/lastName, just use email
    );

    return c.json(
      successResponse(
        {
          user: {
            id: user.userId, //Supertoken id - No change in client side
            email: user.email,
          },
        },
        200,
      ),
    );
  })
  .get("/sessioninfo", (c) => {
    const session = c.req.session;
    return c.json(
      successResponse(
        {
          userId: session?.getUserId(),
          sessionHandle: session?.getHandle(),
          accessTokenPayload: session?.getAccessTokenPayload(),
          sessionDataInDatabase: session?.getSessionDataFromDatabase(),
        },
        200,
      ),
    );
  });

export default auth;
