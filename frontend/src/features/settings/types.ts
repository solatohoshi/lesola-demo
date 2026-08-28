export type SettingsSection = 'profile' | 'account' | 'privacy' | 'notifications';
export type AuthMode = 'login' | 'register' | 'forgot';
export type SaveProfilePatch = Partial<{
  displayName: string;
  bio: string;
  avatarUrl: string | null;
  profileBackgroundUrl: string | null;
  interests: string[];
  isProfilePrivate: boolean;
}>;
export type RegistrationResult = {
  status?: 'verification_sent' | 'verification_required';
  verificationUrl?: string;
  message?: string;
  emailDeliveryFailed?: boolean;
  error?: string;
};
