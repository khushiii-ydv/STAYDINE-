import { useCallback, useEffect, useState } from 'react';
import { Lock, ShieldCheck, MonitorSmartphone, Trash2, LogOut } from 'lucide-react';
import { toast } from 'sonner';
import { useNavigate } from 'react-router-dom';
import { authService } from '../../services/authService.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { getErrorMessage } from '../../services/api.js';
import { formatDateTime } from '../../utils/dateUtils.js';
import { Loader } from '../../components/common/Loader.jsx';

export function SecuritySettings() {
  const { user, refreshUser, logout } = useAuth();
  const navigate = useNavigate();

  const [sessions, setSessions] = useState([]);
  const [loadingSessions, setLoadingSessions] = useState(true);

  const [pwForm, setPwForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [savingPw, setSavingPw] = useState(false);

  const [mfaSetup, setMfaSetup] = useState(null); // { secret, otpAuthUri }
  const [mfaCode, setMfaCode] = useState('');
  const [savingMfa, setSavingMfa] = useState(false);

  const loadSessions = useCallback(async () => {
    setLoadingSessions(true);
    try {
      const data = await authService.getSessions();
      setSessions(data);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not load active sessions'));
    } finally {
      setLoadingSessions(false);
    }
  }, []);

  useEffect(() => {
    loadSessions();
  }, [loadSessions]);

  const handleChangePassword = async (event) => {
    event.preventDefault();
    if (pwForm.newPassword !== pwForm.confirmPassword) {
      toast.error('New passwords do not match.');
      return;
    }
    setSavingPw(true);
    try {
      const res = await authService.changePassword({
        currentPassword: pwForm.currentPassword,
        newPassword: pwForm.newPassword,
      });
      toast.success(res.message || 'Password changed');
      setPwForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      loadSessions();
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not change password'));
    } finally {
      setSavingPw(false);
    }
  };

  const handleStartMfa = async () => {
    setSavingMfa(true);
    try {
      const data = await authService.setupMfa();
      setMfaSetup(data);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not initialize MFA setup'));
    } finally {
      setSavingMfa(false);
    }
  };

  const handleVerifyMfa = async (event) => {
    event.preventDefault();
    setSavingMfa(true);
    try {
      await authService.verifyMfaSetup(mfaCode.trim());
      toast.success('Two-factor authentication enabled');
      setMfaSetup(null);
      setMfaCode('');
      await refreshUser();
      loadSessions();
    } catch (error) {
      toast.error(getErrorMessage(error, 'Invalid authenticator code'));
    } finally {
      setSavingMfa(false);
    }
  };

  const handleRevokeSession = async (sessionId) => {
    try {
      await authService.revokeSession(sessionId);
      toast.success('Session signed out');
      loadSessions();
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not revoke session'));
    }
  };

  const handleLogoutAll = async () => {
    try {
      await authService.logoutAll();
      await logout();
      toast.success('Signed out from all devices');
      navigate('/login', { replace: true });
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to sign out all sessions'));
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h2 className="font-display text-3xl text-espresso">Account Security</h2>
        <p className="mt-1 text-sm text-espresso-muted">
          Manage your password, two-factor authentication (TOTP), and active device sessions.
        </p>
      </div>

      {/* Change Password */}
      <form onSubmit={handleChangePassword} className="sd-card p-6 space-y-4">
        <div className="flex items-center gap-2.5 border-b border-beige-border pb-3">
          <Lock className="h-5 w-5 text-terracotta" />
          <h3 className="text-base font-semibold text-espresso">Change Password</h3>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-espresso">
              Current Password
            </label>
            <input
              type="password"
              required
              value={pwForm.currentPassword}
              onChange={(e) => setPwForm((p) => ({ ...p, currentPassword: e.target.value }))}
              className="sd-input"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-espresso">New Password</label>
            <input
              type="password"
              minLength={8}
              required
              value={pwForm.newPassword}
              onChange={(e) => setPwForm((p) => ({ ...p, newPassword: e.target.value }))}
              className="sd-input"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-espresso">
              Confirm New Password
            </label>
            <input
              type="password"
              minLength={8}
              required
              value={pwForm.confirmPassword}
              onChange={(e) => setPwForm((p) => ({ ...p, confirmPassword: e.target.value }))}
              className="sd-input"
            />
          </div>
        </div>
        <div className="flex justify-end">
          <button type="submit" disabled={savingPw} className="sd-btn-primary">
            {savingPw ? 'Updating...' : 'Update Password'}
          </button>
        </div>
      </form>

      {/* Two-Factor Authentication */}
      <section className="sd-card p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-beige-border pb-3">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-5 w-5 text-sage" />
            <h3 className="text-base font-semibold text-espresso">
              Two-Factor Authentication (TOTP)
            </h3>
          </div>
          <span
            className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
              user?.mfaEnabled
                ? 'bg-sage-soft text-sage'
                : 'bg-[#F8EFE0] text-status-cleaning'
            }`}
          >
            {user?.mfaEnabled ? 'Enabled' : 'Not Enabled'}
          </span>
        </div>

        {user?.mfaEnabled ? (
          <p className="text-sm text-espresso-muted">
            Your account is protected with TOTP two-factor authentication.
          </p>
        ) : mfaSetup ? (
          <div className="space-y-4">
            <div className="sd-panel p-4 space-y-2 text-xs">
              <p className="font-semibold text-espresso">
                Add this key to Google Authenticator, Authy, or 1Password:
              </p>
              <p className="font-mono text-sm tracking-wider text-espresso break-all bg-white rounded-lg border border-beige-border px-3 py-2">
                {mfaSetup.secret}
              </p>
              <p className="text-espresso-muted break-all">
                URI: <span className="font-mono">{mfaSetup.otpAuthUri}</span>
              </p>
            </div>
            <form onSubmit={handleVerifyMfa} className="flex flex-wrap items-end gap-3">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-espresso">
                  Enter 6-digit code
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  value={mfaCode}
                  onChange={(e) => setMfaCode(e.target.value.replace(/\D/g, ''))}
                  placeholder="123456"
                  className="sd-input w-44 text-center font-mono tracking-widest"
                />
              </div>
              <button
                type="submit"
                disabled={savingMfa || mfaCode.length !== 6}
                className="sd-btn-primary"
              >
                {savingMfa ? 'Verifying...' : 'Enable MFA'}
              </button>
            </form>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-espresso-muted">
              Protect your account with a time-based 6-digit code (required for Platform Super
              Admin access).
            </p>
            <button
              type="button"
              disabled={savingMfa}
              onClick={handleStartMfa}
              className="sd-btn-primary"
            >
              Set Up Authenticator
            </button>
          </div>
        )}
      </section>

      {/* Active Sessions */}
      <section className="sd-card overflow-hidden">
        <div className="flex items-center justify-between border-b border-beige-border px-6 py-4">
          <div className="flex items-center gap-2.5">
            <MonitorSmartphone className="h-5 w-5 text-terracotta" />
            <h3 className="text-base font-semibold text-espresso">Active Sessions</h3>
          </div>
          <button
            type="button"
            onClick={handleLogoutAll}
            className="sd-btn-secondary py-1.5 px-3 text-xs text-status-cancelled"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out All Devices
          </button>
        </div>

        {loadingSessions ? (
          <Loader label="Loading active sessions..." />
        ) : (
          <div className="divide-y divide-beige-border/70">
            {sessions.map((s) => (
              <div key={s.id} className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 text-xs">
                <div className="min-w-0">
                  <p className="font-semibold text-espresso truncate max-w-md">
                    {s.userAgent || 'Unknown Browser / API Client'}
                    {s.isCurrent && (
                      <span className="ml-2 rounded-full bg-sage-soft px-2 py-0.5 text-[10px] font-medium text-sage">
                        Current
                      </span>
                    )}
                  </p>
                  <p className="mt-0.5 text-espresso-muted">
                    IP: {s.ipAddress || '—'} · Last active: {formatDateTime(s.lastUsedAt)}
                    {s.mfaVerified && ' · MFA Verified'}
                  </p>
                </div>
                {!s.isCurrent && (
                  <button
                    type="button"
                    onClick={() => handleRevokeSession(s.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-beige-border bg-white px-2.5 py-1.5 text-xs font-medium text-status-cancelled hover:bg-[#F5E4E4]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Revoke
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export default SecuritySettings;
