import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { updateProfile } from 'firebase/auth';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { X, User as UserIcon, Mail, Shield, Building2, Loader2, CheckCircle2, AlertTriangle } from 'lucide-react';
import { auth, db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { useLang } from '../contexts/LangContext';

interface ProfileModalProps {
  open: boolean;
  onClose: () => void;
}

export default function ProfileModal({ open, onClose }: ProfileModalProps) {
  const { user, currentOrgId, role, refreshUser } = useAuth();
  const { t } = useLang();

  const [displayName, setDisplayName] = useState(user?.displayName ?? '');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; message: string } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setDisplayName(user?.displayName ?? '');
      setFeedback(null);
      // Focus the input on open
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [open, user?.displayName]);

  if (!open) return null;

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;

    const trimmed = displayName.trim();
    if (!trimmed) {
      setFeedback({ kind: 'error', message: t('profile.displayNameRequired') });
      return;
    }
    if (trimmed.length > 60) {
      setFeedback({ kind: 'error', message: t('profile.displayNameTooLong') });
      return;
    }

    setBusy(true);
    setFeedback(null);
    try {
      // 1. Update Firebase Auth profile (this is what shows in the header).
      await updateProfile(user, { displayName: trimmed });

      // 2. Mirror into the org's user doc so audit logs and member listings stay in sync.
      if (currentOrgId) {
        await setDoc(
          doc(db, 'organizations', currentOrgId, 'users', user.uid),
          { displayName: trimmed, updatedAt: serverTimestamp() },
          { merge: true }
        );
      }

      // 3. Push the new value into the AuthContext so the header re-renders.
      await refreshUser();

      setFeedback({ kind: 'success', message: t('profile.savedSuccess') });
      setTimeout(() => {
        setFeedback(null);
        onClose();
      }, 1200);
    } catch (err: any) {
      console.error('ProfileModal save failed:', err);
      setFeedback({ kind: 'error', message: err?.message || t('profile.saveFailed') });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-black/40" onClick={busy ? undefined : onClose} />
      <div className="relative w-full max-w-md mx-4 bg-card border border-border rounded-lg shadow-xl">
        <div className="flex items-center justify-between px-5 py-3 border-b border-border">
          <h2 className="text-base font-semibold inline-flex items-center gap-2">
            <UserIcon className="h-4 w-4 text-primary" /> {t('profile.title')}
          </h2>
          <button
            onClick={onClose}
            disabled={busy}
            className="p-1 rounded hover:bg-muted text-muted-foreground"
            aria-label={t('common.cancel')}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="p-5 space-y-4">
          {feedback && (
            <div
              role="status"
              className={`rounded-md text-sm p-3 flex items-start gap-2 ${
                feedback.kind === 'success'
                  ? 'bg-success/10 border border-success/40 text-success'
                  : 'bg-danger/10 border border-danger/40 text-danger'
              }`}
            >
              {feedback.kind === 'success'
                ? <CheckCircle2 className="h-4 w-4 mt-0.5 flex-shrink-0" />
                : <AlertTriangle className="h-4 w-4 mt-0.5 flex-shrink-0" />}
              <span>{feedback.message}</span>
            </div>
          )}

          <div>
            <label className="block text-sm font-medium mb-1" htmlFor="profile-display-name">
              {t('profile.displayName')}
            </label>
            <input
              id="profile-display-name"
              ref={inputRef}
              type="text"
              required
              maxLength={60}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm focus:ring-2 focus:ring-ring/40 focus:border-primary outline-none"
              placeholder={t('profile.displayNamePlaceholder')}
            />
            <p className="mt-1 text-xs text-muted-foreground">{t('profile.displayNameHint')}</p>
          </div>

          {/* Read-only context fields so the user knows what they are editing */}
          <div className="grid grid-cols-1 gap-2 text-sm bg-muted/40 rounded-md p-3">
            <Row icon={<Mail className="h-3.5 w-3.5" />} label={t('common.email')} value={user?.email ?? '—'} />
            <Row icon={<Shield className="h-3.5 w-3.5" />} label={t('profile.role')} value={role ? t(`role.${role}` as any) || role : '—'} />
            <Row icon={<Building2 className="h-3.5 w-3.5" />} label={t('profile.organization')} value={currentOrgId ?? '—'} />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={busy}
              className="h-9 px-4 rounded-md border border-input text-sm disabled:opacity-50"
            >
              {t('common.cancel')}
            </button>
            <button
              type="submit"
              disabled={busy || displayName.trim() === (user?.displayName ?? '').trim()}
              className="h-9 px-4 rounded-md bg-primary text-primary-foreground text-sm font-medium disabled:opacity-50 inline-flex items-center gap-2"
            >
              {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {busy ? t('profile.saving') : t('common.save')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function Row({ icon, label, value }: { icon: ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-center gap-2 text-xs">
      <span className="text-muted-foreground inline-flex items-center gap-1.5 min-w-[100px]">
        {icon} {label}
      </span>
      <span className="font-medium truncate">{value}</span>
    </div>
  );
}
