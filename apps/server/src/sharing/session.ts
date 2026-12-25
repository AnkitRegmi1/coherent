import { SignInRequest, type Session } from "@coherent/protocol";
import { Router, type RequestHandler } from "express";
import { SESSION_COOKIE, SESSION_LENGTH, type Owner } from "../security.ts";

/** Signing in and out as the owner. */
export function sessionRoutes(owner: Owner): Router {
  const router = Router();

  router.get("/session", (request, response) => {
    response.json({
      signedIn: owner.isOwner(request),
      hasPassword: owner.hasPassword,
    } satisfies Session);
  });

  router.post("/session", (request, response) => {
    const body = SignInRequest.safeParse(request.body);
    const result = owner.signIn(body.success ? body.data.password : "");
    if ("error" in result) {
      response.status(result.error === "TOO_MANY_TRIES" ? 429 : 401).json(result);
      return;
    }
    response.cookie(SESSION_COOKIE, result.session, {
      httpOnly: true,
      sameSite: "strict",
      // The hosting service handles HTTPS and says so in this header.
      secure: request.get("X-Forwarded-Proto")?.startsWith("https") ?? false,
      maxAge: SESSION_LENGTH,
    });
    response.json(null);
  });

  router.delete("/session", (request, response) => {
    owner.signOut(request);
    response.clearCookie(SESSION_COOKIE);
    response.json(null);
  });

  return router;
}

export function onlyOwner(owner: Owner): RequestHandler {
  return (request, response, next) => {
    if (owner.isOwner(request)) next();
    else response.status(401).json({ error: "SIGN_IN_NEEDED" });
  };
}
