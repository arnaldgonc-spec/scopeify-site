import type { AuthConfig } from "convex/server";

// Lets Convex trust Clerk sign-ins. Set CLERK_FRONTEND_API_URL in the Convex dashboard
// (Clerk Dashboard → Integrations → Convex shows the value).
export default {
  providers: [
    {
      domain: process.env.CLERK_FRONTEND_API_URL!,
      applicationID: "convex",
    },
  ],
} satisfies AuthConfig;
