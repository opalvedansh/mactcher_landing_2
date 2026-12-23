'use client';

// Voice-note player (web version of mymatcher features/chat/VoiceNote.tsx):
// play button, loudness bars that fill as it plays, time and speed.
import { useEffect, useMemo, useRef, useState } from 'react';
import { formatDuration } from '@/lib/matchr/chat/format';
import { Icon } from '../icons';

const BARS = 36;
const RATES = [1, 1.5, 2];
// Starting one note pauses the one before, as on WhatsApp.
let current: HTMLAudioElement | null = null;

/** Evenly resampled loudness bars; a gentle pseudo-random shape when the recorder gave none. */
function barsFor(id: string, waveform?: number[]) {
  if (waveform && waveform.length >= 4) {
    return Array.from({ length: BARS }, (_, i) => Math.max(0.12, Math.min(1, waveform[Math.floor((i / BARS) * waveform.length)] ?? 0)));
  }
  let seed = [...id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
  return Array.from({ length: BARS }, () => {
    seed = (seed * 1103515245 + 12345) >>> 0;
    return 0.2 + (((seed >>> 16) % 1000) / 1000) * 0.7;
  });
}

export function VoiceNote({ id, src, durationMs, waveform }: { id: string; src: string; durationMs?: number; waveform?: number[] }) {
  const audio = useRef<HTMLAudioElement>(null);
  const bars = useMemo(() => barsFor(id, waveform), [id, waveform]);
  const [playing, setPlaying] = useState(false);
  const [loading, setLoading] = useState(false);
  const [pos, setPos] = useState(0);
  const [rate, setRate] = useState(1);
  const [mediaMs, setMediaMs] = useState(0);

  // Recorded webm often reports Infinity, so the stored length wins when the file has none.
  const total = mediaMs || durationMs || 0;
  const progress = total ? Math.min(1, pos / total) : 0;
  const started = playing || pos > 0;

  useEffect(() => () => { if (current === audio.current) current = null; }, []);

  const play = () => {
    const a = audio.current!;
    if (current && current !== a) current.pause();
    current = a;
    a.playbackRate = rate;
    setLoading(a.readyState < 3);
    a.play().catch(() => setLoading(false));
  };

  const seek = (e: React.MouseEvent<HTMLDivElement>) => {
    const a = audio.current!;
    const r = e.currentTarget.getBoundingClientRect();
    const f = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
    if (total) { a.currentTime = (f * total) / 1000; setPos(f * total); }
    if (a.paused) play();
  };

  return (
    <div className="voice">
      <audio
        ref={audio} src={src} preload="metadata"
        onLoadedMetadata={(e) => { const d = e.currentTarget.duration; if (Number.isFinite(d)) setMediaMs(d * 1000); }}
        onTimeUpdate={(e) => setPos(e.currentTarget.currentTime * 1000)}
        onPlaying={() => { setPlaying(true); setLoading(false); }}
        onWaiting={() => setLoading(true)}
        onPause={() => setPlaying(false)}
        onEnded={(e) => { e.currentTarget.currentTime = 0; setPos(0); setPlaying(false); }}
      />
      <button type="button" className="voice__play" onClick={() => (playing ? audio.current!.pause() : play())} aria-label={playing ? 'Pause voice message' : 'Play voice message'}>
        {loading ? <span className="voice__spin" /> : <Icon name={playing ? 'pause' : 'play'} size={18} width={3} filled />}
      </button>
      <div className="voice__body">
        <div className="voice__wave" onClick={seek} role="slider" aria-label="Voice message position" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)} tabIndex={-1}>
          {bars.map((h, i) => <span key={i} className={i / BARS < progress ? 'on' : undefined} style={{ height: `${4 + h * 20}px` }} />)}
        </div>
        <div className="voice__meta">
          <span>{formatDuration(started ? pos : total)}</span>
          {started && (
            <button type="button" className="voice__rate" aria-label="Playback speed" onClick={() => {
              const next = RATES[(RATES.indexOf(rate) + 1) % RATES.length];
              setRate(next);
              audio.current!.playbackRate = next;
            }}>{rate}×</button>
          )}
        </div>
      </div>
    </div>
  );
}
