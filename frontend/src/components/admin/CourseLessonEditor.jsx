import { useState } from 'react';

const publicationStatuses = ['draft', 'published', 'archived'];

export default function CourseLessonEditor({ lesson, topics = [], studyMaterials = [], initialOrder = 0, saving = false, onCancel, onSave }) {
  const [title, setTitle] = useState(lesson?.title ?? '');
  const [description, setDescription] = useState(lesson?.description ?? '');
  const [contentText, setContentText] = useState(lesson?.contentText ?? '');
  const [topic, setTopic] = useState(String(lesson?.topic?._id ?? lesson?.topic?.id ?? lesson?.topic ?? ''));
  const [durationMinutes, setDurationMinutes] = useState(lesson?.durationMinutes == null ? '' : String(lesson.durationMinutes));
  const [sortOrder, setSortOrder] = useState(String(lesson?.sortOrder ?? initialOrder));
  const [publicationStatus, setPublicationStatus] = useState(lesson?.publicationStatus ?? (lesson ? 'published' : 'draft'));
  const [isPreview, setIsPreview] = useState(Boolean(lesson?.isPreview));
  const [videoProvider, setVideoProvider] = useState(lesson?.videoProvider ?? 'none');
  const [videoAssetId, setVideoAssetId] = useState(lesson?.videoAssetId ?? '');
  const [selectedMaterials, setSelectedMaterials] = useState((lesson?.studyMaterials ?? []).map((item) => String(item?._id ?? item?.id ?? item)));
  const [localError, setLocalError] = useState('');

  const submit = (event) => {
    event.preventDefault();
    const order = Number(sortOrder);
    const duration = durationMinutes === '' ? null : Number(durationMinutes);
    if (title.trim().length < 2 || title.trim().length > 200) return setLocalError('Lesson title must be 2 to 200 characters.');
    if (description.length > 2000) return setLocalError('Lesson description must be 2,000 characters or fewer.');
    if (contentText.length > 50000) return setLocalError('Lesson text must be 50,000 characters or fewer.');
    if (!Number.isSafeInteger(order) || order < 0 || order > 10000) return setLocalError('Display order must be a whole number from 0 to 10,000.');
    if (duration !== null && (!Number.isSafeInteger(duration) || duration < 0 || duration > 10000)) return setLocalError('Duration must be a whole number from 0 to 10,000 minutes.');
    const normalizedVideoAssetId = videoAssetId.trim();
    if (videoProvider === 'youtube' && !/^[A-Za-z0-9_-]{11}$/u.test(normalizedVideoAssetId)) return setLocalError('Enter an 11-character YouTube video ID, not a URL.');
    if (videoProvider === 'vimeo' && !/^\d{1,20}$/u.test(normalizedVideoAssetId)) return setLocalError('Enter a numeric Vimeo video ID, not a URL.');
    if (videoProvider === 'none' && normalizedVideoAssetId) return setLocalError('Choose a video provider before entering a video ID.');
    if (['youtube', 'vimeo'].includes(videoProvider) && !normalizedVideoAssetId) return setLocalError('Enter the video asset ID for the selected provider.');
    setLocalError('');
    onSave({
      ...(lesson?._id ? { _id: lesson._id } : lesson?.id ? { _id: lesson.id } : {}),
      title: title.trim(), description, contentText, topic: topic || null,
      studyMaterials: selectedMaterials,
      durationMinutes: duration, sortOrder: order, publicationStatus, isPreview,
      videoProvider, videoAssetId: normalizedVideoAssetId,
    });
  };

  return (
    <form className="curriculum-lesson-editor" onSubmit={submit}>
      <div className="curriculum-editor-head"><div><p className="eyebrow">LESSON EDITOR</p><h4>{lesson ? 'Edit lesson' : 'Add lesson'}</h4><p>Plain text is shown safely as text; it is never interpreted as HTML.</p></div><button className="admin-quiet-button" type="button" onClick={onCancel}>Cancel</button></div>
      <div className="curriculum-lesson-editor-grid">
        <label className="admin-field"><span>Lesson title</span><input value={title} onChange={(event) => setTitle(event.target.value)} minLength={2} maxLength={200} required /></label>
        <label className="admin-field"><span>Topic</span><select value={topic} onChange={(event) => setTopic(event.target.value)}><option value="">No topic mapping</option>{topics.map((item) => <option key={String(item._id ?? item.id)} value={String(item._id ?? item.id)}>{item.name} · {item.publicationStatus}</option>)}</select></label>
        <label className="admin-field"><span>Duration (minutes)</span><input type="number" min="0" max="10000" step="1" value={durationMinutes} onChange={(event) => setDurationMinutes(event.target.value)} /></label>
        <label className="admin-field"><span>Display order</span><input type="number" min="0" max="10000" step="1" value={sortOrder} onChange={(event) => setSortOrder(event.target.value)} required /></label>
        <label className="admin-field"><span>Publication status</span><select value={publicationStatus} onChange={(event) => setPublicationStatus(event.target.value)}>{publicationStatuses.map((status) => <option key={status} value={status}>{status}</option>)}</select><small>Backend publication rules validate the course, exam, subject, chapter, and topic hierarchy.</small></label>
        <label className="admin-field"><span>Preview lesson</span><span className="curriculum-checkbox-row"><input type="checkbox" checked={isPreview} onChange={(event) => setIsPreview(event.target.checked)} />Allow configured public video preview</span></label>
        <label className="admin-field"><span>Video provider</span><select value={videoProvider} onChange={(event) => { setVideoProvider(event.target.value); if (event.target.value === 'none') setVideoAssetId(''); }}><option value="none">No video configured</option><option value="youtube">YouTube</option><option value="vimeo">Vimeo</option><option value="private-hosted">Private hosted (metadata only)</option><option value="other">Other (metadata only)</option></select></label>
        <label className="admin-field"><span>Video asset ID</span><input aria-label="Video asset ID" value={videoAssetId} onChange={(event) => setVideoAssetId(event.target.value)} maxLength={300} disabled={videoProvider === 'none'} placeholder={videoProvider === 'youtube' ? '11-character video ID' : videoProvider === 'vimeo' ? 'Numeric video ID' : 'Provider asset identifier'} /><small>Enter an ID, never a URL. Only valid YouTube/Vimeo IDs can power free lessons or explicit previews. Private/signed playback for paid lessons is not configured yet.</small></label>
        <label className="admin-field curriculum-lesson-editor-wide"><span>Description</span><textarea value={description} onChange={(event) => setDescription(event.target.value)} maxLength={2000} rows={3} /></label>
        <label className="admin-field curriculum-lesson-editor-wide"><span>Lesson text</span><textarea value={contentText} onChange={(event) => setContentText(event.target.value)} maxLength={50000} rows={10} /><small>{contentText.length.toLocaleString()} / 50,000 characters. Only authenticated students with valid course access can retrieve this text.</small></label>
        <fieldset className="admin-field curriculum-lesson-editor-wide curriculum-material-picker"><legend>Linked study PDFs</legend>
          {studyMaterials.length ? <div className="curriculum-material-options">{studyMaterials.map((material) => {
            const materialId = String(material._id ?? material.id);
            const checked = selectedMaterials.includes(materialId);
            return <label key={materialId}><input type="checkbox" checked={checked} onChange={(event) => setSelectedMaterials((current) => event.target.checked ? [...new Set([...current, materialId])] : current.filter((id) => id !== materialId))} /><span><strong>{material.title}</strong><small>{material.publicationStatus || 'draft'} · independently access-controlled</small></span></label>;
          })}</div> : <p>No course-linked PDF products are available. Link a notes or practice-paper product to this course in Study Materials first.</p>}
          <small>Students see a download link only when their own free claim or verified purchase grants access to that PDF. Course enrollment alone does not unlock separately sold materials.</small>
        </fieldset>
      </div>
      {localError && <p className="admin-message is-error curriculum-feedback" role="alert">{localError}</p>}
      <div className="curriculum-editor-actions"><button className="admin-quiet-button" type="button" onClick={onCancel}>Cancel</button><button className="admin-primary-button" type="submit" disabled={saving}>{saving ? 'Saving…' : lesson ? 'Save lesson' : publicationStatus === 'published' ? 'Create & publish lesson' : 'Create draft lesson'}</button></div>
    </form>
  );
}
