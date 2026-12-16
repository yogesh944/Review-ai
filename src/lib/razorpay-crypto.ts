import crypto from 'node:crypto';

function timingSafeHexEqual(expectedHex: string, providedSignature: string): boolean {
  const cleanProvided = providedSignature.trim().toLowerCase();
  if (!/^[a-f0-9]+$/i.test(cleanProvided) || cleanProvided.length !== expectedHex.length) {
    return false;
  }
  const a = Buffer.from(expectedHex, 'hex');
  const b = Buffer.from(cleanProvided, 'hex');
  if (a.length !== b.length || a.length === 0) return false;
  return crypto.timingSafeEqual(a, b);
}

/**
 * Verifies Razorpay Checkout's HMAC-SHA256(order_id + '|' + payment_id, key_secret).
 */
export function verifyRazorpayCheckoutSignature(params: {
  orderId: string;
  paymentId: string;
  signature: string;
  keySecret: string;
}): boolean {
  if (!params.orderId || !params.paymentId || !params.signature || !params.keySecret) {
    return false;
  }
  const expected = crypto
    .createHmac('sha256', params.keySecret)
    .update(`${params.orderId}|${params.paymentId}`)
    .digest('hex');
  return timingSafeHexEqual(expected, params.signature);
}

/**
 * Verifies Razorpay Webhook X-Razorpay-Signature against raw request payload bytes.
 */
export function verifyRazorpayWebhookSignature(params: {
  rawBody: string;
  signature: string;
  webhookSecret: string;
}): boolean {
  if (!params.rawBody || !params.signature || !params.webhookSecret) {
    return false;
  }
  const expected = crypto
    .createHmac('sha256', params.webhookSecret)
    .update(params.rawBody)
    .digest('hex');
  return timingSafeHexEqual(expected, params.signature);
}
