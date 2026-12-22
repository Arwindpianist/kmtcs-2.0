export function roundMyr(amount: number): number {
  if (!Number.isFinite(amount)) {
    throw new Error('Invalid MYR amount');
  }
  return Math.round(amount * 100) / 100;
}

export function toSen(amount: number): number {
  return Math.round(roundMyr(amount) * 100);
}

export function parsePositiveAmount(value: unknown): number | null {
  const parsed = Number.parseFloat(String(value ?? ''));
  if (!Number.isFinite(parsed) || parsed <= 0) return null;
  return Math.round(parsed * 100) / 100;
}

export function clampPax(value: unknown): number {
  const parsed = Number.parseInt(String(value ?? '1'), 10);
  if (!Number.isFinite(parsed) || parsed < 1) return 1;
  return Math.min(parsed, 250);
}

export function isUuid(value: string | null | undefined): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    String(value || '').trim()
  );
}

export function publicOrigin(request?: Request | null): string {
  if (request) {
    try {
      return new URL(request.url).origin;
    } catch {
      // fall through
    }
  }
  return (process.env.NEXT_PUBLIC_URL || 'http://localhost:3000').replace(/\/$/, '');
}

export function sitePaymentLinkUrl(id: string, request?: Request | null): string {
  return `${publicOrigin(request)}/payment?payment_link_id=${encodeURIComponent(id)}`;
}
