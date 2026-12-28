import { clerkMiddleware } from "@clerk/nextjs/server";

const convexUrl = process.env.NEXT_PUBLIC_CONVEX_URL ?? "";

/**
 * Makes the Clerk session available and sets the content security policy.
 * Access is checked where it matters instead of by matching paths here: in the
 * signed-in layout for pages, and in the Convex functions for data.
 */
export default clerkMiddleware({
  contentSecurityPolicy: {
    directives: {
      // Convex uses https for requests and a WebSocket for live updates.
      "connect-src": [convexUrl, convexUrl.replace(/^http/, "ws")],
      "frame-ancestors": ["none"],
      "object-src": ["none"],
      "base-uri": ["self"],
    },
  },
});

export const config = {
  matcher: [
    // Everything except Next.js internals and static files.
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
