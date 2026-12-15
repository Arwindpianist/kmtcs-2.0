import Link from 'next/link';

export default function Footer() {
  return (
    <footer className="border-t border-border bg-muted text-foreground">
      <div className="container mx-auto px-6 py-10">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-4">
          <div className="lg:col-span-2">
            <h3 className="mb-3 text-lg font-bold tracking-tight">KM Training &amp; Consulting Services</h3>
            <p className="text-sm text-muted-foreground">MYCO ID: 202103259999</p>
            <p className="text-sm text-muted-foreground">
              Business Registration No: 202103259999 (SA0571127-K)
            </p>
          </div>

          <div>
            <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">
              Contact
            </h3>
            <div className="space-y-2 text-sm text-muted-foreground">
              <p>
                <a
                  href="tel:+60102175360"
                  className="transition-colors hover:text-primary"
                >
                  +6010 - 217 5360
                </a>
              </p>
              <p>
                <a
                  href="mailto:info@kmtcs.com.my"
                  className="transition-colors hover:text-primary"
                >
                  info@kmtcs.com.my
                </a>
              </p>
            </div>
          </div>

          <div>
            <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">
              Location
            </h3>
            <address className="not-italic text-sm leading-relaxed text-muted-foreground">
              D5-10-3A Evergreen Park Scot Pine,
              <br />
              Persiaran SL 1, Bandar Sungai Long,
              <br />
              43000 Kajang, Selangor.
            </address>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-4 border-t border-border pt-6 sm:flex-row">
          <p className="text-sm text-muted-foreground">
            &copy; {new Date().getFullYear()} KMTCS. All rights reserved.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2">
            <Link
              href="/news"
              className="text-sm text-muted-foreground transition-colors hover:text-foreground"
            >
              News
            </Link>
            <Link
              href="/referral"
              className="text-sm text-muted-foreground transition-colors hover:text-foreground"
            >
              Referral partners
            </Link>
            <Link
              href="/privacy-policy"
              className="text-sm text-muted-foreground transition-colors hover:text-foreground"
            >
              Privacy Policy
            </Link>
            <Link
              href="/terms-of-service"
              className="text-sm text-muted-foreground transition-colors hover:text-foreground"
            >
              Terms of Service
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
