// The brand profile's icons. Campaign and vibe icons are drawn to the profile design,
// in its own pixels; deliverables are copied from mymatcher
// src/components/{ReelsIcon,StoriesIcon,PostIcon}.tsx.
import type { CSSProperties, ReactNode } from 'react';

const A = '#F05A28';

function Svg({ size, vb = '0 0 24 24', children }: { size: number; vb?: string; children: ReactNode }) {
  return <svg width={size} height={size} viewBox={vb} fill="none" aria-hidden="true" style={{ flex: 'none' }}>{children}</svg>;
}

const LINE = { stroke: 'currentColor', strokeWidth: 2.9, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
const FILL = { fill: 'currentColor' } as const;

// Coloured and sized by portal.css (.bp__icon).
function Glyph({ w, h, children }: { w: number; h: number; children: ReactNode }) {
  return <svg className="bp__icon" viewBox={`0 0 ${w} ${h}`} style={{ '--w': w, '--h': h } as CSSProperties} fill="none" aria-hidden="true">{children}</svg>;
}

export const BudgetIcon = () => (
  <Glyph w={54} h={48}>
    <g {...LINE}>
      <path d="M45.4 17C45.4 9.6 42 6.5 34.5 6.5H16.2C8.6 6.5 5.3 9.8 5.3 17.4V30.3C5.3 37.9 8.6 41.2 16.2 41.2H34.5C42 41.2 45.4 38.1 45.4 30.7" />
      <path d="M39.4 17.3H46.2C47.3 17.3 48 18 48 19.1V28.6C48 29.7 47.3 30.4 46.2 30.4H39.4A6.5 6.5 0 0 1 39.4 17.3Z" />
      <path d="M13.5 15H22.3" />
    </g>
    <circle cx="39.3" cy="23.9" r="2.1" {...FILL} />
  </Glyph>
);

export const PeriodIcon = () => (
  <Glyph w={54} h={48}>
    <path {...LINE} d="M16.3 7.5H34.9C41.9 7.5 44.9 10.5 44.9 17.5V32.3C44.9 39.3 41.9 42.3 34.9 42.3H16.3C9.3 42.3 6.3 39.3 6.3 32.3V17.5C6.3 10.5 9.3 7.5 16.3 7.5ZM6.3 17.3H44.9M15.8 4.6V7M35.1 4.6V7" />
    {[24.9, 32.6].map((y) => [15.8, 25.5, 35.1].map((x) => <circle key={`${x} ${y}`} cx={x} cy={y} r="2.1" {...FILL} />))}
  </Glyph>
);

const CAMPAIGN: Record<string, ReactNode> = {
  'Paid Collaboration': <path {...FILL} fillRule="evenodd" d="M17.8 11.8Q19.6 10.9 19.6 8.7Q19.6 5.0 23.0 5.0L27.8 5.0Q31.2 5.0 31.2 8.7Q31.2 10.9 33.0 11.8L32.6 11.6Q34.3 12.7 36.2 11.6Q39.4 9.7 41.1 12.7L43.5 16.8Q45.2 19.8 42.0 21.6Q40.1 22.7 40.2 24.7L40.2 24.3Q40.1 26.3 42.0 27.4Q45.2 29.2 43.5 32.2L41.1 36.3Q39.4 39.3 36.2 37.4Q34.3 36.3 32.6 37.4L33.0 37.2Q31.2 38.1 31.2 40.3Q31.2 44.0 27.8 44.0L23.0 44.0Q19.6 44.0 19.6 40.3Q19.6 38.1 17.8 37.2L18.2 37.4Q16.5 36.3 14.6 37.4Q11.4 39.3 9.7 36.3L7.3 32.2Q5.6 29.2 8.8 27.4Q10.7 26.3 10.6 24.3L10.6 24.7Q10.7 22.7 8.8 21.6Q5.6 19.8 7.3 16.8L9.7 12.7Q11.4 9.7 14.6 11.6Q16.5 12.7 18.2 11.6ZM31.2 24.5A5.8 5.8 0 1 0 19.6 24.5A5.8 5.8 0 1 0 31.2 24.5Z" />,
  'Product Review': <path {...LINE} strokeWidth="2.8" d="M9.5 40.6V11.5C9.5 8.2 11.2 6.5 14.5 6.5H36.5C39.8 6.5 41.5 8.2 41.5 11.5V40.6C40.2 42.2 38.9 40.5 37.6 40.5C36.2 40.5 35.2 42.6 33.6 42.6C32 42.6 31.2 41 29.6 41C28 41 27.1 42.6 25.5 42.6C23.9 42.6 23.1 41 21.5 41C19.9 41 19.1 42.6 17.5 42.6C15.9 42.6 14.8 40.5 13.4 40.5C12.1 40.5 10.8 42.2 9.5 40.6ZM20.9 21.6L23.5 24.7L30.1 17.1M17.5 30.9H33.3" />,
  'UGC Campaign': <g {...FILL}><g opacity="0.4"><circle cx="31.5" cy="13.9" r="5.9" /><ellipse cx="33.5" cy="35.2" rx="9.7" ry="5.9" /></g><circle cx="20" cy="13.9" r="7.8" /><ellipse cx="19.9" cy="35.3" rx="13.7" ry="7.7" /></g>,
  'Brand Ambassador': <><g {...FILL}><circle cx="25.6" cy="12.9" r="7.8" /><path opacity="0.5" d="M10 36.6C10 30.9 16.8 26.3 25.6 26.3C34.4 26.3 41.2 30.9 41.2 36.6C41.2 42 36.5 43.8 25.6 43.8C14.7 43.8 10 42 10 36.6Z" /><rect x="27.3" y="30" width="13.8" height="14" rx="2.8" /></g><path d="M31 37.9L33.1 39.8L37.6 34.6" stroke="#000" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" /></>,
  'Event Coverage': <path {...LINE} strokeWidth="2.8" d="M17.2 5.3H36C42.9 5.3 45.9 8.3 45.9 15.2V28C45.9 34.9 42.9 37.9 36 37.9H33.8C32 37.9 31.2 38.6 30.4 40L28.6 42.9C27.5 44.6 25.5 44.6 24.4 42.9L22.8 40C22 38.6 21.2 37.9 19.4 37.9H17.2C10.3 37.9 7.3 34.9 7.3 28V15.2C7.3 8.3 10.3 5.3 17.2 5.3ZM26.5 30.1C25.4 30.1 17.4 24.9 17.4 19.4C17.4 14.5 23 12.6 26.5 16.8C30 12.6 35.6 14.5 35.6 19.4C35.6 24.9 27.6 30.1 26.5 30.1Z" />,
};

const VIBE: Record<string, ReactNode> = {
  Premium: <g {...LINE} strokeWidth="2.1"><circle cx="10.6" cy="16.4" r="2.4" /><circle cx="22.8" cy="10.5" r="3.1" /><circle cx="34.9" cy="16.4" r="2.4" /><path d="M11 18.9L12 29.3C12.4 33.2 13.8 34.5 16.8 34.5H28.7C31.7 34.5 33.1 33.2 33.5 29.3L34.5 18.9M12 29.3H33.5M12.5 18.1L15 20.7C15.8 21.5 16.5 21.4 17.1 20.5L21.2 13.4M33 18.1L30.5 20.7C29.7 21.5 29 21.4 28.4 20.5L24.4 13.4" /></g>,
  Minimal: <circle cx="23.2" cy="22" r="13.6" stroke="currentColor" strokeWidth="4" />,
  Bold: <path {...LINE} {...FILL} strokeWidth="2.4" d="M24.2 7.7L25 19.2L33.7 19.8L23 34.4L22.4 22.8L13.3 21.9Z" />,
  Authentic: <><path opacity="0.5" {...FILL} d="M21.5 6.8C22.6 6.3 23.4 6.3 24.5 6.8L34.6 10.4C36 10.9 36.6 11.6 36.6 13V20.5C36.6 29 31 34.6 24.5 37.5C23.4 38 22.6 38 21.5 37.5C15 34.6 9.4 29 9.4 20.5V13C9.4 11.6 10 10.9 11.4 10.4Z" /><path {...LINE} strokeWidth="2.4" d="M19 22.6L21.3 25.1L26.9 18.6" /></>,
  Genz: <g {...LINE} {...FILL} strokeWidth="2"><path d="M17.4 7.2L20.1 13.3L26.2 16.0L20.1 18.7L17.4 24.8L14.7 18.7L8.6 16.0L14.7 13.3Z" /><path opacity="0.5" strokeWidth="1.2" d="M30.4 22.8L32.3 27.1L36.6 29.0L32.3 30.9L30.4 35.2L28.5 30.9L24.2 29.0L28.5 27.1Z" /></g>,
};

// For a choice saved before the catalogue, which has no drawing of its own.
const OTHER = <path {...LINE} {...FILL} strokeWidth="2" d="M23.0 10.0L26.7 18.3L35.0 22.0L26.7 25.7L23.0 34.0L19.3 25.7L11.0 22.0L19.3 18.3Z" />;

export const CampaignIcon = ({ type }: { type: string }) => <Glyph w={52} h={50}>{CAMPAIGN[type] ?? OTHER}</Glyph>;
export const VibeIcon = ({ vibe }: { vibe: string }) => <Glyph w={46} h={44}>{VIBE[vibe] ?? OTHER}</Glyph>;

// The choices a brand picks from on their own profile, as in the app.
export const CAMPAIGN_TYPES = Object.keys(CAMPAIGN);
export const VIBES = Object.keys(VIBE);
/** The catalogue plus anything already saved that is not in it. */
export const withSaved = (catalogue: string[], saved: string[] = []) => [...catalogue, ...saved.filter((v) => !catalogue.includes(v))];

export const DELIVERABLE_ICON = {
  reels: (size: number) => (
    <Svg size={size} vb="0 0 19 19">
      <path d="M18.375 5.25H14.0618L10.6868 0H13.125C16.0245 0 18.375 2.35051 18.375 5.25Z" fill="white" />
      <path d="M5.25 0H9.12654L12.5015 5.25H7.93657L4.58814 0.0413208C4.80492 0.0140512 5.02582 0 5.25 0Z" fill="white" />
      <path d="M3.25379 0.392826C1.34434 1.17842 0 3.05722 0 5.25H6.37626L3.25379 0.392826Z" fill="white" />
      <path fillRule="evenodd" clipRule="evenodd" d="M0 6.56207H18.375V13.1246C18.375 16.0241 16.0245 18.3746 13.125 18.3746H5.25C2.3505 18.3746 0 16.0241 0 13.1246V6.56207ZM12.2587 11.7781C12.5387 11.9391 12.5387 12.3413 12.2587 12.5023L7.84875 15.0367C7.56875 15.1976 7.21875 14.9965 7.21875 14.6746V9.60577C7.21875 9.28394 7.56875 9.08279 7.84875 9.24371L12.2587 11.7781Z" fill="white" />
    </Svg>
  ),
  stories: (size: number) => (
    <Svg size={size}>
      <rect x="2" y="2" width="20" height="20" rx="6" ry="6" stroke={A} strokeWidth="2.5" />
      <path d="M12 7V17M7 12H17" stroke={A} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  ),
  posts: (size: number) => (
    <Svg size={size}>
      <rect x="7" y="7" width="15" height="15" rx="4" fill={A} />
      <rect x="0" y="0" width="18" height="18" rx="5" fill="#000000" />
      <rect x="2" y="2" width="14" height="14" rx="3" fill={A} />
    </Svg>
  ),
};
