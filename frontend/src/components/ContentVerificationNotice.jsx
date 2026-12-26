function displayDate(value) {
  if (!value) return 'Not recorded';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Not recorded' : date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

export default function ContentVerificationNotice({ material, compact = false }) {
  const verified = material?.contentVerificationStatus === 'verified' && Boolean(material?.contentVerifiedAt);
  if (compact) {
    return <span className={`content-verification-badge${verified ? ' is-verified' : ' is-unverified'}`}>
      {verified ? 'VERIFIED BY MEDNEXORA' : 'UNVERIFIED MATERIAL'}
    </span>;
  }

  return (
    <aside className={`content-verification-notice${verified ? ' is-verified' : ' is-unverified'}`} role="note" aria-label={verified ? 'Content review status' : 'Unverified academic material notice'}>
      <strong>{verified ? 'VERIFIED BY MEDNEXORA' : 'UNVERIFIED MATERIAL'}</strong>
      <p>{verified
        ? 'A MEDNEXORA administrator recorded a content review. This does not mean the material is issued or endorsed by an educational institution.'
        : 'This material has not been independently checked for accuracy or completeness. Compare important information with your official programme or institution sources before relying on it.'}</p>
      <dl>
        <div><dt>Source supplied by uploader</dt><dd>{material?.contentSource?.trim() || 'Not supplied'}</dd></div>
        <div><dt>Uploaded</dt><dd>{displayDate(material?.contentUploadedAt)}</dd></div>
        <div><dt>Last updated</dt><dd>{displayDate(material?.updatedAt)}</dd></div>
        {verified && <div><dt>Review date</dt><dd>{displayDate(material?.contentVerifiedAt)}</dd></div>}
      </dl>
    </aside>
  );
}
