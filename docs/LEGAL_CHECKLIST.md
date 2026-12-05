# Legal Checklist (India)

This is an engineering checklist, not legal advice. Obtain counsel before launch.

## DPDP Act 2023 / DPDP Rules 2025

- [ ] Publish a clear privacy notice: purpose, lawful basis, retention, grievance officer.
- [ ] Collect only required customer/owner data; do not expose guest phone/email publicly.
- [ ] Record consent for marketing/review messages where required; honour opt-out.
- [ ] Provide access/correction/erasure request workflow and a response owner.
- [ ] Maintain a processor/vendor register (Supabase, Vercel, email/SMS/payment, maps).
- [ ] Define breach response and notifications.
- [ ] Minimise logs; never log OTPs, tokens, credentials or payment secrets.

## Consumer Protection (E-Commerce) Rules 2020

- [ ] Display merchant/venue identity, contact and grievance officer.
- [ ] Show price, fees, taxes, cancellation/refund and payment terms before booking.
- [ ] Send a confirmation with reference and terms.
- [ ] Do not use misleading urgency, fake reviews or fabricated social proof.

## Payments

- [ ] Use an authorised provider arrangement for venue-owned merchant accounts.
- [ ] Do not act as an unauthorised payment aggregator.
- [ ] Do not store card/UPI credentials; store provider references and state only.
- [ ] Complete KYC, settlement and refund responsibility review.

## Reviews and messaging

- [ ] Follow Google review policies: no gating, no incentives, neutral eligibility.
- [ ] WhatsApp/SMS/email messaging respects consent, templates and opt-out.
- [ ] Minors: define guardian contact and data handling.
- [ ] Do not scrape or reinterpret Google reviews as Turfly reviews.

## Records

- [ ] GST/invoice treatment configured with an accountant; do not invent tax rates.
- [ ] Retention schedule for bookings, payment records, support and audit logs.
- [ ] Backup/PITR and restore drill documented.
