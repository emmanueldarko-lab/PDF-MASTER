import { Link } from "react-router-dom";
import { ShieldCheck } from "lucide-react";
import { useDocumentTitle } from "../hooks/useDocumentTitle";

export function PrivacyPage() {
  useDocumentTitle("Privacy Policy");
  return (
    <>
      <section className="relative overflow-hidden border-b border-slate-200/70 bg-white">
        <div className="pointer-events-none absolute inset-0 bg-hero-glow" />
        <div className="container-page relative py-12 sm:py-16">
          <span className="eyebrow">
            <ShieldCheck size={13} /> Legal
          </span>
          <h1 className="mt-4 font-display text-4xl font-extrabold tracking-tight text-slate-900">Privacy Policy</h1>
          <p className="mt-3 text-sm text-slate-500">Effective date: December 20, 2026 · Last updated: December 20, 2026</p>
        </div>
      </section>

      <section className="bg-white py-10 sm:py-14">
        <div className="container-page max-w-3xl">
          <div className="prose-legal">
            <p>
              PDF MASTER (“PDF MASTER”, “we”, “us” or “our”) is a product of Emmanuel Darko Programs (“Emmanet”),
              founded and led by Emmanuel Darko in Accra, Ghana. Emmanet provides the online PDF conversion and
              document management tools. This Privacy Policy explains what information we collect, how we use it,
              how long we keep it and the choices you have. We designed the service to collect as little personal
              information as possible.
            </p>

            <h2>1. Information we collect</h2>
            <h3>Account information</h3>
            <p>
              If you create an account, we collect your email address, your name (if you provide one) and a securely
              hashed version of your password. We never store your password in plain text. You can optionally tell us
              your display name and change your email address in Account Settings.
            </p>
            <h3>Uploaded documents and conversion results</h3>
            <p>
              When you use a tool, we temporarily store the file you upload and the result we generate so that you can
              download it. We also record basic metadata such as the original filename, file size, page count, file
              type, a SHA-256 fingerprint, the tool used and the conversion status.
            </p>
            <h3>Usage and technical information</h3>
            <p>
              We keep records of conversions, downloads and account usage so we can enforce plan limits, show your
              dashboard and history, prevent abuse and keep the service reliable. Like most online services, our
              hosting providers may process technical data such as IP address, browser user agent and request times in
              standard server logs.
            </p>
            <h3>Authentication data</h3>
            <p>
              We use short-lived access tokens and rotating refresh tokens to keep you signed in. These tokens are
              stored in your browser’s local storage. Refresh tokens can be revoked when you sign out, change your
              password or when they expire.
            </p>

            <h2>2. How we use information</h2>
            <ul>
              <li>To provide the conversion tools you request and deliver the files you download.</li>
              <li>To create and secure your account, authenticate you and manage your sessions.</li>
              <li>To maintain your conversion history and dashboard while results are available.</li>
              <li>To enforce free and paid plan limits and measure service usage in aggregate.</li>
              <li>To detect, prevent and investigate abuse, fraud, security incidents and technical problems.</li>
              <li>To comply with applicable legal obligations and enforce our Terms &amp; Conditions.</li>
            </ul>
            <p>
              We do not use your documents to train artificial intelligence models, and we do not sell your personal
              information or documents to anyone.
            </p>

            <h2>3. Legal bases</h2>
            <p>
              Where data protection laws such as the GDPR apply, we rely on: (a) performance of a contract to provide
              the service you request; (b) our legitimate interests in operating, securing and improving PDF MASTER;
              (c) your consent where we ask for it; and (d) legal obligations where applicable.
            </p>

            <h2>4. Data retention</h2>
            <p>
              Uploaded files and conversion results are temporary. They are automatically deleted within 24 hours of
              upload, and download links stop working after that time. A cleanup job removes expired files and their
              storage records. Conversion history entries (such as the filename, tool, status, sizes and timestamp)
              are kept for as long as your account exists so that your dashboard remains accurate. Account
              information is kept until you ask us to delete your account. Revoked or expired refresh tokens and
              standard server logs are removed on a rolling basis.
            </p>

            <h2>5. Security</h2>
            <p>
              We use HTTPS encryption in transit, hashed passwords, hashed session tokens with rotation, strict file
              validation, rate limiting and isolated temporary storage. Documents are stored under random identifiers
              and are never publicly listed. PDFs you protect with a password are encrypted with AES-256, and we do
              not store the passwords you enter. No method of transmission or storage is completely secure, so we
              cannot guarantee absolute security.
            </p>

            <h2>6. Sharing and third-party service providers</h2>
            <p>
              We share information only with service providers that help us run PDF MASTER, such as hosting
              providers, database and Redis providers, and S3-compatible object storage providers. They process data
              on our instructions and only as needed to provide their services. We may also disclose information if
              required by law, to protect the rights and safety of our users or the public, or as part of a merger,
              acquisition or sale of assets. We never sell your data.
            </p>

            <h2>7. Cookies and local storage</h2>
            <p>
              We do not use advertising or cross-site tracking cookies. We use browser local storage to keep your
              authentication tokens so you stay signed in. You can clear this storage at any time by signing out or
              clearing your browser data.
            </p>

            <h2>8. Your rights and choices</h2>
            <p>
              Depending on where you live, you may have the right to access, correct, export or delete your personal
              information, to object to or restrict certain processing, and to withdraw consent. You can update your
              profile and password in Account Settings. To request account deletion or a copy of your account data,
              contact the site administrator through the contact details provided on the website where you accessed
              PDF MASTER. We will respond within the time required by applicable law. You may also have the right to
              complain to your local data protection authority.
            </p>

            <h2>9. Children</h2>
            <p>
              PDF MASTER is not directed to children under 16, and we do not knowingly collect personal information
              from children. If you believe a child has created an account, please contact us so we can remove it.
            </p>

            <h2>10. International transfers</h2>
            <p>
              Our service providers may process data in countries other than your own. Where required, we rely on
              appropriate safeguards such as standard contractual clauses for those transfers.
            </p>

            <h2>11. Changes to this policy</h2>
            <p>
              We may update this Privacy Policy from time to time. When we make material changes, we will revise the
              “Last updated” date and, where appropriate, notify account holders by email or in the service. Please
              review this page periodically.
            </p>

            <h2>12. Contact</h2>
            <p>
              Questions about this policy or your data? Contact Emmanuel Darko Programs (Emmanet), the operator of
              PDF MASTER, using the contact details published on the website where you accessed the service. Please
              include enough information for us to identify your account and understand your request.
            </p>
          </div>

          <div className="mt-12 flex flex-col items-start justify-between gap-4 rounded-2xl border border-slate-200 bg-slate-50 p-6 sm:flex-row sm:items-center">
            <div>
              <p className="text-sm font-semibold text-slate-900">Read our Terms &amp; Conditions</p>
              <p className="mt-1 text-sm text-slate-600">Understand the rules for using PDF MASTER and your files.</p>
            </div>
            <Link to="/terms" className="btn-secondary shrink-0">View Terms</Link>
          </div>
        </div>
      </section>
    </>
  );
}
