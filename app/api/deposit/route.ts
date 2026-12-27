import { checkDeposit } from "@/lib/depositCheck";
import { isPaypalEnabled } from "@/lib/paypal";
import { verifyPaypalOrder } from "@/lib/paypalVerify";

export const dynamic = "force-dynamic";

// Checks a PayPal (sandbox) deposit with PayPal before the page counts it as paid. Stores nothing.
export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const answer = await checkDeposit(body, {
    verify: (orderId, amount) => verifyPaypalOrder(orderId, amount),
    paypalOn: isPaypalEnabled(process.env.NEXT_PUBLIC_PAYPAL_CLIENT_ID),
  });
  return Response.json(answer.body, { status: answer.status });
}
