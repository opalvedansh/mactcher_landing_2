'use client';

// Web version of mymatcher src/features/swipe/SwipeDeck.tsx: drag the top
// card past the threshold (or fling it), or use the buttons / arrow keys.
// Tapping the card or swiping it up opens the profile.
import { useEffect, useRef, useState, type MutableRefObject, type ReactNode } from 'react';
import { animate, motion, useMotionValue, useTransform, type MotionValue, type PanInfo } from 'framer-motion';
import type { SwipeDir } from '@/lib/matchr/useSwipeQueue';
import { Icon, NavIcon } from './icons';

const DISTANCE = 120;
const VELOCITY = 600;

function TopCard({ x, nope, children, onSwipe, flingRef, onOpen, label }: {
  x: MotionValue<number>;
  nope: string;
  children: ReactNode;
  onSwipe: (dir: SwipeDir) => void;
  flingRef: MutableRefObject<((dir: SwipeDir) => void) | null>;
  onOpen: () => void;
  label: string;
}) {
  const y = useMotionValue(0);
  // x is shared with the deck so the card behind can grow; a new top card starts centred.
  // Reset during the first render: the transforms below read x when created and only
  // subscribe in a later layout effect, so a reset in an effect left them stuck tilted.
  useState(() => x.jump(0));
  const rotate = useTransform(x, [-200, 200], [-15, 15]);
  const likeOpacity = useTransform(x, [20, DISTANCE], [0, 1]);
  const nopeOpacity = useTransform(x, [-DISTANCE, -20], [1, 0]);
  const gone = useRef(false);
  // A drag that springs back is not a tap.
  const dragged = useRef(false);

  const fling = (dir: SwipeDir) => {
    if (gone.current) return;
    gone.current = true;
    animate(x, dir === 'right' ? 700 : -700, { duration: 0.28, ease: 'easeIn' }).then(() => onSwipe(dir));
  };
  flingRef.current = fling;

  const onDragEnd = (_: unknown, info: PanInfo) => {
    const up = -info.offset.y > Math.abs(info.offset.x) && (-info.offset.y > DISTANCE || -info.velocity.y > VELOCITY);
    animate(y, 0, { type: 'spring', stiffness: 400, damping: 30 });
    if (up) { animate(x, 0, { type: 'spring', stiffness: 400, damping: 30 }); onOpen(); }
    else if (info.offset.x > DISTANCE || info.velocity.x > VELOCITY) fling('right');
    else if (info.offset.x < -DISTANCE || info.velocity.x < -VELOCITY) fling('left');
    else animate(x, 0, { type: 'spring', stiffness: 400, damping: 30 });
  };

  return (
    <motion.div
      className="swipe-card" style={{ x, y, rotate, zIndex: 2 }}
      drag dragElastic={0.9} dragConstraints={{ left: 0, right: 0, top: 0, bottom: 0 }} onDragEnd={onDragEnd}
      onDragStart={() => { dragged.current = true; }}
      // Not onTapStart: framer-motion runs that after onDragStart when both fall in one frame.
      onPointerDown={() => { dragged.current = false; }}
      // framer-motion also fires onTap for Enter on the focused card.
      onTap={() => !gone.current && !dragged.current && onOpen()} tabIndex={0}
      role="group" aria-roledescription="card" aria-label={`${label}. Press Enter to view the profile`}
    >
      {children}
      <motion.div className="stamp stamp--like" style={{ opacity: likeOpacity }}>LIKE</motion.div>
      <motion.div className="stamp stamp--nope" style={{ opacity: nopeOpacity }}>{nope}</motion.div>
    </motion.div>
  );
}

// `brand`: the brand's deck of creators, which the app draws with smaller
// buttons and green/red stamps.
export function SwipeDeck<T>({ items, keyOf, labelOf, renderCard, onSwipe, onOpen, brand }: {
  brand?: boolean;
  items: T[];
  keyOf: (item: T) => string;
  labelOf: (item: T) => string;
  renderCard: (item: T) => ReactNode;
  onSwipe: (item: T, dir: SwipeDir) => void;
  onOpen: (item: T) => void;
}) {
  const flingRef = useRef<((dir: SwipeDir) => void) | null>(null);
  const [top, next] = items;
  const x = useMotionValue(0);
  // As in the app: the next card waits a little smaller and lower, and grows as the top one leaves.
  const backScale = useTransform(x, [-200, 0, 200], [1, 0.97, 1]);
  const backY = useTransform(x, [-200, 0, 200], [0, 6, 0]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = document.activeElement as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return;
      if (document.querySelector('.overlay')) return;
      if (e.key === 'ArrowRight') flingRef.current?.('right');
      if (e.key === 'ArrowLeft') flingRef.current?.('left');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  if (!top) return null;
  return (
    <>
      <div className={brand ? 'deck deck--brand' : 'deck'}>
        {next && <motion.div className="swipe-card" style={{ scale: backScale, y: backY, zIndex: 1 }} aria-hidden="true">{renderCard(next)}</motion.div>}
        <TopCard key={keyOf(top)} x={x} nope={brand ? 'NOPE' : 'PASS'} flingRef={flingRef} label={labelOf(top)} onOpen={() => onOpen(top)} onSwipe={(dir) => onSwipe(top, dir)}>
          {renderCard(top)}
        </TopCard>
        {/* On the card's bottom edge, as in the app; they stay put while a card flies off. */}
        <div className="deck-actions">
          <button className="icon-btn deck-actions__pass" onClick={() => flingRef.current?.('left')} aria-label="Pass"><Icon name="close" size={28} width={2.6} /></button>
          <button className="icon-btn deck-actions__like" onClick={() => flingRef.current?.('right')} aria-label="Like"><NavIcon name="heart" size={26} /></button>
        </div>
      </div>
      <p className="deck-hint">Drag the card, or press <kbd aria-label="left arrow">←</kbd> <kbd aria-label="right arrow">→</kbd></p>
    </>
  );
}
