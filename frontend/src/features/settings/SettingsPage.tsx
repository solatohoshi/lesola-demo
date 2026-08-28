import { useEffect, useRef, useState, type ChangeEvent, type FormEvent, type ReactNode } from 'react';
import { ArrowLeft, Bell, Eye, Image, ShieldCheck, User } from 'lucide-react';
import type { AuthUser, NotificationPreferences } from '../../types/domain';
import { Avatar } from '../../components/avatars';
import { Field, Panel } from '../../components/ui';
import { ProfileInterestsEditor } from '../profile/ProfileInterests';
import { ImageCropDialog } from '../media/ImageCropDialog';
import { cropImageDataUrl, readImageFile, type ImageCrop } from '../media/image-crop';
import { API_BASE, authenticatedApi } from '../application/api';
import { AuthPage } from '../auth/AuthPage';
import { isStrongPassword, PASSWORD_HELP_TEXT } from '../auth/password';
import type { AuthMode, RegistrationResult, SaveProfilePatch, SettingsSection } from './types';

export function SettingsPage({
  user,
  token,
  email,
  password,
  displayName,
  bio,
  avatarUrl,
  profileBackgroundUrl,
  initialSection,
  interests,
  busy,
  initialAuthMode,
  onAuthModeChange,
  onBack,
  onEmail,
  onPassword,
  onDisplayName,
  onBio,
  onAvatarUrl,
  onProfileBackgroundUrl,
  onInterests,
  onRegister,
  onLogin,
  onSaveProfile,
  onChangePassword,
  onRequestReset,
  onResendVerification,
  onLogout,
}: {
  user: AuthUser | null;
  token: string;
  email: string;
  password: string;
  displayName: string;
  bio: string;
  avatarUrl: string | null;
  profileBackgroundUrl: string | null;
  initialSection: SettingsSection;
  interests: string[];
  busy: string;
  initialAuthMode: Exclude<AuthMode, 'forgot'>;
  onAuthModeChange: (mode: Exclude<AuthMode, 'forgot'>) => void;
  onBack: () => void;
  onEmail: (value: string) => void;
  onPassword: (value: string) => void;
  onDisplayName: (value: string) => void;
  onBio: (value: string) => void;
  onAvatarUrl: (value: string | null) => void;
  onProfileBackgroundUrl: (value: string | null) => void;
  onInterests: (value: string[]) => void;
  onRegister: (acceptedTerms: boolean) => Promise<RegistrationResult>;
  onLogin: () => Promise<string | null>;
  onSaveProfile: (patch?: SaveProfilePatch) => Promise<string | null>;
  onChangePassword: (currentPassword: string, newPassword: string) => Promise<{ verificationUrl?: string; error?: string }>;
  onRequestReset: (email: string) => Promise<{ resetUrl?: string; error?: string }>;
  onResendVerification: (email: string) => Promise<{ verificationUrl?: string; error?: string }>;
  onLogout: () => void;
}) {
  const [section, setSection] = useState<SettingsSection>(initialSection);

  if (!user) {
    return (
      <AuthPage
        email={email}
        password={password}
        displayName={displayName}
        busy={busy}
        initialMode={initialAuthMode}
        onModeChange={onAuthModeChange}
        onBack={onBack}
        onEmail={onEmail}
        onPassword={onPassword}
        onDisplayName={onDisplayName}
        onRegister={onRegister}
        onLogin={onLogin}
        onRequestReset={onRequestReset}
        onResendVerification={onResendVerification}
      />
    );
  }

  const sections: Array<{ key: SettingsSection; label: string; icon: ReactNode }> = [
    { key: 'profile', label: 'Profile', icon: <User size={16} /> },
    { key: 'account', label: 'Account', icon: <ShieldCheck size={16} /> },
    { key: 'privacy', label: 'Privacy', icon: <Eye size={16} /> },
    { key: 'notifications', label: 'Notifications', icon: <Bell size={16} /> },
  ];

  return (
    <div className="stackPage settingsPage">
      <button className="secondaryButton backButton" type="button" onClick={onBack}>
        <ArrowLeft size={16} />
        Back to Profile
      </button>

      <div className="settingsLayout">
        <nav className="settingsNav" aria-label="Settings sections">
          {sections.map((item) => (
            <button
              key={item.key}
              type="button"
              className={section === item.key ? 'settingsNavItem active' : 'settingsNavItem'}
              onClick={() => setSection(item.key)}
            >
              {item.icon}
              {item.label}
            </button>
          ))}
        </nav>

        <div className="settingsContent">
          {section === 'profile' && (
            <ProfileSettings
              user={user}
              displayName={displayName}
              bio={bio}
              avatarUrl={avatarUrl}
              profileBackgroundUrl={profileBackgroundUrl}
              interests={interests}
              busy={busy}
              onDisplayName={onDisplayName}
              onBio={onBio}
              onAvatarUrl={onAvatarUrl}
              onProfileBackgroundUrl={onProfileBackgroundUrl}
              onInterests={onInterests}
              onSaveProfile={onSaveProfile}
            />
          )}
          {section === 'account' && (
            <AccountSettings
              user={user}
              token={token}
              busy={busy}
              onChangePassword={onChangePassword}
              onLogout={onLogout}
            />
          )}
          {section === 'privacy' && (
            <PrivacySettings user={user} busy={busy} onSaveProfile={onSaveProfile} />
          )}
          {section === 'notifications' && <NotificationSettings token={token} />}
        </div>
      </div>
    </div>
  );
}

export function ProfileSettings({
  user,
  displayName,
  bio,
  avatarUrl,
  profileBackgroundUrl,
  interests,
  busy,
  onDisplayName,
  onBio,
  onAvatarUrl,
  onProfileBackgroundUrl,
  onInterests,
  onSaveProfile,
}: {
  user: AuthUser;
  displayName: string;
  bio: string;
  avatarUrl: string | null;
  profileBackgroundUrl: string | null;
  interests: string[];
  busy: string;
  onDisplayName: (value: string) => void;
  onBio: (value: string) => void;
  onAvatarUrl: (value: string | null) => void;
  onProfileBackgroundUrl: (value: string | null) => void;
  onInterests: (value: string[]) => void;
  onSaveProfile: (patch?: SaveProfilePatch) => Promise<string | null>;
}) {
  const [error, setError] = useState('');

  async function save() {
    setError('');
    const result = await onSaveProfile({ displayName, bio, avatarUrl, profileBackgroundUrl, interests });
    if (result) setError(result);
  }

  async function saveBackground(value: string | null) {
    onProfileBackgroundUrl(value);
    setError('');
    const result = await onSaveProfile({ profileBackgroundUrl: value });
    if (result) setError(result);
  }

  return (
    <Panel title="Edit profile" icon={<User size={18} />}>
      {error && <p className="authError" role="alert">{error}</p>}

      <AvatarUploader
        user={{ displayName, avatarUrl }}
        onAvatarUrl={onAvatarUrl}
        onError={setError}
      />

      <ProfileBackgroundUploader
        imageUrl={profileBackgroundUrl}
        onImageUrl={saveBackground}
        onError={setError}
      />

      <div className="settingsFormGrid">
        <Field label="Display name" value={displayName} onChange={onDisplayName} />

        <ProfileInterestsEditor interests={interests} onChange={onInterests} onError={setError} />

        <label className="field">
          <span>Bio</span>
          <textarea value={bio} onChange={(event) => onBio(event.target.value)} maxLength={500} />
          <small className="hint">{bio.length}/500</small>
        </label>

        <p className="hint">Signed in as {user.email}</p>
      </div>

      <div className="buttonRow">
        <button type="button" onClick={() => void save()} disabled={busy === 'profile'}>
          <User size={16} />
          {busy === 'profile' ? 'Saving…' : 'Save profile'}
        </button>
      </div>
    </Panel>
  );
}

export function AvatarUploader({
  user,
  onAvatarUrl,
  onError,
}: {
  user: { displayName: string; avatarUrl?: string | null };
  onAvatarUrl: (value: string | null) => void;
  onError: (message: string) => void;
}) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [working, setWorking] = useState(false);
  const [editorSource, setEditorSource] = useState('');

  async function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onError('Please choose an image file.');
      return;
    }
    try {
      setEditorSource(await readImageFile(file));
      onError('');
    } catch (err) {
      onError(String(err).replace(/^Error:\s*/, ''));
    }
  }

  async function applyCrop(crop: ImageCrop) {
    setWorking(true);
    try {
      onAvatarUrl(await cropImageDataUrl(editorSource, crop, 256, 256, 0.85));
      setEditorSource('');
      onError('');
    } catch (err) {
      onError(String(err).replace(/^Error:\s*/, ''));
    } finally {
      setWorking(false);
    }
  }

  return (
    <div className="avatarUploader">
      <Avatar user={user} size={72} />
      <div className="avatarUploaderActions">
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          onChange={(event) => void handleFile(event)}
          hidden
        />
        <button
          type="button"
          className="secondaryButton"
          onClick={() => inputRef.current?.click()}
          disabled={working}
        >
          <Image size={16} />
          {working ? 'Processing…' : user.avatarUrl ? 'Change photo' : 'Upload photo'}
        </button>
        {user.avatarUrl && (
          <button type="button" className="secondaryButton" onClick={() => onAvatarUrl(null)}>
            Remove
          </button>
        )}
        <small className="hint">Square crop, resized to 256px. Remember to save.</small>
      </div>
      {editorSource && (
        <ImageCropDialog
          source={editorSource}
          aspectRatio={1}
          title="Crop profile photo"
          roundPreview
          busy={working}
          onCancel={() => setEditorSource('')}
          onApply={applyCrop}
        />
      )}
    </div>
  );
}

export function ProfileBackgroundUploader({
  imageUrl,
  onImageUrl,
  onError,
}: {
  imageUrl: string | null;
  onImageUrl: (value: string | null) => Promise<void>;
  onError: (message: string) => void;
}) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [working, setWorking] = useState(false);
  const [editorSource, setEditorSource] = useState('');

  async function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onError('Please choose an image file.');
      return;
    }
    try {
      setEditorSource(await readImageFile(file));
      onError('');
    } catch (err) {
      onError(String(err).replace(/^Error:\s*/, ''));
    }
  }

  async function applyCrop(crop: ImageCrop) {
    setWorking(true);
    try {
      await onImageUrl(await cropImageDataUrl(editorSource, crop, 1000, 500, 0.78));
      setEditorSource('');
      onError('');
    } catch (err) {
      onError(String(err).replace(/^Error:\s*/, ''));
    } finally {
      setWorking(false);
    }
  }

  return (
    <div className="profileBackgroundUploader">
      <strong>Profile background</strong>
      <div
        className={imageUrl ? 'profileBackgroundPreview hasImage' : 'profileBackgroundPreview'}
        style={imageUrl ? { backgroundImage: `url(${JSON.stringify(imageUrl)})` } : undefined}
        role="img"
        aria-label={imageUrl ? 'Current profile background' : 'Default profile background'}
      />
      <div className="avatarUploaderActions">
        <input ref={inputRef} type="file" accept="image/*" onChange={(event) => void handleFile(event)} hidden />
        <button type="button" className="secondaryButton" onClick={() => inputRef.current?.click()} disabled={working}>
          <Image size={16} />
          {working ? 'Processing…' : imageUrl ? 'Change background' : 'Upload background'}
        </button>
        {imageUrl && (
          <button type="button" className="secondaryButton" onClick={() => void onImageUrl(null)} disabled={working}>
            Remove
          </button>
        )}
        <small className="hint">Wide crop, resized for the profile header. Background changes save automatically.</small>
      </div>
      {editorSource && (
        <ImageCropDialog
          source={editorSource}
          aspectRatio={2}
          title="Crop profile background"
          busy={working}
          onCancel={() => setEditorSource('')}
          onApply={applyCrop}
        />
      )}
    </div>
  );
}

export function AccountSettings({
  user,
  token,
  busy,
  onChangePassword,
  onLogout,
}: {
  user: AuthUser;
  token: string;
  busy: string;
  onChangePassword: (currentPassword: string, newPassword: string) => Promise<{ verificationUrl?: string; error?: string }>;
  onLogout: () => void;
}) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [verificationUrl, setVerificationUrl] = useState('');
  const [accountBusy, setAccountBusy] = useState<'export' | 'delete' | ''>('');
  const [accountMessage, setAccountMessage] = useState('');
  const [accountMessageIsError, setAccountMessageIsError] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteConfirmation, setDeleteConfirmation] = useState('');

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError('');
    setDone(false);
    if (!currentPassword) return setError('Enter your current password.');
    if (!isStrongPassword(newPassword)) return setError(PASSWORD_HELP_TEXT);
    if (newPassword !== confirmPassword) return setError('New passwords do not match.');
    const result = await onChangePassword(currentPassword, newPassword);
    if (result.error) {
      setError(result.error);
      return;
    }
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setVerificationUrl(result.verificationUrl ?? '');
    setDone(true);
  }

  async function exportAccount() {
    setAccountBusy('export');
    setAccountMessage('');
    setAccountMessageIsError(false);
    try {
      const response = await fetch(`${API_BASE}/api/users/me/export`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) {
        const body = await response.json().catch(() => ({})) as { error?: string };
        throw new Error(body.error ?? 'Could not export your account data.');
      }
      const blobUrl = URL.createObjectURL(await response.blob());
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = `lesola-account-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(blobUrl);
      setAccountMessage('Your account export has been downloaded.');
    } catch (exportError) {
      setAccountMessageIsError(true);
      setAccountMessage(String(exportError).replace(/^Error:\s*/, ''));
    } finally {
      setAccountBusy('');
    }
  }

  async function deleteAccount() {
    if (deleteConfirmation !== 'DELETE') {
      setAccountMessageIsError(true);
      setAccountMessage('Type DELETE to confirm account deletion.');
      return;
    }
    if (!deletePassword) {
      setAccountMessageIsError(true);
      setAccountMessage('Enter your current password.');
      return;
    }
    if (!window.confirm('Permanently delete your LESOLA account and personal activity? This cannot be undone.')) return;

    setAccountBusy('delete');
    setAccountMessage('');
    setAccountMessageIsError(false);
    try {
      const response = await fetch(`${API_BASE}/api/users/me`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ password: deletePassword }),
      });
      if (!response.ok) {
        const body = await response.json().catch(() => ({})) as { error?: string };
        throw new Error(body.error ?? 'Could not delete your account.');
      }
      onLogout();
    } catch (deleteError) {
      setAccountMessageIsError(true);
      setAccountMessage(String(deleteError).replace(/^Error:\s*/, ''));
    } finally {
      setAccountBusy('');
    }
  }

  return (
    <>
      <Panel title="Change password" icon={<ShieldCheck size={18} />}>
        <form className="settingsFormGrid" onSubmit={submit} noValidate>
          {error && <p className="authError" role="alert">{error}</p>}
          {done && <p className="authSuccess" role="status">Check your email to confirm the password change.</p>}
          {verificationUrl && <p className="devHint">Dev mode — verify with: <a href={verificationUrl}>{verificationUrl}</a></p>}

          <label className="field">
            <span>Current password</span>
            <input
              type={show ? 'text' : 'password'}
              autoComplete="current-password"
              value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)}
            />
          </label>
          <label className="field">
            <span>New password</span>
            <input
              type={show ? 'text' : 'password'}
              autoComplete="new-password"
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
              placeholder="8+ characters, upper/lowercase, number, symbol"
            />
          </label>
          <label className="field">
            <span>Confirm new password</span>
            <input
              type={show ? 'text' : 'password'}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
            />
          </label>
          <label className="checkboxRow">
            <input type="checkbox" checked={show} onChange={(event) => setShow(event.target.checked)} />
            <span>Show passwords</span>
          </label>
          <div className="buttonRow">
            <button type="submit" disabled={busy === 'password'}>
              {busy === 'password' ? 'Updating…' : 'Update password'}
            </button>
          </div>
        </form>
      </Panel>

      <Panel title="Account" icon={<User size={18} />}>
        <p className="hint">Signed in as {user.email}</p>
        {accountMessage && <p className={accountMessageIsError ? 'authError' : 'authSuccess'} role={accountMessageIsError ? 'alert' : 'status'}>{accountMessage}</p>}
        <div className="buttonRow">
          <button className="secondaryButton" type="button" onClick={() => void exportAccount()} disabled={Boolean(accountBusy)}>
            {accountBusy === 'export' ? 'Preparing export…' : 'Download my data'}
          </button>
        </div>
        <div className="dangerZone">
          <h3>Delete account</h3>
          <p className="hint">This permanently removes your profile, ratings, reviews, lists, posts, replies, and notifications. Submitted catalog items remain anonymously attributed.</p>
          <div className="settingsFormGrid">
            <label className="field">
              <span>Current password</span>
              <input type="password" autoComplete="current-password" value={deletePassword} onChange={(event) => setDeletePassword(event.target.value)} />
            </label>
            <label className="field">
              <span>Type DELETE to confirm</span>
              <input value={deleteConfirmation} onChange={(event) => setDeleteConfirmation(event.target.value)} />
            </label>
            <div className="buttonRow">
              <button className="dangerButton" type="button" onClick={() => void deleteAccount()} disabled={Boolean(accountBusy)}>
                {accountBusy === 'delete' ? 'Deleting…' : 'Delete my account'}
              </button>
            </div>
          </div>
        </div>
      </Panel>
    </>
  );
}

export function PrivacySettings({
  user,
  busy,
  onSaveProfile,
}: {
  user: AuthUser;
  busy: string;
  onSaveProfile: (patch?: SaveProfilePatch) => Promise<string | null>;
}) {
  const [message, setMessage] = useState('');

  async function updatePrivacy(isPrivate: boolean) {
    setMessage('');
    const error = await onSaveProfile({ isProfilePrivate: isPrivate });
    setMessage(error ?? (isPrivate ? 'Your profile is now private.' : 'Your profile is now public.'));
  }

  return (
    <Panel title="Privacy" icon={<Eye size={18} />}>
      <p>{user.isProfilePrivate
        ? 'Your profile page is private. Other users can only see your name and avatar there; contributions remain visible where you posted them.'
        : 'Your profile, public lists, shelf, ratings, and reviews are visible to other users.'}</p>
      <div className="toggleList">
        <ToggleRow
          label="Make profile private"
          description="Hide profile-page details and activity. Published reviews, posts, and replies remain visible where posted."
          checked={user.isProfilePrivate}
          disabled={busy === 'profile'}
          onChange={(value) => void updatePrivacy(value)}
        />
      </div>
      {message && <p className={message.startsWith('Your profile') ? 'hint' : 'authError'} role="status">{message}</p>}
      <p className="hint">Profiles are public by default. Changes save automatically.</p>
    </Panel>
  );
}

export function NotificationSettings({ token }: { token: string }) {
  const [preferences, setPreferences] = useState<NotificationPreferences | null>(null);
  const [message, setMessage] = useState('');
  const [busyKey, setBusyKey] = useState<keyof NotificationPreferences | ''>('');

  useEffect(() => {
    authenticatedApi<{ preferences: NotificationPreferences }>(token, '/api/notifications/preferences')
      .then((data) => setPreferences(data.preferences))
      .catch((error) => setMessage(String(error)));
  }, [token]);

  async function updatePreference(key: keyof NotificationPreferences, value: boolean) {
    if (!preferences) return;
    const previous = preferences;
    setPreferences({ ...preferences, [key]: value });
    setBusyKey(key);
    setMessage('');
    try {
      const data = await authenticatedApi<{ preferences: NotificationPreferences }>(token, '/api/notifications/preferences', {
        method: 'PATCH',
        body: JSON.stringify({ [key]: value }),
      });
      setPreferences(data.preferences);
    } catch (error) {
      setPreferences(previous);
      setMessage(String(error));
    } finally {
      setBusyKey('');
    }
  }

  return (
    <Panel title="Notification preferences" icon={<Bell size={18} />}>
      {message && <p className="authError" role="alert">{message}</p>}
      {!preferences ? <p className="muted">Loading preferences…</p> : (
        <div className="toggleList">
          <ToggleRow label="Review likes" description="When someone likes one of your reviews." checked={preferences.notifyReviewLikes} disabled={busyKey === 'notifyReviewLikes'} onChange={(value) => void updatePreference('notifyReviewLikes', value)} />
          <ToggleRow label="Thread replies" description="When someone replies to a thread you started." checked={preferences.notifyThreadReplies} disabled={busyKey === 'notifyThreadReplies'} onChange={(value) => void updatePreference('notifyThreadReplies', value)} />
          <ToggleRow label="New articles" description="When LESOLA publishes a new culture article." checked={preferences.notifyNewArticles} disabled={busyKey === 'notifyNewArticles'} onChange={(value) => void updatePreference('notifyNewArticles', value)} />
        </div>
      )}
      <p className="hint">Changes save automatically.</p>
    </Panel>
  );
}

function ToggleRow({
  label,
  description,
  checked,
  disabled,
  onChange,
}: {
  label: string;
  description: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <label className="toggleRow">
      <div>
        <strong>{label}</strong>
        <small className="hint">{description}</small>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        className={checked ? 'switch on' : 'switch'}
        disabled={disabled}
        onClick={() => onChange(!checked)}
      >
        <span className="switchKnob" />
      </button>
    </label>
  );
}
