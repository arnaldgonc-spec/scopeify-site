import type { NextFetchEvent, NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";

const isCheckout = createRouteMatcher(["/checkout(.*)"]);
const isProtected = createRouteMatcher(["/dashboard(.*)", "/settings(.*)", "/reports(.*)"]);

const clerk = clerkMiddleware(
  async (auth, req) => {
    // People arriving from a pricing card are usually new, so send them to sign-up, then back here.
    if (isCheckout(req)) {
      const { userId, redirectToSignUp } = await auth();
      if (!userId) return redirectToSignUp({ returnBackUrl: req.url });
    }
    if (isProtected(req)) await auth.protect();
  },
  { signInUrl: "/sign-in", signUpUrl: "/sign-up" },
);

export default function proxy(req: NextRequest, event: NextFetchEvent) {
  // The landing page is static and needs no sign-in check, so keep it fast and independent of Clerk.
  if (req.nextUrl.pathname === "/") return NextResponse.next();
  return clerk(req, event);
}

export const config = {
  matcher: [
    // Skip Next.js internals and all static files, unless found in search params
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    // Always run for API routes
    "/(api|trpc)(.*)",
  ],
};
