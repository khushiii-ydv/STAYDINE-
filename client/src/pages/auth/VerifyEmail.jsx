import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, AlertCircle, Loader2, UtensilsCrossed } from 'lucide-react';
import { authService } from '../../services/authService.js';
import { getErrorMessage } from '../../services/api.js';

export function VerifyEmail() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';
  const [status, setStatus] = useState(token ? 'verifying' : 'error');
  const [message, setMessage] = useState(
    token ? 'Verifying your email address...' : 'Missing verification token.'
  );

  useEffect(() => {
    if (!token) return;
    let active = true;
    authService
      .verifyEmail(token)
      .then((res) => {
        if (!active) return;
        setStatus('success');
        setMessage(res.message || 'Email verified successfully.');
      })
      .catch((error) => {
        if (!active) return;
        setStatus('error');
        setMessage(getErrorMessage(error, 'This verification link is invalid or expired.'));
      });
    return () => {
      active = false;
    };
  }, [token]);

  return (
    <main className="min-h-screen bg-ivory flex items-center justify-center p-6">
      <div className="w-full max-w-md space-y-6">
        <div className="flex items-center justify-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-espresso text-ivory">
            <UtensilsCrossed className="h-5 w-5" />
          </div>
          <p className="font-display text-2xl text-espresso">StayDine</p>
        </div>

        <div className="sd-card p-8 text-center space-y-4">
          {status === 'verifying' && (
            <Loader2 className="mx-auto h-10 w-10 animate-spin text-terracotta" />
          )}
          {status === 'success' && (
            <CheckCircle2 className="mx-auto h-10 w-10 text-sage" />
          )}
          {status === 'error' && (
            <AlertCircle className="mx-auto h-10 w-10 text-status-occupied" />
          )}
          <h1 className="font-display text-2xl text-espresso">
            {status === 'verifying'
              ? 'Verifying Email'
              : status === 'success'
              ? 'Email Verified'
              : 'Verification Failed'}
          </h1>
          <p className="text-sm text-espresso-muted">{message}</p>
          {status !== 'verifying' && (
            <Link to="/login" className="sd-btn-primary w-full">
              Go to Sign In
            </Link>
          )}
        </div>
      </div>
    </main>
  );
}

export default VerifyEmail;
