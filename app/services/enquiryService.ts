export interface EnquiryPayload {
  name: string;
  email: string;
  company?: string;
  phone: string;
  message: string;
  status: 'new' | 'in_progress' | 'completed' | 'cancelled' | 'archived';
  submission_type?: 'general' | 'training_enquiry' | 'referral_application';
  referral_code?: string | null;
  referral_partner_id?: string | null;
  training_table?: 'technical_trainings' | 'non_technical_trainings' | null;
  training_id?: string | null;
  training_title?: string | null;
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

export function readReferralCodeFromLocation(): string | null {
  if (typeof window === 'undefined') return null;

  const params = new URLSearchParams(window.location.search);
  const fromQuery = params.get('ref')?.trim();
  if (fromQuery) {
    try {
      sessionStorage.setItem('kmtcs_referral_code', fromQuery.toUpperCase());
    } catch {
      // ignore storage failures
    }
    return fromQuery.toUpperCase();
  }

  try {
    const stored = sessionStorage.getItem('kmtcs_referral_code');
    return stored ? stored.toUpperCase() : null;
  } catch {
    return null;
  }
}
