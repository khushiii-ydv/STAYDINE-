import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, MailCheck, UtensilsCrossed } from 'lucide-react';
import { toast } from 'sonner';
import { authService } from '../../services/authService.js';
import { getErrorMessage } from '../../services/api.js';

export function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSubmitting(true);
    try {
      await authService.forgotPassword(email.trim());
      setSubmitted(true);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not process reset request'));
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
          {submitted ? (
            <div className="text-center space-y-4">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-sage-soft text-sage">
                <MailCheck className="h-6 w-6" />
              </div>
              <h1 className="font-display text-2xl text-espresso">Check Your Email</h1>
              <p className="text-sm text-espresso-muted leading-relaxed">
                If an account exists for <strong>{email}</strong>, we sent a password reset link
                that expires in 30 minutes.
              </p>
              <Link to="/login" className="sd-btn-primary w-full">
                Return to Sign In
              </Link>
            </div>
          ) : (
            <>
              <h1 className="font-display text-2xl text-espresso mb-1.5">Forgot Password</h1>
              <p className="text-sm text-espresso-muted mb-6">
                Enter your work email and we will send you a secure reset link.
              </p>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-espresso">
                    Work Email
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@business.com"
                    className="sd-input"
                  />
                </div>
                <button type="submit" disabled={submitting} className="sd-btn-primary w-full">
                  {submitting ? 'Sending...' : 'Send Reset Link'}
                </button>
              </form>
              <Link
                to="/login"
                className="mt-5 inline-flex items-center gap-1.5 text-xs font-medium text-espresso-muted hover:text-espresso"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to Sign In
              </Link>
            </>
          )}
        </div>
      </div>
    </main>
  );
}

export default ForgotPassword;
