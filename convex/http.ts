import { httpRouter } from "convex/server";
import { httpAction } from "./_generated/server";
import { internal } from "./_generated/api";

const http = httpRouter();

// Stripe webhook endpoint: https://<your-deployment>.convex.site/stripe/webhook
http.route({
  path: "/stripe/webhook",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const signature = request.headers.get("stripe-signature");
    if (!signature) return new Response("Missing Stripe signature", { status: 400 });

    const payload = await request.text();
    try {
      const verified = await ctx.runAction(internal.billing.handleStripeWebhook, { payload, signature });
      if (!verified) return new Response("Invalid signature", { status: 400 });
    } catch (error) {
      console.error("Stripe webhook failed", error);
      return new Response("Webhook handler error", { status: 500 });
    }
    return new Response(null, { status: 200 });
  }),
});

export default http;
