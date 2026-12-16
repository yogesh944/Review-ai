import { NextResponse } from 'next/server';
import { requireAuthenticatedBrand } from '@/lib/auth';
import { fulfillRazorpayPayment, isRazorpayConfigured } from '@/lib/razorpay';
import { verifyBillingPaymentSchema } from '@/lib/validation';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const auth = await requireAuthenticatedBrand(request);
  if (!auth.ok) return auth.response;

  if (!isRazorpayConfigured()) {
    return NextResponse.json(
      { error: 'Razorpay payment keys are not configured.' },
      { status: 503 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid payment verification payload.' }, { status: 400 });
  }

  const parsed = verifyBillingPaymentSchema.safeParse(body);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message ?? 'Invalid Razorpay confirmation fields.';
    return NextResponse.json({ error: firstIssue }, { status: 400 });
  }

  try {
    const result = await fulfillRazorpayPayment({
      orderId: parsed.data.razorpay_order_id,
      paymentId: parsed.data.razorpay_payment_id,
      signature: parsed.data.razorpay_signature,
      via: 'checkout_verify',
      expectedUserId: auth.context.user.id,
    });

    return NextResponse.json({
      ok: true,
      alreadyFulfilled: result.alreadyFulfilled,
      expiresAt: result.expiresAt,
      redirectTo: '/admin',
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Payment verification failed.';
    console.error('POST /api/billing/verify failed:', message);

    const status =
      message.includes('Invalid Razorpay payment signature') ||
      message.includes('does not belong') ||
      message.includes('mismatch') ||
      message.includes('not been captured')
        ? 400
        : message.includes('not found')
          ? 404
          : 500;

    return NextResponse.json({ error: message }, { status });
  }
}
