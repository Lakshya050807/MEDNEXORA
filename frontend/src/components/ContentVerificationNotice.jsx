function displayDate(value) {
  if (!value) return 'Not recorded';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Not recorded' : date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

export default function ContentVerificationNotice({ material, compact = false }) {
  const verified = material?.contentVerificationStatus === 'verified' && Boolean(material?.contentVerifiedAt);
  if (!verified) return null;
  if (compact) {
    return <span className="content-verification-badge is-verified">
      VERIFIED BY MEDNEXORA
    </span>;
  }

  return (
    <aside className="content-verification-notice is-verified" role="note" aria-label="Content review status">
      <strong>VERIFIED BY MEDNEXORA</strong>
      <p>A MEDNEXORA administrator recorded a content review. This does not mean the material is issued or endorsed by an educational institution.</p>
      <dl>
        <div><dt>Source supplied by uploader</dt><dd>{material?.contentSource?.trim() || 'Not supplied'}</dd></div>
        <div><dt>Uploaded</dt><dd>{displayDate(material?.contentUploadedAt)}</dd></div>
        <div><dt>Last updated</dt><dd>{displayDate(material?.updatedAt)}</dd></div>
        <div><dt>Review date</dt><dd>{displayDate(material?.contentVerifiedAt)}</dd></div>
      </dl>
    </aside>
  );
}
