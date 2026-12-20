PDF MASTER — sample files for manual testing
=============================================

All files in this folder are generated test fixtures (no real or personal data).

| File                    | What it is                                                        | Use it with |
|-------------------------|-------------------------------------------------------------------|-------------|
| sample-report.pdf       | 3 pages: heading, paragraphs, a ruled 3x3 table, an embedded image | PDF to Word / Excel / PowerPoint / Text / Images, Split, Rotate, Protect, Compress |
| two-tables.pdf          | 1 page with two separate ruled tables                             | PDF to Excel (try "All tables on one worksheet" to see Table 1 / Table 2 numbering) |
| appendix.pdf            | 1 page of extra text                                              | Merge PDF (combine with sample-report.pdf) |
| scanned-no-text.pdf     | Image-only page with no text layer (needs OCR)                    | OCR PDF, PDF to Text (OCR mode "auto") — requires Tesseract on the machine |
| compressible.pdf        | 3 pages with large uncompressed images (~209 KB)                  | Compress PDF (try Low / Medium / High and compare the "Space saved" stat) |
| photo.png               | Small PNG image with a solid background                           | Image to PDF (add both images and reorder them) |
| photo.jpg               | Small JPEG image                                                  | Image to PDF |
| protected-secret123.pdf | AES-256 encrypted copy of the sample report, password: secret123  | Protect PDF -> "Unlock PDF" mode (wrong password shows a clear error) |

Quick manual walkthrough
------------------------
1. Open http://localhost:5173 in the browser.
2. Home page: drag sample-report.pdf onto the hero upload box -> it jumps to PDF to Word with the file attached -> Convert -> Download.
3. All Tools page: open each tool, upload the matching file above, run it, download the result.
4. Create a free account (Register), convert a file while signed in, then check Dashboard and History:
   - history search / status filter / tool filter
   - re-download a result from History and from the Dashboard
5. Settings: change your display name, change your password (you stay signed in, other sessions are revoked).
6. Pricing / Privacy / Terms pages, and a bad URL (e.g. /does-not-exist) for the 404 page.
7. Log out, then open /dashboard directly -> you should be redirected to /login and returned after signing in.

Expected OCR behaviour on this machine
--------------------------------------
Tesseract is not installed, so "OCR PDF" shows an "OCR engine unavailable" notice and the convert button is
disabled. Scanned PDFs sent to "PDF to Text" with OCR mode "auto" fail with a clear message. Every other tool
works normally. To enable OCR, install Tesseract and set TESSERACT_CMD in backend/.env (see README.md).
