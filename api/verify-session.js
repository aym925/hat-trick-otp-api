import jwt from "jsonwebtoken";
import { getJwtConfig } from "../lib/config.js";
import { prepareRequest, sendJson } from "../lib/http.js";

export default async function handler(req, res) {
  if (!prepareRequest(req, res)) return;

  const authorization = typeof req.headers.authorization === "string" ? req.headers.authorization : "";
  const match = authorization.match(/^Bearer\s+(.+)$/i);
  if (!match) {
    return sendJson(res, 401, { ok: false, authenticated: false, error: "MISSING_TOKEN" });
  }

  try {
    const config = getJwtConfig();
    const decoded = jwt.verify(match[1], config.secret, {
      algorithms: ["HS256"],
      issuer: config.issuer,
      audience: config.audience,
    });

    if (!decoded || typeof decoded !== "object" || decoded.email_verified !== true || typeof decoded.email !== "string") {
      return sendJson(res, 401, { ok: false, authenticated: false, error: "INVALID_TOKEN" });
    }

    return sendJson(res, 200, {
      ok: true,
      authenticated: true,
      email: decoded.email,
      expiresAt: decoded.exp,
    });
  } catch {
    return sendJson(res, 401, { ok: false, authenticated: false, error: "INVALID_OR_EXPIRED_TOKEN" });
  }
}
