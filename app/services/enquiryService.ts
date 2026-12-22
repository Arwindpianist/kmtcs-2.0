export interface EnquiryPayload {
  name: string;
  email: string;
  company?: string;
  phone: string;
  message: string;
  status: 'new' | 'in_progress' | 'completed' | 'cancelled' | 'archived';
  submission_type?:
    | 'general'
    | 'training_enquiry'
    | 'referral_application'
    | 'proforma_request'
    | 'payment'
    | 'custom_training';
  referral_code?: string | null;
  referral_partner_id?: string | null;
  training_table?: 'technical_trainings' | 'non_technical_trainings' | null;
  training_id?: string | null;
  training_title?: string | null;
  hr_name?: string | null;
  hr_email?: string | null;
  hr_phone?: string | null;
  country?: string | null;
  nationality?: string | null;
  locality_mode?: 'local' | 'international' | null;
  pax?: number | null;
  commission_status?: 'commission_pending' | 'commission_ready' | null;
  require_hr?: boolean;
}

export async function createEnquiry(enquiry: EnquiryPayload) {
  const response = await fetch('/api/contact-submissions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(enquiry),
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || 'Failed to create enquiry');
  }

  const result = await response.json();
  return result.data;
}

export function readReferralCodeFromUrl(): string | null {
  if (typeof window === 'undefined') return null;
  const fromQuery = new URLSearchParams(window.location.search).get('ref')?.trim();
  return fromQuery ? fromQuery.toUpperCase() : null;
}

export function persistReferralCode(code: string) {
  try {
    sessionStorage.setItem('kmtcs_referral_code', code.toUpperCase());
  } catch {
    // ignore storage failures
  }
}

export function readReferralCodeFromLocation(): string | null {
  if (typeof window === 'undefined') return null;

  const fromQuery = readReferralCodeFromUrl();
  if (fromQuery) {
    persistReferralCode(fromQuery);
    return fromQuery;
  }

  try {
    const stored = sessionStorage.getItem('kmtcs_referral_code');
    return stored ? stored.toUpperCase() : null;
  } catch {
    return null;
  }
}

export function readLocalityModeFromLocation(): 'local' | 'international' {
  if (typeof window === 'undefined') return 'local';
  const params = new URLSearchParams(window.location.search);
  const mode = (params.get('mode') || '').toLowerCase();
  if (mode === 'intl' || mode === 'international' || mode === 'i') return 'international';
  return 'local';
}
