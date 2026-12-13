'use client';

// Your own profile (mymatcher Brand/InfluencerProfileScreen without
// publicUserId): view, edit, verify, and the account menu.
import { useCallback, useEffect, useRef, useState } from 'react';
import { cleanInstagram, getMyProfile, syncInstagram } from '@/lib/matchr/api';
import type { AnyProfile, InfluencerProfile } from '@/lib/matchr/types';
import { useAuth } from '@/lib/matchr/auth';
import { openAccountMenu } from '@/lib/matchr/safetyMenu';
import { ProfileView } from '@/components/portal/profile/ProfileView';
import { EditProfile } from '@/components/portal/profile/EditProfile';
import { FaceVerifyModal } from '@/components/portal/profile/Verify';
import { showAlert } from '@/components/portal/dialogs';
import { Spinner } from '@/components/portal/ui';
import { Icon } from '@/components/portal/icons';

// The app's pill beside an unverified name; verified shows as the badge there instead.
function VerifyPill({ profile, onChange }: { profile: InfluencerProfile; onChange: (p: AnyProfile) => void }) {
  const [faceCheck, setFaceCheck] = useState(false);
  const noPhoto = !profile.avatar_url && !(profile.photos ?? []).length;
  return (
    <>
      <button className="cp-verify-pill" onClick={() => (noPhoto
        ? showAlert('Add a profile photo first', 'The selfie is compared with it.')
        : setFaceCheck(true))}>Get Verified</button>
      {faceCheck && <FaceVerifyModal onClose={() => setFaceCheck(false)} onVerified={() => onChange({ ...profile, verified: true })} />}
    </>
  );
}

type Sync = { handle: string; error?: string };

export default function MyProfilePage() {
  const { user, signOut, deleteAccount } = useAuth();
  const [profile, setProfile] = useState<AnyProfile | null>(null);
  const [error, setError] = useState(false);
  const [editing, setEditing] = useState(false);
  const [sync, setSync] = useState<Sync | null>(null);
  const latestSync = useRef('');

  const load = useCallback(() => {
    setError(false);
    getMyProfile().then(setProfile).catch(() => setError(true));
  }, []);
  useEffect(() => { load(); }, [load]);

  const runSync = useCallback((handle: string) => {
    latestSync.current = handle;
    setSync({ handle });
    syncInstagram(handle)
      .then((p) => { if (latestSync.current === handle) { setProfile(p); setSync(null); } })
      .catch((e) => {
        if (latestSync.current !== handle) return;
        // Without a status the request itself failed, and its message is not written for people.
        setSync({ handle, error: e?.status ? e.message : 'Could not fetch your Instagram numbers.' });
      });
  }, []);

  // As in the app: a saved handle with no numbers yet fetches them. The server refreshes them daily after that.
  const own = profile?.role === 'influencer' ? profile : null;
  const unsynced = own && !own.instagram_synced_at ? cleanInstagram(own.instagram_handle) : '';
  useEffect(() => { if (unsynced) runSync(unsynced); }, [unsynced, runSync]);

  if (error) return <div className="page empty"><p>Couldn&apos;t load your profile.</p><button className="btn btn--outline" onClick={load}>Try again</button></div>;
  if (!profile) return <Spinner screen />;
  const creator = profile.role === 'brand' ? null : (profile as InfluencerProfile);

  return (
    <div className="page">
      <div className="page__head">
        <span />
        <div className="row">
          <button className="profile-edit" onClick={() => setEditing(true)}>Edit profile</button>
          <button className="icon-btn" aria-label="Account options" onClick={() => openAccountMenu({ signOut, deleteAccount, email: user?.email })}><Icon name="settings" size={20} /></button>
        </div>
      </div>
      <ProfileView
        profile={profile}
        own
        onEdit={() => setEditing(true)}
        onProfileChange={setProfile}
        statsNote={sync && (
          <div className="cp__sync" role="status">
            {sync.error
              ? <><span>{sync.error}</span><button onClick={() => runSync(sync.handle)}>Try again</button></>
              : <><Spinner small /><span>Fetching Instagram stats…</span></>}
          </div>
        )}
        nameExtra={creator && <VerifyPill profile={creator} onChange={setProfile} />}
      />
      {editing && <EditProfile profile={profile} onClose={() => setEditing(false)} onSaved={(p, newHandle) => { setProfile(p); setEditing(false); if (newHandle) runSync(newHandle); }} />}
    </div>
  );
}
