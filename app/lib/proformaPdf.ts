import PDFDocument from 'pdfkit';

export type ProformaPdfInput = {
  invoiceId: string;
  customerName: string;
  customerEmail: string;
  company?: string | null;
  hrName?: string | null;
  hrEmail?: string | null;
  trainingTitle: string;
  durationLabel: string;
  unitAmount: number;
  pax: number;
  totalAmount: number;
  currency: string;
  referralCode?: string | null;
  issuedAt?: Date;
};

function money(amount: number, currency: string) {
  const code = currency.toUpperCase();
  return `${code} ${amount.toFixed(2)}`;
}

export async function buildProformaPdfBuffer(input: ProformaPdfInput): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 50, size: 'A4' });
    const chunks: Buffer[] = [];

    doc.on('data', (chunk) => chunks.push(Buffer.from(chunk)));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const issued = input.issuedAt || new Date();

    doc.fontSize(20).fillColor('#1e40af').text('KMTCS Proforma Invoice', { align: 'left' });
    doc.moveDown(0.5);
    doc.fontSize(10).fillColor('#334155').text('KM Training & Consulting Services');
    doc.text(`Issued: ${issued.toLocaleString('en-GB', { timeZone: 'Asia/Kuala_Lumpur' })}`);
    doc.text(`Reference: ${input.invoiceId}`);
    if (input.referralCode) doc.text(`Referral code: ${input.referralCode}`);

    doc.moveDown();
    doc.fontSize(12).fillColor('#0f172a').text('Bill To');
    doc.fontSize(10).fillColor('#334155');
    doc.text(input.customerName);
    doc.text(input.customerEmail);
    if (input.company) doc.text(input.company);
    if (input.hrName || input.hrEmail) {
      doc.moveDown(0.5);
      doc.text(`HR: ${[input.hrName, input.hrEmail].filter(Boolean).join(' — ')}`);
    }

    doc.moveDown();
    doc.fontSize(12).fillColor('#0f172a').text('Training');
    doc.fontSize(10).fillColor('#334155');
    doc.text(input.trainingTitle);
    doc.text(`Duration: ${input.durationLabel}`);
    doc.text(`Participants (pax): ${input.pax}`);

    doc.moveDown();
    doc.fontSize(12).fillColor('#0f172a').text('Amount');
    doc.fontSize(10).fillColor('#334155');
    doc.text(`Unit price: ${money(input.unitAmount, input.currency)}`);
    doc.text(`Quantity: ${input.pax}`);
    doc.fontSize(12).fillColor('#0f172a').text(`Total: ${money(input.totalAmount, input.currency)}`);

    doc.moveDown();
    doc.fontSize(9).fillColor('#64748b').text(
      'This is a proforma invoice for approval purposes. No SST/VAT is charged. Payment instructions will be provided separately or via the KMTCS payment page.'
    );

    doc.end();
  });
}
