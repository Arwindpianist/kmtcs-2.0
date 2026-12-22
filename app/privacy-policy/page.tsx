'use client';

import LegalPageShell, {
  LegalContactBlock,
  LegalList,
} from '@/app/components/legal/LegalPageShell';

export default function PrivacyPolicy() {
  return (
    <LegalPageShell
      badgeLabel="Legal"
      title="KM Training & Consulting Services Privacy Policy"
      effectiveDate="1st January 2025"
      intro={
        <p>
          KM Training & Consulting Services (&quot;we&quot;, &quot;us&quot;, &quot;our&quot;) is committed to
          protecting your privacy. This Privacy Policy outlines our practices regarding the collection, use,
          and disclosure of information that we receive from users of our services, including our website and
          training programs (collectively, the &quot;Services&quot;). By using our Services, you consent to the
          practices described in this Privacy Policy.
        </p>
      }
      sections={[
        {
          id: 'information-we-collect',
          title: '2. Information We Collect',
          content: (
            <>
              <p>We may collect and process the following types of information:</p>
              <LegalList>
                <li>
                  <span className="font-semibold text-foreground">Personal Information:</span> When you
                  register for our training courses, inquire about our services, or communicate with us, we
                  may collect personal information, including but not limited to your name, email address,
                  phone number, mailing address, and professional background.
                </li>
                <li>
                  <span className="font-semibold text-foreground">Payment Information:</span> If you make a
                  purchase, we may collect payment details such as credit card numbers and other financial
                  information necessary to process your payment. This information is processed securely
                  through third-party payment processors and is not stored by us.
                </li>
                <li>
                  <span className="font-semibold text-foreground">Usage Data:</span> We may collect
                  information about how you access and use our Services, including your IP address, browser
                  type, referring/exit pages, and the dates/times of your interactions.
                </li>
                <li>
                  <span className="font-semibold text-foreground">Cookies and Tracking Technologies:</span> We
                  may use cookies and similar tracking technologies to enhance your experience on our website,
                  analyze usage, and provide targeted advertising. You can manage your cookie preferences
                  through your browser settings.
                </li>
              </LegalList>
            </>
          ),
        },
        {
          id: 'how-we-use-your-information',
          title: '3. How We Use Your Information',
          content: (
            <>
              <p>We may use the information we collect for the following purposes:</p>
              <LegalList>
                <li>To provide and improve our Services</li>
                <li>To process your registrations and payments</li>
                <li>To communicate with you about your registrations, training sessions, and promotions</li>
                <li>To respond to your inquiries and provide customer support</li>
                <li>To analyze usage trends and improve our website and Services</li>
                <li>To comply with legal obligations</li>
              </LegalList>
            </>
          ),
        },
        {
          id: 'sharing-your-information',
          title: '4. Sharing Your Information',
          content: (
            <>
              <p>
                We do not sell, trade, or otherwise transfer your personal information to outside parties
                without your consent, except in the following circumstances:
              </p>
              <LegalList>
                <li>
                  <span className="font-semibold text-foreground">Service Providers:</span> We may share your
                  information with trusted third-party service providers who assist us in operating our
                  website, conducting our business, or servicing you, so long as those parties agree to keep
                  your information confidential.
                </li>
                <li>
                  <span className="font-semibold text-foreground">Legal Compliance:</span> We may disclose your
                  information if required to do so by law or in response to valid requests by public
                  authorities.
                </li>
                <li>
                  <span className="font-semibold text-foreground">Business Transfers:</span> In the event of a
                  merger, acquisition, or sale of all or a portion of our assets, your information may be
                  transferred as part of that business transaction.
                </li>
              </LegalList>
            </>
          ),
        },
        {
          id: 'data-security',
          title: '5. Data Security',
          content: (
            <p>
              We implement a variety of security measures to maintain the safety of your personal
              information. While we strive to use commercially acceptable means to protect your personal
              data, no method of transmission over the Internet or method of electronic storage is 100%
              secure. Therefore, we cannot guarantee its absolute security.
            </p>
          ),
        },
        {
          id: 'your-rights',
          title: '6. Your Rights',
          content: (
            <>
              <p>You have the right to:</p>
              <LegalList>
                <li>Access and request a copy of your personal information</li>
                <li>Request correction of any inaccuracies in your personal data</li>
                <li>Request deletion of your personal information, subject to our legal obligations</li>
                <li>Withdraw consent where processing is based on consent</li>
              </LegalList>
              <p>To exercise any of these rights, please contact us using the contact details provided below.</p>
            </>
          ),
        },
        {
          id: 'changes-to-this-privacy-policy',
          title: '7. Changes to This Privacy Policy',
          content: (
            <p>
              We may update our Privacy Policy from time to time. We will notify you of any changes by posting
              the new Privacy Policy on this page and updating the effective date. You are advised to review
              this Privacy Policy periodically for any changes. Your continued use of our Services after any
              modifications to the Privacy Policy will constitute your acknowledgment of the modifications and
              your consent to abide by and be bound by the modified policy.
            </p>
          ),
        },
        {
          id: 'contact-us',
          title: '8. Contact Us',
          content: (
            <>
              <p>If you have any questions about this Privacy Policy, please contact us:</p>
              <LegalContactBlock showCompanyName />
            </>
          ),
        },
      ]}
    />
  );
}
