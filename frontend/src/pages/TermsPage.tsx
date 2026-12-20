import { Link } from "react-router-dom";
import { FileText } from "lucide-react";
import { useDocumentTitle } from "../hooks/useDocumentTitle";

export function TermsPage() {
  useDocumentTitle("Terms & Conditions");
  return (
    <>
      <section className="relative overflow-hidden border-b border-slate-200/70 bg-white">
        <div className="pointer-events-none absolute inset-0 bg-hero-glow" />
        <div className="container-page relative py-12 sm:py-16">
          <span className="eyebrow">
            <FileText size={13} /> Legal
          </span>
          <h1 className="mt-4 font-display text-4xl font-extrabold tracking-tight text-slate-900">Terms &amp; Conditions</h1>
          <p className="mt-3 text-sm text-slate-500">Effective date: December 20, 2026 · Last updated: December 20, 2026</p>
        </div>
      </section>

      <section className="bg-white py-10 sm:py-14">
        <div className="container-page max-w-3xl">
          <div className="prose-legal">
            <p>
              Welcome to PDF MASTER, a service operated by Emmanuel Darko Programs (“Emmanet”), founded and led by
              Emmanuel Darko in Accra, Ghana. These Terms &amp; Conditions (“Terms”) govern your access to and use of
              the PDF MASTER website, tools and services (together, the “Service”). By using the Service, creating an
              account or uploading a file, you agree to these Terms. If you do not agree, please do not use the
              Service.
            </p>

            <h2>1. The Service</h2>
            <p>
              PDF MASTER provides online tools to convert, extract, compress, merge, split, rotate, recognize text in
              and password-protect PDF documents. The Service is provided on an “as available” basis. We may add,
              change, suspend or discontinue features at any time, and we do not guarantee that any particular tool,
              format or file will always be available.
            </p>

            <h2>2. Accounts and security</h2>
            <p>
              You may use most tools without an account. If you create an account, you must provide accurate
              information and keep your password confidential. You are responsible for all activity under your
              account. Notify the site administrator promptly if you believe your account has been compromised. You
              must be at least 16 years old to create an account.
            </p>

            <h2>3. Acceptable use</h2>
            <p>You agree that you will not:</p>
            <ul>
              <li>Upload or process content that you do not have the right to use, or that infringes anyone’s intellectual property, privacy or other rights.</li>
              <li>Upload malware, exploits, deliberately corrupted files or anything designed to disrupt or damage the Service or other users.</li>
              <li>Attempt to bypass file limits, plan limits, rate limits, authentication, access controls or password protection.</li>
              <li>Use the Service to break a PDF password unless you know the password and are authorized to modify that document.</li>
              <li>Probe, scan, overload or automate the Service in a way that degrades performance or exposes other users’ data.</li>
              <li>Resell, sublicense or misrepresent the Service as your own without our written permission.</li>
              <li>Use the Service for unlawful purposes or in violation of applicable laws, including data protection and export laws.</li>
            </ul>
            <p>
              We may suspend or terminate access, remove content or refuse processing if we reasonably believe these
              rules have been broken.
            </p>

            <h2>4. Your files and content</h2>
            <p>
              You keep all rights to the files you upload and the results you create. You grant us a limited,
              temporary license to host, copy, process and transmit your files solely to provide the Service you
              requested and to keep the Service secure. You confirm that you have all permissions needed to upload
              and process your files.
            </p>
            <p>
              Uploaded files and results are temporary and are automatically deleted after 24 hours. Do not rely on
              PDF MASTER as a permanent storage service. Always keep your own copy of important documents. If you
              protect a PDF with a password, we do not store that password, and a forgotten password cannot be
              recovered.
            </p>

            <h2>5. File limits and fair use</h2>
            <p>
              The current limits (for example, maximum file size, number of files per job, page count and monthly
              conversions) are shown in the Service and may be updated from time to time. Limits differ by plan. We
              may impose additional reasonable limits to prevent abuse and keep the Service available for everyone.
            </p>

            <h2>6. Plans and payment</h2>
            <p>
              The Free plan is available at no charge and includes the limits described on the Pricing page. Paid
              plans (Pro and Business) add higher limits and are activated by the site administrator. Unless a
              separate checkout is explicitly offered, this deployment does not process card payments automatically
              and selecting a paid plan does not create a charge. Any paid plan terms, pricing and renewal details
              will be confirmed by the administrator before activation. You can stop using a paid plan at any time;
              refunds are governed by the terms communicated at purchase.
            </p>

            <h2>7. Third-party services</h2>
            <p>
              The Service relies on third-party hosting, database, queue and object-storage providers. Your use of
              those underlying services may be subject to their own terms. We are not responsible for third-party
              websites or services that we do not control.
            </p>

            <h2>8. Intellectual property</h2>
            <p>
              The PDF MASTER name, logo, interface, text, software and design are owned by us or our licensors and are
              protected by intellectual property laws. These Terms do not give you any right to use our branding or
              copy, modify, distribute or reverse engineer the Service, except as permitted by law. Open-source
              components remain subject to their respective licenses.
            </p>

            <h2>9. Disclaimers</h2>
            <p>
              The Service is provided “as is” and “as available”, without warranties of any kind, whether express or
              implied, including warranties of merchantability, fitness for a particular purpose, accuracy and
              non-infringement. Automated conversion and OCR are inherently imperfect: formatting, tables, fonts,
              images and recognized text may contain errors. You are responsible for reviewing every output before
              relying on it. We do not warrant that the Service will be uninterrupted, secure or error-free.
            </p>

            <h2>10. Limitation of liability</h2>
            <p>
              To the maximum extent permitted by law, PDF MASTER and its operators, affiliates, suppliers and
              licensors will not be liable for any indirect, incidental, special, consequential, exemplary or
              punitive damages, or for any loss of profits, revenue, data, documents, goodwill or business
              opportunity, arising out of or relating to your use of the Service. To the maximum extent permitted by
              law, our total aggregate liability for all claims relating to the Service will not exceed the greater of
              (a) the amount you paid us for the Service in the 12 months before the claim arose, or (b) USD 50.
              Some jurisdictions do not allow certain limitations, so parts of this section may not apply to you.
            </p>

            <h2>11. Indemnification</h2>
            <p>
              You agree to defend, indemnify and hold harmless PDF MASTER and its operators from claims, damages,
              losses and expenses (including reasonable legal fees) arising from your files, your use of the Service
              or your breach of these Terms or applicable law.
            </p>

            <h2>12. Termination</h2>
            <p>
              You may stop using the Service at any time and ask for your account to be deleted. We may suspend or
              terminate your access if you breach these Terms, if required by law, or if continuing would create risk
              or legal exposure. Temporary files are deleted within 24 hours; account records are handled as
              described in our Privacy Policy.
            </p>

            <h2>13. Changes to these Terms</h2>
            <p>
              We may update these Terms from time to time. The “Last updated” date shows when they were last revised.
              If changes are material, we will take reasonable steps to notify account holders. Continuing to use the
              Service after changes take effect means you accept the updated Terms.
            </p>

            <h2>14. Governing law and disputes</h2>
            <p>
              These Terms are governed by the laws of the Republic of Ghana, where the operator of PDF MASTER,
              Emmanuel Darko Programs (Emmanet), is established, without regard to conflict-of-law rules. Any dispute
              will be subject to the exclusive jurisdiction of the courts located in Ghana, unless mandatory
              consumer protection laws give you the right to bring proceedings in your local courts.
            </p>

            <h2>15. Contact</h2>
            <p>
              Questions about these Terms? Contact Emmanuel Darko Programs (Emmanet), the operator of PDF MASTER,
              using the contact details published on the website where you accessed the Service.
            </p>
          </div>

          <div className="mt-12 flex flex-col items-start justify-between gap-4 rounded-2xl border border-slate-200 bg-slate-50 p-6 sm:flex-row sm:items-center">
            <div>
              <p className="text-sm font-semibold text-slate-900">Your privacy matters</p>
              <p className="mt-1 text-sm text-slate-600">Learn how we handle files, accounts and temporary storage.</p>
            </div>
            <Link to="/privacy" className="btn-secondary shrink-0">View Privacy Policy</Link>
          </div>
        </div>
      </section>
    </>
  );
}
