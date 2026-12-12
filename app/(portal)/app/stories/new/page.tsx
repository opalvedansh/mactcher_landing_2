'use client';

// New story on the web (mymatcher story-camera.tsx + StoryEditor.tsx): a photo,
// video or text-only story with text, stickers, @mentions, drawing, a filter
// and a song, shared with everyone or Close Friends. Saves the same layout JSON
// the apps read.
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react';
import { useRouter } from 'next/navigation';
import {
  getStoryAudience, searchStoryMusic, setCloseFriends, uploadImage, uploadStory, uploadStoryVideo, type StoryAudienceMember,
} from '@/lib/matchr/api';
import {
  BRUSHES, BRUSH_ORDER, CANVAS_H, CANVAS_W, EMOJI, FILTERS, FILTER_ORDER, FONTS, FONT_ORDER, GRADIENTS, MAX_CLIP_START, MUSIC_CLIP_SECONDS, PALETTE,
  arrowHead, clockNow, dateNow, fitPhoto, keepInClip, newId, pathFromPoints, strokeHit, strokeWidthFor,
  type BrushId, type FilterId, type Layer, type Placement, type Point, type StickerLayer, type StoryLayout, type Stroke, type TextBg, type TextLayer, type Track,
} from '@/lib/matchr/story';
import { LayerContent, StoryCanvas, TEXT_WRAP, placed, textLayerStyle, useCanvasScale } from '@/components/portal/story/StoryCanvas';
import { StoryIcon, type StoryIconName } from '@/components/portal/story/storyIcons';
import { CameraModal } from '@/components/portal/story/CameraModal';
import { saveStory } from '@/components/portal/story/renderStory';
import { showAlert } from '@/components/portal/dialogs';
import { Avatar, Modal, Spinner } from '@/components/portal/ui';
import { Icon } from '@/components/portal/icons';

const VIDEO_BG: [string, string] = ['#232526', '#0F0F0F'];
const MAX_VIDEO_MS = 60_000;
const MAX_VIDEO_BYTES = 50 * 1024 * 1024; // the app's cap; the server doesn't check story video size
const ACCEPT = 'image/jpeg,image/png,image/webp,video/mp4,video/quicktime';
const DEFAULT_TEXT: Omit<TextLayer, 'id' | 'text'> = {
  type: 'text', font: 'classic', color: '#FFFFFF', bg: 'none', align: 'center', size: 76,
  x: CANVAS_W / 2, y: CANVAS_H / 2, scale: 1, rotation: 0,
};
const CENTRE = { x: CANVAS_W / 2, y: CANVAS_H / 2, scale: 1, rotation: 0 };

type Draft = { file: File; uri: string; video: boolean; width: number; height: number; durationMs: number | null };
type Panel = null | 'music' | 'friends' | 'friendsShare' | 'stickers' | 'mention' | 'camera';

/** Rounds positions so the saved JSON stays small, like the app's compact(). */
function compact(l: StoryLayout): StoryLayout {
  const r = (n: number) => Math.round(n * 100) / 100;
  const place = <T extends Placement>(p: T): T => ({ ...p, x: r(p.x), y: r(p.y), scale: r(p.scale), rotation: r(p.rotation) });
  return { ...l, photo: l.photo ? { ...place(l.photo), w: r(l.photo.w), h: r(l.photo.h) } : null, layers: l.layers.map(place) };
}

async function readDraft(file: File): Promise<Draft> {
  const uri = URL.createObjectURL(file);
  if (file.type.startsWith('video/')) {
    const v = document.createElement('video');
    v.preload = 'metadata';
    v.src = uri;
    await new Promise((ok, fail) => { v.onloadedmetadata = ok; v.onerror = fail; });
    const durationMs = Number.isFinite(v.duration) ? Math.round(v.duration * 1000) : null;
    return { file, uri, video: true, width: v.videoWidth || 720, height: v.videoHeight || 1280, durationMs };
  }
  const bmp = await createImageBitmap(file);
  const d = { file, uri, video: false, width: bmp.width, height: bmp.height, durationMs: null };
  bmp.close();
  return d;
}

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

function MusicPicker({ onPick, onClose }: { onPick: (t: Track) => void; onClose: () => void }) {
  const [q, setQ] = useState('');
  const [tracks, setTracks] = useState<Track[] | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  useEffect(() => {
    const t = setTimeout(() => searchStoryMusic(q.trim()).then(setTracks).catch(() => setTracks([])), 300);
    return () => clearTimeout(t);
  }, [q]);
  useEffect(() => () => audio.current?.pause(), []);
  const preview = (url: string) => {
    audio.current?.pause();
    audio.current = new Audio(url);
    audio.current.play().catch(() => {});
  };
  return (
    <Modal title="Add music" onClose={onClose}>
      <div className="stack">
        <input className="input" type="search" placeholder="Search songs" value={q} onChange={(e) => setQ(e.target.value)} autoFocus />
        {!tracks ? <Spinner /> : tracks.length === 0 ? <p className="muted">No songs found.</p> : (
          <div className="list">
            {tracks.map((t) => (
              <div key={t.id} className="list-item">
                {t.artwork ? <img src={t.artwork} alt="" width={44} height={44} style={{ borderRadius: 6 }} /> : <Icon name="music" />}
                <div className="grow"><b className="ellipsis" style={{ display: 'block' }}>{t.title}</b><span className="small muted">{t.artist}</span></div>
                <button className="icon-btn" aria-label={`Preview ${t.title}`} onClick={() => preview(t.preview)}><Icon name="play" size={14} filled /></button>
                <button className="btn btn--primary btn--sm" onClick={() => onPick(t)}>Use</button>
              </div>
            ))}
          </div>
        )}
        <p className="small muted">Song previews from Apple Music</p>
      </div>
    </Modal>
  );
}

/** Your matches, filtered by name (Close Friends and @mentions pick from them). */
function useAudience() {
  const [people, setPeople] = useState<StoryAudienceMember[] | null>(null);
  const [q, setQ] = useState('');
  useEffect(() => { getStoryAudience().then(setPeople).catch(() => setPeople([])); }, []);
  const shown = people?.filter((p) => p.name.toLowerCase().includes(q.trim().toLowerCase())) ?? null;
  const search = <input className="input" type="search" placeholder="Search" aria-label="Search your matches" value={q} onChange={(e) => setQ(e.target.value)} />;
  return { people, shown, search };
}

function MentionModal({ onPick, onClose }: { onPick: (p: StoryAudienceMember) => void; onClose: () => void }) {
  const { people, shown, search } = useAudience();
  return (
    <Modal title="Mention" onClose={onClose}>
      {!people || !shown ? <Spinner /> : people.length === 0 ? <p className="muted">You can mention people you've matched with.</p> : (
        <div className="stack">
          {search}
          <div className="list">
            {shown.map((p) => (
              <button key={p.id} className="list-item" onClick={() => onPick(p)}
                style={{ width: '100%', background: 'none', border: 0, color: 'inherit', cursor: 'pointer', textAlign: 'left', font: 'inherit' }}>
                <Avatar src={p.avatar} name={p.name} size={36} />
                <span className="grow">{p.name}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </Modal>
  );
}

function CloseFriendsModal({ onSaved, onClose }: { onSaved: (ids: string[]) => void; onClose: () => void }) {
  const { people, shown, search } = useAudience();
  const [ids, setIds] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  useEffect(() => { if (people) setIds(people.filter((x) => x.close_friend).map((x) => x.id)); }, [people]);
  const save = async () => {
    setSaving(true);
    try {
      await setCloseFriends(ids);
      onClose();
      onSaved(ids);
    } catch {
      showAlert('Could not save your list', 'Please try again.');
      setSaving(false);
    }
  };
  return (
    <Modal title="Close Friends" onClose={onClose}>
      {!people || !shown ? <Spinner /> : people.length === 0 ? <p className="muted">Your matches show up here.</p> : (
        <div className="stack">
          {search}
          <div className="list">
            {shown.map((p) => {
              const on = ids.includes(p.id);
              return (
                <label key={p.id} className="list-item" style={{ cursor: 'pointer' }}>
                  <Avatar src={p.avatar} name={p.name} size={36} />
                  <span className="grow">{p.name}</span>
                  <input type="checkbox" checked={on} onChange={() => setIds(on ? ids.filter((x) => x !== p.id) : [...ids, p.id])} />
                </label>
              );
            })}
          </div>
          <button className="btn btn--primary" disabled={saving} onClick={save}>{saving ? <Spinner small /> : 'Save'}</button>
        </div>
      )}
    </Modal>
  );
}

/** The sticker tray (the app's StickerSheet): music, mention, time, date, hashtag and location, then emoji. */
function StickerModal({ onSticker, onText, onMention, onMusic, onClose }: {
  onSticker: (kind: StickerLayer['kind'], text: string) => void;
  onText: (prefix: string) => void;
  onMention: () => void;
  onMusic: () => void;
  onClose: () => void;
}) {
  const specials: [string, () => void][] = [
    ['♪ MUSIC', onMusic],
    ['@MENTION', onMention],
    [clockNow(), () => onSticker('time', clockNow())],
    [dateNow(), () => onSticker('date', dateNow())],
    ['#HASHTAG', () => onText('#')],
    ['📍 LOCATION', () => onText('📍 ')],
  ];
  return (
    <Modal title="Stickers" onClose={onClose}>
      <div className="stack">
        <div className="row wrap">
          {specials.map(([label, onClick]) => <button key={label} className="chip" style={{ fontWeight: 800 }} onClick={onClick}>{label}</button>)}
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(44px, 1fr))' }}>
          {EMOJI.map((e, i) => (
            <button key={`${e}${i}`} className="icon-btn" aria-label={e} style={{ fontSize: 28, width: 44, height: 44 }} onClick={() => onSticker('emoji', e)}>{e}</button>
          ))}
        </div>
      </div>
    </Modal>
  );
}

const NEXT_ALIGN = { center: 'left', left: 'right', right: 'center' } as const;
const NEXT_BG: Record<TextBg, TextBg> = { none: 'solid', solid: 'soft', soft: 'none' };
const MIN_TEXT = 36;
const MAX_TEXT = 200;
const CLOSE_FRIENDS_GREEN = '#1DB954';
const ALIGN_ICON = { left: 'alignLeft', center: 'alignCenter', right: 'alignRight' } as const;

type Mode = 'idle' | 'draw' | 'filters' | 'music';

/** A frosted round button, the app's ToolButton. */
function Tool({ icon, label, onClick, disabled, busy }: { icon: StoryIconName; label: string; onClick: () => void; disabled?: boolean; busy?: boolean }) {
  return (
    <button className="se-tool" aria-label={label} title={label} onClick={onClick} disabled={disabled}>
      {busy ? <Spinner small /> : <StoryIcon name={icon} size={22} />}
    </button>
  );
}

function PaletteRow({ value, onPick }: { value: string; onPick: (c: string) => void }) {
  return (
    <div className="se-palette">
      {PALETTE.map((c) => (
        <button key={c} aria-label={`Colour ${c}`} aria-pressed={value === c} onClick={() => onPick(c)} style={{ background: c }} />
      ))}
    </div>
  );
}

/** The app's VerticalSlider: 0 at the bottom, 1 at the top. */
function VSlider({ value, onChange, label }: { value: number; onChange: (v: number) => void; label: string }) {
  return <input className="se-vslider" type="range" aria-label={label} min={0} max={1} step={0.01} value={value} onChange={(e) => onChange(Number(e.target.value))} />;
}

export default function NewStoryPage() {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [layout, setLayout] = useState<StoryLayout>({ v: 1, bg: { kind: 'gradient', colors: GRADIENTS[0] }, photo: null, strokes: [], layers: [], music: null, videoMuted: false });
  const [selected, setSelected] = useState<string | null>(null);
  const [panel, setPanel] = useState<Panel>(null);
  const [mode, setMode] = useState<Mode>('idle');
  const [posting, setPosting] = useState<false | 'all' | 'close_friends'>(false);
  const [saving, setSaving] = useState(false);
  const [closeFriends, setCloseFriendsCount] = useState<number | null>(null);
  const { ref: stageRef, k } = useCanvasScale();
  const drag = useRef<{ id: string; x: number; y: number; px: number; py: number; moved: boolean } | null>(null);
  const [dragging, setDragging] = useState(false);
  const [overTrash, setOverTrash] = useState(false);
  const trashRef = useRef<HTMLDivElement>(null);

  // Text being typed (the app's TextComposer); the layer itself hides while it is open.
  const [editing, setEditing] = useState<TextLayer | null>(null);
  const [showColors, setShowColors] = useState(false);
  const lastText = useRef<Omit<TextLayer, 'id' | 'text'>>(DEFAULT_TEXT);

  // Drawing
  const [brush, setBrush] = useState<BrushId | 'eraser'>('pen');
  const [drawColor, setDrawColor] = useState('#FFFFFF');
  const [drawSize, setDrawSize] = useState(0.2);
  const [history, setHistory] = useState<Stroke[][]>([]);
  const [live, setLive] = useState<Stroke | null>(null);
  const points = useRef<Point[]>([]);
  const eraseStart = useRef<Stroke[] | null>(null);

  // The song's clip, played in the editor while you pick it.
  const clipAudio = useRef<HTMLAudioElement>(null);
  const [clipPlaying, setClipPlaying] = useState(false);

  useEffect(() => () => { if (draft) URL.revokeObjectURL(draft.uri); }, [draft]);
  useEffect(() => {
    getStoryAudience().then((p) => setCloseFriendsCount(p.filter((x) => x.close_friend).length)).catch(() => {});
  }, []);

  const pick = async (file: File | undefined, knownMs?: number) => {
    if (!file) return;
    try {
      const d = await readDraft(file);
      if (d.video) d.durationMs ??= knownMs ?? null;
      if (d.video && !d.durationMs) throw new Error('Video length unknown');
      if (d.video && d.durationMs! > MAX_VIDEO_MS) {
        showAlert('Video too long', 'Stories can be up to 60 seconds. Trim it and try again.');
        return;
      }
      if (d.video && file.size > MAX_VIDEO_BYTES) {
        showAlert('Video too large', 'Story videos can be up to 50 MB.');
        return;
      }
      setDraft(d);
      setLayout((l) => ({
        ...l,
        bg: d.video ? { kind: 'gradient', colors: VIDEO_BG } : { kind: 'blur' },
        photo: fitPhoto(d.width, d.height, d.video ? 'contain' : 'cover'),
      }));
    } catch {
      showAlert('Could not open that file', 'Try a JPG, PNG, MP4 or MOV.');
    }
  };

  const updateLayer = (id: string, change: Partial<Layer>) =>
    setLayout((l) => ({ ...l, layers: l.layers.map((x) => (x.id === id ? ({ ...x, ...change } as Layer) : x)) }));
  const removeLayer = (id: string) => {
    setLayout((l) => ({ ...l, layers: l.layers.filter((x) => x.id !== id), music: l.layers.find((x) => x.id === id)?.type === 'music' ? null : l.music }));
    setSelected(null);
  };

  const addLayer = (layer: Layer) => {
    setLayout((l) => ({ ...l, layers: [...l.layers, layer] }));
    setSelected(layer.id);
    setPanel(null);
  };
  // A sticker's #hashtag and location are text in the app's bold boxed style.
  const startText = (prefix = '', sticker = false) => {
    const base = sticker ? { ...DEFAULT_TEXT, font: 'strong' as const, bg: 'solid' as const, color: '#FFFFFF' } : lastText.current;
    setPanel(null);
    setSelected(null);
    setShowColors(false);
    setEditing({ ...base, x: CANVAS_W / 2, y: CANVAS_H / 2, scale: 1, rotation: 0, id: newId(), text: prefix });
  };
  const finishText = () => {
    if (!editing) return;
    const { id, text: _t, x: _x, y: _y, scale: _s, rotation: _r, ...style } = editing;
    void _t; void _x; void _y; void _s; void _r;
    lastText.current = { ...DEFAULT_TEXT, ...style };
    setLayout((l) => {
      const others = l.layers.filter((x) => x.id !== id);
      if (!editing.text.trim()) return { ...l, layers: others };
      return l.layers.some((x) => x.id === id)
        ? { ...l, layers: l.layers.map((x) => (x.id === id ? editing : x)) }
        : { ...l, layers: [...l.layers, editing] };
    });
    setEditing(null);
  };
  const addSticker = (kind: StickerLayer['kind'], text: string) =>
    addLayer({ ...CENTRE, id: newId(), type: 'sticker', kind, text, size: kind === 'emoji' ? 180 : 84 });
  const addMention = (p: StoryAudienceMember) =>
    addLayer({ ...CENTRE, id: newId(), type: 'mention', userId: p.id, text: `@${p.name}`, size: 72 });

  const pickSong = (t: Track) => {
    const { duration_ms: _d, ...song } = t;
    void _d;
    setLayout((l) => ({
      ...l,
      music: { ...song, start: 0 },
      layers: [...l.layers.filter((x) => x.type !== 'music'),
        { id: newId(), type: 'music', text: '', style: 'card', size: 64, x: CANVAS_W / 2, y: CANVAS_H * 0.72, scale: 1, rotation: 0 }],
    }));
    setClipPlaying(false);
    setPanel(null);
    setMode('music');
  };
  const removeSong = () => {
    clipAudio.current?.pause();
    setClipPlaying(false);
    setLayout((l) => ({ ...l, music: null, layers: l.layers.filter((x) => x.type !== 'music') }));
    setMode('idle');
  };
  const setClipStart = (start: number) => {
    setLayout((l) => (l.music ? { ...l, music: { ...l.music, start } } : l));
    if (clipAudio.current) clipAudio.current.currentTime = start;
  };
  const toggleClip = () => {
    const a = clipAudio.current;
    if (!a) return;
    if (clipPlaying) a.pause();
    else { keepInClip(a, layout.music?.start ?? 0); a.play().catch(() => {}); }
    setClipPlaying(!clipPlaying);
  };

  // The app's cycleBackground: blur (photos only), then the gradients.
  const cycleBackground = () => setLayout((l) => {
    const options = [
      ...(l.photo && !draft?.video ? [{ kind: 'blur' as const }] : []),
      ...[...(draft?.video ? [VIDEO_BG] : []), ...GRADIENTS].map((colors) => ({ kind: 'gradient' as const, colors })),
    ];
    const i = options.findIndex((o) => o.kind === l.bg.kind && (o.kind === 'blur' || (l.bg.kind === 'gradient' && o.colors[0] === l.bg.colors[0])));
    return { ...l, bg: options[(i + 1) % options.length] };
  });

  // ─── Moving layers: drag to move, drop on the bin to delete, tap text to edit ───

  const overBin = (e: ReactPointerEvent) => {
    const r = trashRef.current?.getBoundingClientRect();
    return !!r && Math.hypot(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2)) < 44;
  };
  const onPointerDown = (e: ReactPointerEvent, l: Layer) => {
    e.stopPropagation();
    setSelected(l.id);
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    drag.current = { id: l.id, x: l.x, y: l.y, px: e.clientX, py: e.clientY, moved: false };
  };
  const onPointerMove = (e: ReactPointerEvent) => {
    const d = drag.current;
    if (!d || !k) return;
    if (!d.moved && Math.hypot(e.clientX - d.px, e.clientY - d.py) < 5) return;
    if (!d.moved) { d.moved = true; setDragging(true); }
    setOverTrash(overBin(e));
    updateLayer(d.id, {
      x: Math.min(CANVAS_W, Math.max(0, d.x + (e.clientX - d.px) / k)),
      y: Math.min(CANVAS_H, Math.max(0, d.y + (e.clientY - d.py) / k)),
    });
  };
  const onPointerUp = (e: ReactPointerEvent) => {
    const d = drag.current;
    drag.current = null;
    setDragging(false);
    setOverTrash(false);
    if (!d) return;
    if (d.moved) { if (overBin(e)) removeLayer(d.id); return; }
    const l = layout.layers.find((x) => x.id === d.id);
    if (l?.type === 'text') { setSelected(null); setShowColors(false); setEditing(l); }
    // Tapping the music sticker switches its look, as on Instagram.
    if (l?.type === 'music') updateLayer(l.id, { style: l.style === 'card' ? 'mini' : 'card' });
  };

  // ─── Drawing (the app's drawGesture) ───────────────────────────

  const toCanvas = (e: ReactPointerEvent): Point => {
    const r = stageRef.current!.getBoundingClientRect();
    return { x: (e.clientX - r.left) / k, y: (e.clientY - r.top) / k };
  };
  const strokeFrom = (pts: Point[]): Stroke => {
    const b = brush === 'eraser' ? 'pen' : brush;
    const width = strokeWidthFor(b, drawSize);
    return { brush: b, color: drawColor, width, d: pathFromPoints(pts) + (b === 'arrow' && pts.length > 2 ? arrowHead(pts, width) : '') };
  };
  const eraseAt = (p: Point) => setLayout((l) => {
    const kept = l.strokes.filter((s) => !strokeHit(s, p, strokeWidthFor('eraser', drawSize) / 2));
    return kept.length === l.strokes.length ? l : { ...l, strokes: kept };
  });
  const drawDown = (e: ReactPointerEvent) => {
    if (!k) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const p = toCanvas(e);
    points.current = [p];
    if (brush === 'eraser') { eraseStart.current = layout.strokes; eraseAt(p); } else setLive(strokeFrom([p]));
  };
  const drawMove = (e: ReactPointerEvent) => {
    const last = points.current[points.current.length - 1];
    if (!last) return;
    const p = toCanvas(e);
    if (Math.hypot(p.x - last.x, p.y - last.y) < 4) return;
    points.current.push(p);
    if (brush === 'eraser') eraseAt(p); else setLive(strokeFrom(points.current));
  };
  const drawUp = () => {
    if (!points.current.length) return;
    if (brush === 'eraser') {
      const before = eraseStart.current;
      if (before && before !== layout.strokes) setHistory((h) => [...h, before]);
      eraseStart.current = null;
    } else {
      const stroke = strokeFrom(points.current);
      setHistory((h) => [...h, layout.strokes]);
      setLayout((l) => ({ ...l, strokes: [...l.strokes, stroke] }));
    }
    points.current = [];
    setLive(null);
  };
  const undoDraw = () => {
    const prev = history[history.length - 1];
    if (!prev) return;
    setHistory((h) => h.slice(0, -1));
    setLayout((l) => ({ ...l, strokes: prev }));
  };

  // ─── Share, save, close ────────────────────────────────────────

  const sel = layout.layers.find((l) => l.id === selected) ?? null;
  const isEmpty = !draft && !layout.strokes.length && !layout.layers.some((l) => l.type !== 'text' || l.text.trim());

  const post = async (audience: 'all' | 'close_friends') => {
    if (posting || isEmpty) return;
    setPosting(audience);
    try {
      const mediaUrl = !draft ? null : draft.video ? await uploadStoryVideo(draft.file) : await uploadImage(draft.file);
      await uploadStory({
        media_url: mediaUrl,
        layout: compact({ ...layout, layers: layout.layers.filter((l) => l.type !== 'text' || l.text.trim()) }),
        media_type: draft?.video ? 'video' : 'image',
        duration_ms: draft?.video ? draft.durationMs : null,
        audience,
      });
      router.push('/app/home');
    } catch (err) {
      console.error('Failed to post story', err);
      showAlert('Story not posted', 'Something went wrong while uploading. Please try again.');
      setPosting(false);
    }
  };

  const save = async () => {
    setSaving(true);
    try {
      await saveStory(layout, draft?.uri ?? null, !!draft?.video);
    } catch (err) {
      console.error('Failed to save story', err);
      showAlert('Could not save', 'Please try again.');
    }
    setSaving(false);
  };

  const close = () => {
    if (!draft && !layout.layers.length && !layout.strokes.length) return router.back();
    showAlert('Discard story?', 'Your edits will be lost.', [
      { text: 'Keep editing', style: 'cancel' },
      { text: 'Discard', style: 'destructive', onPress: () => router.back() },
    ]);
  };

  // Close Friends: tap shares, a long press (or right click) edits the list, as in the app.
  const holdTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const held = useRef(false);
  const cfDown = () => { held.current = false; holdTimer.current = setTimeout(() => { held.current = true; setPanel('friends'); }, 500); };
  const cfCancel = () => { if (holdTimer.current) clearTimeout(holdTimer.current); };
  const cfClick = () => {
    if (held.current) return;
    if (closeFriends === 0) setPanel('friendsShare'); else post('close_friends');
  };

  const music = layout.music;
  const photo = layout.photo;
  const idle = mode === 'idle' && !editing;
  const filterPasses = (f: FilterId) => FILTERS[f].passes;

  return (
    <main className="se">
      <input ref={fileRef} type="file" accept={ACCEPT} hidden onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ''; }} />
      <div className="se-frame">
        <div ref={stageRef} className="se-stage" style={{ cursor: mode === 'draw' ? 'crosshair' : undefined }}
          onPointerDown={mode === 'draw' ? drawDown : undefined}
          onPointerMove={mode === 'draw' ? drawMove : onPointerMove}
          onPointerUp={mode === 'draw' ? drawUp : onPointerUp}
          onPointerCancel={mode === 'draw' ? drawUp : onPointerUp}
          // Tapping the background starts text, as in the app; with a layer picked it just lets go.
          onClick={() => { if (!idle) return; if (selected) setSelected(null); else startText(); }}>
          <StoryCanvas layout={live ? { ...layout, strokes: [...layout.strokes, live] } : layout} mediaUri={draft?.uri ?? null} video={draft?.video} hideLayers>
            {layout.layers.map((l) => l.id === editing?.id ? null : (
              <div key={l.id} style={{ ...placed(l), cursor: 'grab', pointerEvents: idle ? undefined : 'none', outline: l.id === selected && !dragging ? `${3 / (k || 1)}px dashed rgba(255,255,255,0.8)` : undefined, outlineOffset: 8 }}
                onPointerDown={(e) => onPointerDown(e, l)} onClick={(e) => e.stopPropagation()}
                // shortcut: no pinch or two-finger rotate on the web; the wheel and the picked-layer bar do it.
                onWheel={(e) => updateLayer(l.id, { scale: Math.min(4, Math.max(0.3, l.scale * (e.deltaY < 0 ? 1.08 : 0.92))) })}>
                <LayerContent layer={l} music={music} />
              </div>
            ))}
          </StoryCanvas>
        </div>

        {!photo && !layout.layers.length && !editing && mode === 'idle' && <p className="se-placeholder">Tap to type</p>}

        {dragging && <div ref={trashRef} className={`se-trash${overTrash ? ' se-trash--on' : ''}`}><StoryIcon name="close" size={22} /></div>}

        {/* ── Close, and the tools down the right side ── */}
        {idle && !dragging && (
          <>
            <div className="se-close"><Tool icon="close" label="Close" onClick={close} disabled={!!posting} /></div>
            <div className="se-tools">
              <Tool icon="gallery" label={draft ? 'Change photo or video' : 'Add a photo or video'} onClick={() => fileRef.current?.click()} disabled={!!posting} />
              <Tool icon="camera" label="Camera" onClick={() => setPanel('camera')} disabled={!!posting} />
              <Tool icon="text" label="Text" onClick={() => startText()} />
              <Tool icon="stickers" label="Stickers" onClick={() => setPanel('stickers')} />
              <Tool icon="music" label="Music" onClick={() => (music ? setMode('music') : setPanel('music'))} />
              {photo && draft && <Tool icon="filters" label="Filters" onClick={() => { setSelected(null); setMode('filters'); }} />}
              <Tool icon="draw" label="Draw" onClick={() => { setSelected(null); setMode('draw'); }} />
              <Tool icon="background" label="Background" onClick={cycleBackground} />
              {draft?.video && !music && (
                <Tool icon={layout.videoMuted ? 'soundOff' : 'soundOn'} label={layout.videoMuted ? 'Turn sound on' : 'Mute video'} onClick={() => setLayout((l) => ({ ...l, videoMuted: !l.videoMuted }))} />
              )}
              {!isEmpty && <Tool icon="save" label="Save" onClick={save} disabled={saving} busy={saving} />}
            </div>
          </>
        )}

        {/* A picked sticker or text: size, turn and delete without pinching. */}
        {idle && sel && !dragging && (
          <div className="se-layerbar" onClick={(e) => e.stopPropagation()}>
            <button aria-label="Smaller" onClick={() => updateLayer(sel.id, { scale: Math.max(0.3, sel.scale - 0.15) })}>−</button>
            <button aria-label="Bigger" onClick={() => updateLayer(sel.id, { scale: Math.min(4, sel.scale + 0.15) })}>+</button>
            <button aria-label="Rotate left" onClick={() => updateLayer(sel.id, { rotation: sel.rotation - Math.PI / 24 })}><Icon name="rotateLeft" size={18} /></button>
            <button aria-label="Rotate right" onClick={() => updateLayer(sel.id, { rotation: sel.rotation + Math.PI / 24 })}><Icon name="rotateRight" size={18} /></button>
            <button aria-label="Delete" className="se-layerbar__del" onClick={() => removeLayer(sel.id)}><StoryIcon name="close" size={16} /></button>
          </div>
        )}

        {/* ── Draw tools ── */}
        {mode === 'draw' && !live && (
          <>
            <div className="se-topbar">
              <Tool icon="undo" label="Undo" onClick={undoDraw} disabled={!history.length} />
              <div className="se-brushes">
                {BRUSH_ORDER.map((b) => (
                  <button key={b} className="se-brush" aria-label={BRUSHES[b].label} aria-pressed={brush === b} onClick={() => setBrush(b)}><StoryIcon name={BRUSHES[b].icon} size={19} /></button>
                ))}
                <button className="se-brush" aria-label="Eraser" aria-pressed={brush === 'eraser'} onClick={() => setBrush('eraser')}><StoryIcon name="eraser" size={19} /></button>
              </div>
              <button className="se-done" onClick={() => setMode('idle')}>Done</button>
            </div>
            <div className="se-side"><VSlider label="Brush size" value={drawSize} onChange={setDrawSize} /></div>
            {brush !== 'eraser' && <div className="se-bottomrow"><PaletteRow value={drawColor} onPick={setDrawColor} /></div>}
          </>
        )}

        {/* ── Filters ── */}
        {mode === 'filters' && photo && draft && (
          <>
            <div className="se-topbar"><span className="grow" /><button className="se-done" onClick={() => setMode('idle')}>Done</button></div>
            <div className="se-bottomrow se-filters">
              {FILTER_ORDER.map((f) => {
                const on = photo.filter === f;
                const set = () => setLayout((l) => ({ ...l, photo: l.photo ? { ...l.photo, filter: f } : l.photo }));
                // One video per thumbnail would be too heavy; names only, as in the app.
                if (draft.video) return <button key={f} className="se-filterchip" aria-pressed={on} onClick={set}>{FILTERS[f].label}</button>;
                return (
                  <button key={f} className="se-filter" aria-pressed={on} onClick={set}>
                    <span className="se-filter__thumb">
                      <img src={draft.uri} alt="" />
                      {filterPasses(f).map((p, i) => <i key={i} style={{ background: p.color, opacity: p.opacity, mixBlendMode: p.blend as CSSProperties['mixBlendMode'] }} />)}
                    </span>
                    {FILTERS[f].label}
                  </button>
                );
              })}
            </div>
          </>
        )}

        {/* ── Music: which 15 seconds play ── */}
        {mode === 'music' && music && (
          <div className="se-music">
            <div className="se-music__head">
              <button className="se-music__play" aria-label={clipPlaying ? 'Pause clip' : 'Play clip'} onClick={toggleClip}><Icon name={clipPlaying ? 'pause' : 'play'} size={14} filled={!clipPlaying} /></button>
              <span className="ellipsis">{music.title} · <span className="se-music__artist">{music.artist}</span></span>
            </div>
            <div className="se-music__clip">
              <input type="range" aria-label="Song clip start" min={0} max={MAX_CLIP_START} step={0.5} value={music.start} onChange={(e) => setClipStart(Number(e.target.value))} />
              <span>{clock(music.start)}–{clock(music.start + MUSIC_CLIP_SECONDS)}</span>
            </div>
            <div className="se-music__actions">
              <button className="se-music__remove" onClick={removeSong}>Remove</button>
              <button onClick={() => setPanel('music')}>Change song</button>
              <button className="se-music__done" onClick={() => { clipAudio.current?.pause(); setClipPlaying(false); setMode('idle'); }}>Done</button>
            </div>
            <audio ref={clipAudio} src={music.preview} onTimeUpdate={(e) => keepInClip(e.currentTarget, music.start)} onPause={() => setClipPlaying(false)} />
          </div>
        )}

        {/* ── Text (the app's TextComposer) ── */}
        {editing && (
          <div className="se-compose" onClick={finishText}>
            <div className="se-topbar" onClick={(e) => e.stopPropagation()}>
              <button className="se-tbtn" aria-label={`Align ${NEXT_ALIGN[editing.align]}`} onClick={() => setEditing({ ...editing, align: NEXT_ALIGN[editing.align] })}>
                <StoryIcon name={ALIGN_ICON[editing.align]} size={26} />
              </button>
              <button className="se-tbtn" aria-label={showColors ? 'Show fonts' : 'Show colours'} onClick={() => setShowColors((v) => !v)}>
                {showColors ? <span className="se-aa">Aa</span> : <span className="se-wheel" />}
              </button>
              <button className="se-tbtn" aria-label="Text background" onClick={() => setEditing({ ...editing, bg: NEXT_BG[editing.bg] })}>
                <span className={`se-bgicon se-bgicon--${editing.bg}`}>A</span>
              </button>
              <span className="grow" />
              <button className="se-done" onClick={finishText}>Done</button>
            </div>
            <div className="se-side" onClick={(e) => e.stopPropagation()}>
              <VSlider label="Text size" value={(editing.size - MIN_TEXT) / (MAX_TEXT - MIN_TEXT)} onChange={(v) => setEditing({ ...editing, size: Math.round(MIN_TEXT + v * (MAX_TEXT - MIN_TEXT)) })} />
            </div>
            {/* zoom draws the textarea at the story's own size, so it reads as it will post. */}
            <div className="se-input" style={{ zoom: k || 1 }} onClick={(e) => e.stopPropagation()}>
              <textarea autoFocus value={editing.text} maxLength={500} placeholder="Type something…" aria-label="Story text"
                rows={Math.max(1, editing.text.split('\n').length)}
                style={{ ...textLayerStyle(editing), background: textLayerStyle(editing).background ?? 'transparent', width: TEXT_WRAP, caretColor: editing.color === '#FFFFFF' ? '#FF6B2B' : editing.color }}
                onChange={(e) => setEditing({ ...editing, text: e.target.value })} />
            </div>
            <div className="se-bottomrow" onClick={(e) => e.stopPropagation()}>
              {showColors ? <PaletteRow value={editing.color} onPick={(c) => setEditing({ ...editing, color: c })} /> : (
                <div className="se-fonts">
                  {FONT_ORDER.map((f) => (
                    <button key={f} className="se-font" aria-pressed={editing.font === f} onClick={() => setEditing({ ...editing, font: f })}
                      style={{ fontFamily: FONTS[f].family, fontWeight: Number(FONTS[f].weight), fontStyle: FONTS[f].italic ? 'italic' : undefined, textTransform: FONTS[f].upper ? 'uppercase' : undefined }}>
                      {FONTS[f].label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* ── Share ── */}
      <div className="se-bar" style={{ visibility: idle && !dragging ? undefined : 'hidden' }}>
        <button className="se-cf" disabled={isEmpty || !!posting} onClick={cfClick}
          onPointerDown={cfDown} onPointerUp={cfCancel} onPointerLeave={cfCancel}
          onContextMenu={(e) => { e.preventDefault(); cfCancel(); setPanel('friends'); }}
          aria-label="Share to Close Friends" title="Hold or right-click to edit your Close Friends">
          {posting === 'close_friends' ? <Spinner small /> : <><span className="se-cf__star" style={{ background: CLOSE_FRIENDS_GREEN }}><StoryIcon name="star" size={13} /></span>Close Friends</>}
        </button>
        <button className="se-share" disabled={isEmpty || !!posting} onClick={() => post('all')} aria-label="Share to your story">
          {posting === 'all' ? <Spinner small /> : <>Your story<span className="se-share__arrow"><StoryIcon name="next" size={18} /></span></>}
        </button>
      </div>

      {panel === 'camera' && <CameraModal onCapture={(f, ms) => { setPanel(null); pick(f, ms); }} onClose={() => setPanel(null)} />}
      {panel === 'music' && <MusicPicker onPick={pickSong} onClose={() => setPanel(null)} />}
      {panel === 'mention' && <MentionModal onPick={addMention} onClose={() => setPanel(null)} />}
      {panel === 'stickers' && (
        <StickerModal onSticker={addSticker} onText={(prefix) => startText(prefix, true)} onMention={() => setPanel('mention')} onMusic={() => setPanel('music')} onClose={() => setPanel(null)} />
      )}
      {(panel === 'friends' || panel === 'friendsShare') && (
        <CloseFriendsModal onClose={() => setPanel(null)} onSaved={(ids) => {
          setCloseFriendsCount(ids.length);
          if (panel === 'friendsShare' && ids.length) post('close_friends');
        }} />
      )}
    </main>
  );
}
