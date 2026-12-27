# Purchase policy and legacy review

New orders store a server-generated version 1 purchase policy. It binds the
ordered roots and entitlement IDs to resource types, exam and subject mappings,
bundle composition and the published subject-bank evidence for a Complete Combo.
Checkout and entitlement grants verify the policy against the current catalogue.
Only a directly composed, uniquely designated published Complete Combo may
include mock-test access. Existing bundles without a designation are standard.

Legacy orders without a valid policy do not automatically receive new mock-test
grants. Non-mock resources can still reconcile. Existing access records are not
rewritten or revoked by this change. Mock-test access now requires an active
purchase linked to a verified paid order with a valid policy or an explicitly
approved legacy review. Consequently, existing mock access without that evidence
may be unavailable until reviewed.

An administrator may review a paid Razorpay order using
`POST /api/admin/orders/:orderId/approve-combo-review` with an authenticated admin
session and the allowed origin. First independently verify the original order,
payment and historical catalogue composition against retained evidence. The
recorded entitlement IDs must exactly match the currently valid single Complete
Combo. If historical evidence is missing or conflicts, leave the order for the
business owner to resolve. Do not infer eligibility from the title or from a
stored list of entitlement IDs alone.

The request must include `confirmHistoricalComposition: true`, a `reason` of
20–1000 characters, and an `evidenceReference` of 8–500 characters identifying
the retained evidence. Use an internal reference without secrets or personal data.
The server records the reviewer, time, reason, evidence reference, decision and verified policy separately from the original
order snapshot, then uses the normal grant path. An identical repeat by the same
administrator returns the existing approval. Conflicting reviews are rejected.
Retain the review record for audit. Existing refund handling
continues to govern revocation. If a catalogue change prevents a reliable match,
escalate for manual investigation rather than modifying historical orders.
