/**
 * Auth0 Action "Ecoscope tenant check" (trigger: Login / post-login). Not deployed from this repo: paste it in the
 * Auth0 dashboard (Actions → Library → Create Action), Deploy, and add it to the Login flow (Actions → Triggers →
 * post-login). See "Login (Auth0)" in the Ecoscope README.
 *
 * One Auth0 application per gemeente. A user may only log in to the application of the gemeente in their
 * app_metadata.ecoscope_tenant; the gemeente goes into the ID token, and the Ecoscope Worker checks it again
 * against its own tenant (`tenantClaim` in app/lib/auth.ts). Without this Action nobody gets into Ecoscope.
 * Keep TENANT_BY_CLIENT in step with AUTH0_CLIENT_ID in wrangler.jsonc.
 */
const TENANT_BY_CLIENT = {
  xFV4HbpnwLKmuyBFtUZMODYxXP82glKH: "waddinxveen",
  i0502B36xcv3QlTVeWnSI0HYIVX1325L: "zoeterwoude",
  EqsuaD9olK3nFBjC05rMINKUVsCybyUU: "kaag-en-braassem",
  "7SWKtF3l9SvATJZqvBgtsAprP7LxZ2n8": "default",
};
const CLAIM = "https://ecoscope.homeplan/tenant";

exports.onExecutePostLogin = async (event, api) => {
  const tenant = TENANT_BY_CLIENT[event.client.client_id];
  // Other applications in this Auth0 tenant are left alone.
  if (!tenant) return;
  const userTenant = event.user.app_metadata && event.user.app_metadata.ecoscope_tenant;
  if (userTenant !== tenant) {
    api.access.deny("Dit account heeft geen toegang tot de Ecoscope van deze gemeente.");
    return;
  }
  api.idToken.setCustomClaim(CLAIM, tenant);
};
