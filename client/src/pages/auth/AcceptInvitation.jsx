import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, AlertCircle, Loader2, UtensilsCrossed } from 'lucide-react';
import { toast } from 'sonner';
import { staffService } from '../../services/staffService.js';
import { getErrorMessage } from '../../services/api.js';

export function AcceptInvitation() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';

  const [preview, setPreview] = useState(null);
  const [loading, setLoading] = useState(Boolean(token));
  const [error, setError] = useState(token ? '' : 'Missing invitation token.');

  const [fullName, setFullName] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [accepted, setAccepted] = useState(null);

  useEffect(() => {
    if (!token) return;
    let active = true;
    staffService
      .previewInvitation(token)
      .then((data) => {
        if (!active) return;
        setPreview(data);
        setFullName(data.fullName || '');
      })
      .catch((err) => {
        if (!active) return;
        setError(getErrorMessage(err, 'This invitation link is invalid or expired.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token]);

  const handleAccept = async (event) => {
    event.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const res = await staffService.acceptInvitation({
        token,
        fullName: fullName.trim() || undefined,
        password,
      });
      setAccepted(res.data);
      toast.success(res.message || 'Invitation accepted!');
    } catch (err) {
      setError(getErrorMessage(err, 'Could not accept invitation.'));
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

        <div className="sd-card p-8 space-y-5">
          {loading ? (
            <div className="py-8 text-center">
              <Loader2 className="mx-auto h-8 w-8 animate-spin text-terracotta" />
              <p className="mt-2 text-sm text-espresso-muted">Checking invitation...</p>
            </div>
          ) : accepted ? (
            <div className="text-center space-y-4">
              <CheckCircle2 className="mx-auto h-12 w-12 text-sage" />
              <h1 className="font-display text-2xl text-espresso">Welcome to StayDine</h1>
              <p className="text-sm text-espresso-muted">
                You joined <strong>{accepted.organizationName}</strong> as{' '}
                <strong>{accepted.roleName}</strong>.
              </p>
              <Link to="/login" className="sd-btn-primary w-full">
                Sign In to Workspace
              </Link>
            </div>
          ) : !preview ? (
            <div className="text-center space-y-4">
              <AlertCircle className="mx-auto h-10 w-10 text-status-occupied" />
              <h1 className="font-display text-2xl text-espresso">Invitation Unavailable</h1>
              <p className="text-sm text-espresso-muted">{error}</p>
              <Link to="/login" className="sd-btn-secondary w-full">
                Go to Sign In
              </Link>
            </div>
          ) : (
            <>
              <div>
                <h1 className="font-display text-2xl text-espresso">Join {preview.organization?.name}</h1>
                <p className="mt-1 text-sm text-espresso-muted">
                  Invited as <strong>{preview.role?.name}</strong> ({preview.email})
                </p>
              </div>

              {error && (
                <div className="rounded-xl border border-status-cancelled/25 bg-[#F5E4E4] px-3.5 py-2.5 text-sm text-status-cancelled">
                  {error}
                </div>
              )}

              <form onSubmit={handleAccept} className="space-y-4">
                {!preview.existingAccount && (
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-espresso">
                      Full Name
                    </label>
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="sd-input"
                    />
                  </div>
                )}

                <div>
                  <label className="mb-1.5 block text-sm font-medium text-espresso">
                    {preview.existingAccount ? 'Enter Your Existing Password to Link' : 'Create Password'}
                  </label>
                  <input
                    type="password"
                    required
                    minLength={preview.existingAccount ? 1 : 8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={preview.existingAccount ? 'Your current StayDine password' : 'Min 8 characters'}
                    className="sd-input"
                  />
                </div>

                <button type="submit" disabled={submitting} className="sd-btn-primary w-full py-3">
                  {submitting ? 'Joining...' : 'Accept Invitation'}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </main>
  );
}

export default AcceptInvitation;
