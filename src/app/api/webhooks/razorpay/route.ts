import { NextResponse } from 'next/server';
import { verifyRazorpayWebhookSignature } from '@/lib/razorpay-crypto';
import {
  fulfillRazorpayPayment,
  getRazorpayConfig,
  handleRazorpayRefund,
  markRazorpayPaymentFailed,
} from '@/lib/razorpay';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface RazorpayWebhookPayload {
  event?: string;
  payload?: {
    payment?: {
      entity?: {
        id?: string;
        order_id?: string | null;
        error_description?: string | null;
      };
    };
    refund?: {
      entity?: {
        payment_id?: string;
      };
    };
  };
}

export async function POST(request: Request) {
  const cfg = getRazorpayConfig();
  if (!cfg || !cfg.webhookSecret) {
    return NextResponse.json(
      { error: 'Razorpay webhook secret is not configured.' },
      { status: 503 }
    );
  }

  const signature = request.headers.get('x-razorpay-signature') ?? '';
  let rawBody = '';
  try {
    rawBody = await request.text();
  } catch {
    return NextResponse.json({ error: 'Unable to read request body.' }, { status: 400 });
  }

  const valid = verifyRazorpayWebhookSignature({
    rawBody,
    signature,
    webhookSecret: cfg.webhookSecret,
  });

  if (!valid) {
    return NextResponse.json({ error: 'Invalid webhook signature.' }, { status: 401 });
  }

  let data: RazorpayWebhookPayload;
  try {
    data = JSON.parse(rawBody) as RazorpayWebhookPayload;
  } catch {
    return NextResponse.json({ error: 'Invalid webhook JSON.' }, { status: 400 });
  }

  const eventName = data.event ?? '';
  const paymentEntity = data.payload?.payment?.entity;
  const refundEntity = data.payload?.refund?.entity;

  try {
    if (
      (eventName === 'payment.captured' || eventName === 'order.paid') &&
      paymentEntity?.id &&
      paymentEntity?.order_id
    ) {
      try {
        await fulfillRazorpayPayment({
          orderId: paymentEntity.order_id,
          paymentId: paymentEntity.id,
          via: 'webhook',
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : '';
        // Ignore webhooks for unrelated Razorpay orders outside BizReviews cleanly so Razorpay stops retrying.
        if (!msg.includes('Payment order not found')) {
          throw err;
        }
      }
    } else if (eventName === 'payment.failed' && paymentEntity?.order_id) {
      await markRazorpayPaymentFailed({
        orderId: paymentEntity.order_id,
        paymentId: paymentEntity.id ?? null,
        reason: paymentEntity.error_description ?? 'Payment failed',
      });
    } else if (eventName === 'refund.processed') {
      const refundedPaymentId = refundEntity?.payment_id ?? paymentEntity?.id;
      if (refundedPaymentId) {
        await handleRazorpayRefund(refundedPaymentId);
      }
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error(`Razorpay webhook (${eventName}) processing error:`, error);
    return NextResponse.json({ error: 'Webhook processing failed.' }, { status: 500 });
  }
}
