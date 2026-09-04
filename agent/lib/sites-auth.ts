import {
  type AuthFn,
  UnauthenticatedError,
  verifyHttpBasic,
  withAuthChallenges,
} from "eve/channels/auth";

const challenges = [
  { scheme: "Basic", parameters: { realm: "boardroom-sites", charset: "UTF-8" } },
] as const;

export const sitesAuth: AuthFn<Request> = withAuthChallenges((request) => {
  const authorization = request.headers.get("authorization");
  if (!authorization || !/^Basic(?:\s|$)/i.test(authorization.trim())) return null;

  // Resolve at request time so builds never need, or capture, the shared secret.
  const password = process.env.BOARDROOM_EVE_PASSWORD;
  if (!password?.trim()) {
    throw new UnauthenticatedError({
      code: "boardroom_sites_auth_not_configured",
      message: "Sites service authentication is not configured.",
      challenges,
    });
  }

  const result = verifyHttpBasic(authorization, {
    username: "boardroom-sites",
    password,
  });
  // An explicit failed Basic attempt must not fall through to local development.
  if (!result.ok) throw new UnauthenticatedError({ challenges });
  return result.sessionAuth;
}, challenges);
