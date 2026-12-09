'use client';

// Web version of mymatcher src/components/MatchBoomModal.tsx: a full-screen
// orange celebration with concentric rings, the two faces, and two actions.
import { useEffect } from 'react';

const RINGS = [0, 1, 2, 3, 4, 5];

function Face({ src, name }: { src: string | null; name?: string | null }) {
  // A missing photo shows an initial, never a stranger's face.
  return src ? <img src={src} alt="" /> : <span className="boom__initial">{(name?.trim().charAt(0) || '?').toUpperCase()}</span>;
}

export function MatchModal({ meAvatar, meName, themAvatar, themName, onClose, onIntroduce }: {
  meAvatar: string | null; meName?: string | null; themAvatar: string | null; themName: string;
  onClose: () => void; onIntroduce: () => void;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="overlay boom" role="dialog" aria-modal="true" aria-label={`It's a match with ${themName}`}>
      {RINGS.map((i) => <span key={i} className="boom__ring" style={{ '--i': i } as React.CSSProperties} aria-hidden="true" />)}
      <div className="boom__content">
        <p className="boom__sub">It&apos;s a</p>
        <h2 className="boom__title">BOOM!</h2>
        <div className="boom__faces">
          <span className="boom__face"><Face src={meAvatar} name={meName} /></span>
          <span className="boom__face"><Face src={themAvatar} name={themName} /></span>
        </div>
      </div>
      <div className="boom__actions">
        <button className="boom__intro" onClick={onIntroduce} autoFocus>Introduce yourself...</button>
        <button className="boom__keep" onClick={onClose}>Keep Swiping</button>
      </div>
    </div>
  );
}
