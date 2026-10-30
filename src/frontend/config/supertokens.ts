import SuperTokens from "supertokens-web-js";
import Session from "supertokens-web-js/recipe/session";
import Passwordless from "supertokens-web-js/recipe/passwordless";
import ThirdParty from "supertokens-web-js/recipe/thirdparty";
import { SuperTokensConfig } from "supertokens-web-js/lib/build/types";

const SUPERTOKENS_CONFIG: SuperTokensConfig = {
  enableDebugLogs: false,
  appInfo: {
    apiDomain: import.meta.env.VITE_HOST,
    apiBasePath: "/api/v1/auth",
    appName: "Freedom AI - Add-in",
  },
  recipeList: [Session.init(), Passwordless.init(), ThirdParty.init()],
};

let initialized = false;

/**
 * Initializes SuperTokens with the configured settings
 * @param {boolean} forceInit - Whether to force initialization even if already initialized (useful for dialog contexts)
 * @returns {void}
 */
export const superTokensAppInit = (forceInit: boolean = false) => {
  if (initialized && !forceInit) {
    return;
  }

  SuperTokens.init(SUPERTOKENS_CONFIG);

  initialized = true;
};
