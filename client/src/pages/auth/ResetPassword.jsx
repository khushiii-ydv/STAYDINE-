import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, AlertCircle, UtensilsCrossed } from 'lucide-react';
import { toast } from 'sonner';
import { authService } from '../../services/authService.js';
import { getErrorMessage } from '../../services/api.js';

export function ResetPassword() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setSubmitting(true);
    try {
      await authService.resetPassword({ token, newPassword });
      setDone(true);
      toast.success('Password updated successfully');
    } catch (err) {
      setError(getErrorMessage(err, 'Could not reset password.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen bg-ivory flex items-center justify-center p-6">
      <div className="w-full max-w-md space-y-6">
        <div className="flex items-center justify-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-espresso text-ivory">
            <UtensilsCrossed className="h-5 w-5" />
          </div>
          <p className="font-display text-2xl text-espresso">StayDine</p>
        </div>

        <div className="sd-card p-8">
          {!token ? (
            <div className="text-center space-y-4">
              <AlertCircle className="mx-auto h-10 w-10 text-status-occupied" />
              <h1 className="font-display text-2xl text-espresso">Invalid Reset Link</h1>
              <p className="text-sm text-espresso-muted">
                No reset token was provided. Request a new link to continue.
              </p>
              <Link to="/forgot-password" className="sd-btn-primary w-full">
                Request New Link
              </Link>
            </div>
          ) : done ? (
            <div className="text-center space-y-4">
              <CheckCircle2 className="mx-auto h-10 w-10 text-sage" />
              <h1 className="font-display text-2xl text-espresso">Password Reset</h1>
              <p className="text-sm text-espresso-muted">
                Your password has been updated and all previous sessions were signed out.
              </p>
              <Link to="/login" className="sd-btn-primary w-full">
                Sign In Now
              </Link>
            </div>
          ) : (
            <>
              <h1 className="font-display text-2xl text-espresso mb-1.5">Set New Password</h1>
              <p className="text-sm text-espresso-muted mb-6">
                Choose a strong password of at least 8 characters.
              </p>
              {error && (
                <div className="mb-4 rounded-xl border border-status-cancelled/25 bg-[#F5E4E4] px-3.5 py-2.5 text-sm text-status-cancelled">
                  {error}
                </div>
              )}
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-espresso">
                    New Password
                  </label>
                  <input
                    type="password"
                    minLength={8}
                    required
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="sd-input"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-espresso">
                    Confirm Password
                  </label>
                  <input
                    type="password"
                    minLength={8}
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="sd-input"
                  />
                </div>
                <button type="submit" disabled={submitting} className="sd-btn-primary w-full">
                  {submitting ? 'Updating...' : 'Reset Password'}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </main>
  );
}

export default ResetPassword;
