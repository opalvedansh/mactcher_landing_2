'use client';

// New post (mymatcher app/create-post.tsx): one photo, cropped to 1:1, 4:5 or
// 16:9, with an optional caption.
import { useEffect, useState } from 'react';
import { Icon } from '@/components/portal/icons';
import { useRouter } from 'next/navigation';
import { createPost, uploadImage } from '@/lib/matchr/api';
import { cropToAspect, IMAGE_ACCEPT, pickFile } from '@/lib/matchr/image';
import { showAlert } from '@/components/portal/dialogs';
import { Spinner, errorText } from '@/components/portal/ui';

const ASPECTS = [
  { label: '1:1', ratio: 1 },
  { label: '4:5', ratio: 4 / 5 },
  { label: '16:9', ratio: 16 / 9 },
];
const MAX_CAPTION = 500;

export default function CreatePostPage() {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  // 4:5 first, as in the app.
  const [aspect, setAspect] = useState(1);
  const [preview, setPreview] = useState<string | null>(null);
  const [caption, setCaption] = useState('');
  const [posting, setPosting] = useState(false);

  // Re-crop whenever the photo or the aspect changes.
  useEffect(() => {
    if (!file) return;
    let url: string | null = null;
    cropToAspect(file, ASPECTS[aspect].ratio)
      .then((u) => { url = u; setPreview(u); })
      .catch(() => showAlert('Could not read that image', 'Try a JPG or PNG.'));
    return () => { if (url) URL.revokeObjectURL(url); };
  }, [file, aspect]);

  const pick = async (capture?: 'environment') => {
    const f = await pickFile(IMAGE_ACCEPT, capture);
    if (f) setFile(f);
  };

  const share = async () => {
    if (!preview || posting) return;
    setPosting(true);
    try {
      const blob = await fetch(preview).then((r) => r.blob());
      const url = await uploadImage(blob);
      await createPost(url, caption.trim() || undefined);
      router.push('/app/home');
    } catch (err) {
      showAlert('Post not shared', errorText(err));
      setPosting(false);
    }
  };

  const ratio = String(ASPECTS[aspect].ratio);
  const canPost = !!preview && !posting;
  // Laid out as the app's New post screen (mymatcher app/create-post.tsx).
  return (
    <div className="page page--create">
      <div className="create-head">
        <button className="create-head__back" onClick={() => router.back()} aria-label="Back"><Icon name="back" size={22} /></button>
        <h1>New post</h1>
        <button className="create-head__share" disabled={!canPost} onClick={share}>
          {posting ? <><Spinner small /> Posting</> : 'Share'}
        </button>
      </div>
      <div className="create">
        <div className="create__aspects" role="group" aria-label="Crop">
          {ASPECTS.map((a, i) => (
            <button key={a.label} className="create__aspect" aria-pressed={aspect === i} onClick={() => setAspect(i)}>{a.label}</button>
          ))}
        </div>
        {preview ? (
          <div className="create__preview" style={{ aspectRatio: ratio }}>
            <img src={preview} alt="Preview" />
            <button className="create__clear" onClick={() => { setFile(null); setPreview(null); }} aria-label="Remove photo"><Icon name="close" size={18} width={2.4} /></button>
            <button className="create__replace" onClick={() => pick()}>Replace photo</button>
          </div>
        ) : (
          // The whole area picks a photo; the two buttons are there for keyboards and the camera.
          <div className="create__picker" style={{ aspectRatio: ratio }} onClick={() => pick()}>
            <span className="create__ring"><Icon name="image" size={28} width={1.8} /></span>
            <b>Add a photo</b>
            <span className="create__picker-sub">Tap anywhere to choose from your library</span>
            <span className="create__picker-btns">
              <button className="create__btn create__btn--primary" onClick={(e) => { e.stopPropagation(); pick(); }}><Icon name="image" size={16} /> Gallery</button>
              <button className="create__btn" onClick={(e) => { e.stopPropagation(); pick('environment'); }}><Icon name="camera" size={16} /> Camera</button>
            </span>
          </div>
        )}
        <label className="create__caption">
          <span>Caption</span>
          <textarea placeholder="Say what this is, and who it was for." maxLength={MAX_CAPTION} value={caption} onChange={(e) => setCaption(e.target.value)} />
          <span className="create__count">{caption.length}/{MAX_CAPTION}</span>
        </label>
        <p className="create__info"><Icon name="info" size={15} /> Your post appears in the feed and on your profile.</p>
      </div>
    </div>
  );
}
