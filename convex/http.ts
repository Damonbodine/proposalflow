import { httpRouter } from "convex/server";
import { httpAction } from "./_generated/server";

const http = httpRouter();

// Clerk webhook: DISABLED.
//
// This endpoint used to create and update users from any POST body, with no
// check that the request really came from Clerk, so anyone on the internet
// could create accounts or rewrite a user's name and email. Users are now
// created from the verified Clerk session on first sign-in
// (users:ensureCurrentUser), so the app works without this webhook.
//
// To turn it back on, verify the Svix signature first (svix-id,
// svix-timestamp and svix-signature headers, checked against the endpoint's
// signing secret stored as a Convex env var such as CLERK_WEBHOOK_SECRET),
// reject anything that fails, and only then call an internal mutation.
http.route({
  path: "/clerk-webhook",
  method: "POST",
  handler: httpAction(async () => {
    return new Response(
      JSON.stringify({ error: "Webhook disabled until signature verification is added" }),
      { status: 503, headers: { "Content-Type": "application/json" } }
    );
  }),
});

export default http;
