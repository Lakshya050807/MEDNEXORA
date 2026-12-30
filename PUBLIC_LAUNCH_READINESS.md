# MEDNEXORA Public Launch Readiness

This checklist records owner inputs and release evidence. It is not legal advice. `OWNER_LAUNCH_INPUTS.md` contains prompts and examples, not completed owner answers. Do not infer approvals from this document.

## Current state

About and Contact are public pages. FAQ, Privacy, Terms and Refund remain interim where owner or provider confirmation is outstanding. Review each page against the actual implementation and obtain approval before opening registration or paid purchases. Both remain disabled in Production.

Privacy provider/log retention and account-deletion handling require owner verification. Seller identity must match Razorpay KYC. The Railway private-file volume is reported to have no backup schedule. MongoDB Atlas backup and isolated restore have not been verified. Production deployment and domain status require independent hosting and HTTPS evidence.

## Pages and owner inputs still required

### About Us — `/about`

- [ ] Full legal name of the person or entity operating MEDNEXORA, applicable entity type/registration details if any, and the relationship between that operator and the MEDNEXORA brand.
- [ ] Accurate description of services actually available, intended learners, and geographic availability.
- [ ] Exact wording and evidence for any qualifications, affiliations, content-review process, outcomes, or other claims; otherwise confirm those claims should be omitted.
- [ ] How examination information is sourced and maintained, how corrections are handled, and what limitations or non-affiliation statement is accurate.

### Contact Us — `/contact`

- [ ] A working, monitored customer-support email and/or other contact method; who monitors it and which kinds of enquiries it accepts.
- [ ] Support hours or response expectations only if the owner can confirm and will publish them.
- [ ] Public business/correspondence address and address type, if applicable and approved for display; otherwise confirm that no address will be published.
- [ ] Approved contact route for privacy, account deletion, order, download, and refund requests.

### FAQ — `/faq`

- [ ] Actual registration requirements and the student information collected.
- [ ] Accurate availability, preview, purchase, access duration, download, course, mock-test, and supported-device/browser answers.
- [ ] Correct meanings of pending, failed, paid, refunded, and other order statuses used by the live service.
- [ ] Approved refund/cancellation answers and support contact; these must match the finalized policy pages.
- [ ] Accurate explanation of exam information sources, updates, corrections, and any affiliation or limitations.
- [ ] Common troubleshooting answers that are supported by current product behavior.

### Privacy Policy — `/privacy-policy`

- [ ] Every student/account, learning, practice, progress, order/payment, support, device, cookie, analytics, log, and other data category actually collected; identify required and optional data.
- [ ] The actual purposes for collecting and using each category.
- [ ] Hosting, database, storage, payment, support, analytics, error-monitoring, and other service providers; what each receives and why, plus confirmed hosting region or cross-border handling if stated.
- [ ] Retention rule/period for each relevant category, including backups and transaction records.
- [ ] Accurate process for access, correction, and account/data deletion requests, including identity checks and records retained after a request.
- [ ] Privacy contact, named approver/role, effective date, version/update method, and appropriate review of the final text.

### Terms and Conditions — `/terms-and-conditions`

- [ ] Legal operator identity and accurate account requirements/responsibilities.
- [ ] Products and services sold, when access starts, duration/limits, previews, download/streaming restrictions, technical requirements, and treatment of unavailable content.
- [ ] Approved acceptable-use and service-change rules.
- [ ] Confirmation of ownership or licenses for each offered material; student permissions for personal use, printing, copying, sharing, and redistribution; infringement-reporting contact/process.
- [ ] Correct purchase, payment, failed/pending-order, refund, and access-revocation terms matching the implemented system and approved refund policy.
- [ ] Contact, policy approver, effective date/version, and appropriate review of the final text.

### Refund and Cancellation Policy — `/refund-cancellation-policy`

- [ ] Owner-approved refund eligibility and exclusions, including free resources, digital access/download, partially used resources, bundles, duplicate charges, technical failures, partial refunds, and any other applicable cases.
- [ ] How to request a refund, required order details, submission channel, review/decision process, and notification method.
- [ ] Confirmed review and payment-provider/bank timelines stated separately; do not promise a time that cannot be supported.
- [ ] Cancellation treatment for unpaid, pending, failed, abandoned, and successfully paid orders; any recurring arrangement must be described accurately.
- [ ] Access behavior after full/partial refund or cancellation, consistent with the implemented access rules.
- [ ] Support contact, approving owner/role, effective date/version, and appropriate review of the final text.

## Release approval

Keep registration and paid purchases disabled until the owner approves the public policies and the relevant operational and payment checks are complete. Verify the actual deployed commit, domain and launch status independently before any activation. Review backup and restore evidence for both database records and private files. No hosted settings are changed by this checklist.

No production environment variables were changed for this checklist.
