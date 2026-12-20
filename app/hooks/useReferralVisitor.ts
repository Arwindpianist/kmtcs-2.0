'use client';

import { useEffect, useState } from 'react';
import { readReferralCodeFromLocation } from '@/app/services/enquiryService';

export function useReferralVisitor() {
  const [isReferralVisitor, setIsReferralVisitor] = useState(false);

  useEffect(() => {
    setIsReferralVisitor(Boolean(readReferralCodeFromLocation()));
  }, []);

  return isReferralVisitor;
}
