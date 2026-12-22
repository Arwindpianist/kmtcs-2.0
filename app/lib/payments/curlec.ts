import crypto from 'crypto';
import Razorpay from 'razorpay';
import { serverLogger } from '@/app/lib/logger';

export function isCurlecConfigured(): boolean {
  return Boolean(
    process.env.RAZORPAY_CURLEC_KEY_ID &&
      process.env.RAZORPAY_CURLEC_KEY_SECRET &&
      (process.env.NEXT_PUBLIC_RAZORPAY_CURLEC_KEY_ID || process.env.RAZORPAY_CURLEC_KEY_ID)
  );
}

export function getCurlecPublicKey(): string | null {
  return (
    process.env.NEXT_PUBLIC_RAZORPAY_CURLEC_KEY_ID ||
    process.env.RAZORPAY_CURLEC_KEY_ID ||
    null
  );
}

function getCurlecClient() {
  const keyId = process.env.RAZORPAY_CURLEC_KEY_ID;
  const keySecret = process.env.RAZORPAY_CURLEC_KEY_SECRET;
  if (!keyId || !keySecret) {
    throw new Error('Razorpay Curlec is not configured');
  }
  return new Razorpay({ key_id: keyId, key_secret: keySecret });
}

export async function createCurlecOrder(params: {
  amountSen: number;
  receipt: string;
  notes: Record<string, string>;
}) {
  const client = getCurlecClient();
  return client.orders.create({
    amount: params.amountSen,
    currency: 'MYR',
    receipt: params.receipt.slice(0, 40),
    notes: params.notes,
  });
}

export async function fetchCurlecPayment(paymentId: string) {
  const client = getCurlecClient();
  return client.payments.fetch(paymentId);
}

export async function fetchCurlecOrder(orderId: string) {
  const client = getCurlecClient();
  return client.orders.fetch(orderId);
}

export function verifyCurlecCheckoutSignature(params: {
  orderId: string;
  paymentId: string;
  signature: string;
}): boolean {
  const secret = process.env.RAZORPAY_CURLEC_KEY_SECRET;
  if (!secret) return false;
  const expected = crypto
    .createHmac('sha256', secret)
    .update(`${params.orderId}|${params.paymentId}`)
    .digest('hex');
  const expectedBuffer = Buffer.from(expected);
  const receivedBuffer = Buffer.from(params.signature || '');
  if (expectedBuffer.length !== receivedBuffer.length) return false;
  return crypto.timingSafeEqual(expectedBuffer, receivedBuffer);
}

export function verifyCurlecWebhookSignature(rawBody: string, signature: string | null): boolean {
  const secret = process.env.RAZORPAY_CURLEC_WEBHOOK_SECRET;
  if (!secret || !signature) return false;
  const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
  const expectedBuffer = Buffer.from(expected);
  const receivedBuffer = Buffer.from(signature);
  if (expectedBuffer.length !== receivedBuffer.length) return false;
  return crypto.timingSafeEqual(expectedBuffer, receivedBuffer);
}

export function logCurlecError(context: string, error: unknown) {
  serverLogger.error(context, error);
}
