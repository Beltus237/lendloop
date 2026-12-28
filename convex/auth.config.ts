import type { AuthConfig } from "convex/server";

/** Convex accepts only tokens issued by this Clerk application. */
export default {
  providers: [
    {
      domain: process.env.CLERK_JWT_ISSUER_DOMAIN!,
      applicationID: "convex",
    },
  ],
} satisfies AuthConfig;
