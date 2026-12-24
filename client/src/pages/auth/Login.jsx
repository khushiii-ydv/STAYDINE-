import { useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import {
  UtensilsCrossed,
  BedDouble,
  Receipt,
  Eye,
  EyeOff,
  Loader2,
  AlertCircle,
  KeyRound,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../../context/AuthContext.jsx';
import { getErrorMessage } from '../../services/api.js';
import { Loader } from '../../components/common/Loader.jsx';

const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, 'Email address is required')
    .email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || '';

export function Login() {
  const { login, googleLogin, completeMfaChallenge, isAuthenticated, loading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const googleBtnRef = useRef(null);

  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState('');
  const [mfaState, setMfaState] = useState(null); // { mfaChallengeToken, email }
  const [mfaCode, setMfaCode] = useState('');
  const [mfaSubmitting, setMfaSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const redirectAfterLogin = (userObj) => {
    const fallback = userObj?.isPlatformAdmin && !userObj?.role ? '/platform' : '/dashboard';
    const destination = location.state?.from?.pathname || fallback;
    navigate(destination, { replace: true });
  };

  // Optional Google Identity Services button (renders only when VITE_GOOGLE_CLIENT_ID is set)
  useEffect(() => {
    if (!GOOGLE_CLIENT_ID || mfaState || !googleBtnRef.current) return undefined;

    const initGoogleButton = () => {
      if (!window.google?.accounts?.id || !googleBtnRef.current) return;
      window.google.accounts.id.initialize({
        client_id: GOOGLE_CLIENT_ID,
        callback: async (response) => {
          setServerError('');
          try {
            const result = await googleLogin(response.credential);
            if (result.mfaRequired) {
              setMfaState({
                mfaChallengeToken: result.mfaChallengeToken,
                email: result.user?.email || '',
              });
              return;
            }
            toast.success(`Welcome back, ${result.user.fullName}`);
            redirectAfterLogin(result.user);
          } catch (error) {
            setServerError(getErrorMessage(error, 'Google sign-in failed.'));
          }
        },
      });
      googleBtnRef.current.innerHTML = '';
      window.google.accounts.id.renderButton(googleBtnRef.current, {
        theme: 'outline',
        size: 'large',
        width: 360,
        text: 'signin_with',
        shape: 'pill',
      });
    };

    if (window.google?.accounts?.id) {
      initGoogleButton();
      return undefined;
    }

    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = initGoogleButton;
    document.head.appendChild(script);

    return () => {
      script.onload = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mfaState]);

  if (loading) {
    return <Loader fullScreen label="Checking session..." />;
  }

  if (isAuthenticated) {
    const destination = location.state?.from?.pathname || '/dashboard';
    return <Navigate to={destination} replace />;
  }

  const onSubmit = async (values) => {
    setServerError('');
    try {
      const result = await login(values);
      if (result.mfaRequired) {
        setMfaState({
          mfaChallengeToken: result.mfaChallengeToken,
          email: result.user?.email || values.email,
        });
        toast.info('Enter the 6-digit code from your authenticator app.');
        return;
      }
      toast.success(`Welcome back, ${result.user.fullName}`);
      redirectAfterLogin(result.user);
    } catch (error) {
      setServerError(getErrorMessage(error, 'Unable to sign in. Please verify your credentials.'));
    }
  };

  const handleMfaSubmit = async (event) => {
    event.preventDefault();
    if (!mfaState) return;
    setServerError('');
    setMfaSubmitting(true);
    try {
      const result = await completeMfaChallenge({
        mfaChallengeToken: mfaState.mfaChallengeToken,
        code: mfaCode.trim(),
      });
      toast.success(`Welcome back, ${result.user.fullName}`);
      redirectAfterLogin(result.user);
    } catch (error) {
      setServerError(getErrorMessage(error, 'Invalid authenticator code.'));
    } finally {
      setMfaSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-ivory grid lg:grid-cols-12">
      {/* Left Boutique Brand Panel */}
      <div className="hidden lg:flex lg:col-span-5 flex-col justify-between bg-espresso p-10 text-ivory">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-terracotta text-ivory shadow-soft">
            <UtensilsCrossed className="h-5 w-5" />
          </div>
          <div>
            <p className="font-display text-2xl leading-none tracking-tight">StayDine</p>
            <p className="mt-1 text-xs uppercase tracking-widest text-ivory/60">
              Restaurant &amp; Lodging
            </p>
          </div>
        </div>

        <div className="my-auto py-12">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-terracotta mb-4">
            Unified Hospitality Operations
          </p>
          <h2 className="font-display text-4xl leading-tight text-ivory mb-5">
            Warm service, orchestrated from one calm workspace.
          </h2>
          <p className="text-sm text-ivory/75 leading-relaxed max-w-md mb-8">
            Manage dining tables, kitchen tickets, hotel rooms, guest bookings, room service, and
            consolidated billing seamlessly across your team.
          </p>

          <div className="space-y-4">
            <div className="flex items-center gap-3 rounded-xl bg-ivory/5 border border-ivory/10 px-4 py-3">
              <UtensilsCrossed className="h-5 w-5 text-terracotta shrink-0" />
              <div>
                <p className="text-sm font-medium text-ivory">Restaurant &amp; Kitchen Sync</p>
                <p className="text-xs text-ivory/60">Floor maps, table orders, and real-time KOTs</p>
              </div>
            </div>
            <div className="flex items-center gap-3 rounded-xl bg-ivory/5 border border-ivory/10 px-4 py-3">
              <BedDouble className="h-5 w-5 text-terracotta shrink-0" />
              <div>
                <p className="text-sm font-medium text-ivory">Lodging &amp; Room Service</p>
                <p className="text-xs text-ivory/60">Conflict-free bookings linked to active stays</p>
              </div>
            </div>
            <div className="flex items-center gap-3 rounded-xl bg-ivory/5 border border-ivory/10 px-4 py-3">
              <Receipt className="h-5 w-5 text-terracotta shrink-0" />
              <div>
                <p className="text-sm font-medium text-ivory">Accurate Consolidated Billing</p>
                <p className="text-xs text-ivory/60">Separate revenue tracking with PDF invoices</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Right Sign-In Form */}
      <main className="lg:col-span-7 flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md">
          {/* Mobile Brand Header */}
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-espresso text-ivory">
              <UtensilsCrossed className="h-5 w-5" />
            </div>
            <div>
              <p className="font-display text-2xl leading-none text-espresso">StayDine</p>
              <p className="text-xs text-espresso-muted">Restaurant &amp; Lodging Management</p>
            </div>
          </div>

          <div className="sd-card p-7 sm:p-9">
            {mfaState ? (
              <div>
                <div className="mb-6">
                  <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-terracotta-soft text-terracotta">
                    <KeyRound className="h-5 w-5" />
                  </div>
                  <h1 className="font-display text-3xl text-espresso mb-1.5">Verify MFA Code</h1>
                  <p className="text-sm text-espresso-muted">
                    Enter the 6-digit authenticator code for <strong>{mfaState.email}</strong>.
                  </p>
                </div>

                {serverError && (
                  <div
                    role="alert"
                    className="mb-5 flex items-start gap-2.5 rounded-xl border border-status-cancelled/25 bg-[#F5E4E4] px-3.5 py-3 text-sm text-status-cancelled"
                  >
                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                    <span>{serverError}</span>
                  </div>
                )}

                <form onSubmit={handleMfaSubmit} className="space-y-5">
                  <div>
                    <label
                      htmlFor="mfa-code"
                      className="mb-1.5 block text-sm font-medium text-espresso"
                    >
                      Authenticator Code
                    </label>
                    <input
                      id="mfa-code"
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      required
                      value={mfaCode}
                      onChange={(e) => setMfaCode(e.target.value.replace(/\D/g, ''))}
                      placeholder="123456"
                      className="sd-input text-center font-mono text-lg tracking-[0.35em]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={mfaSubmitting || mfaCode.length !== 6}
                    className="sd-btn-primary w-full py-3"
                  >
                    {mfaSubmitting ? 'Verifying...' : 'Verify & Sign In'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMfaState(null);
                      setMfaCode('');
                      setServerError('');
                    }}
                    className="sd-btn-secondary w-full"
                  >
                    Back to Sign In
                  </button>
                </form>
              </div>
            ) : (
              <>
                <div className="mb-7">
                  <h1 className="font-display text-3xl text-espresso mb-1.5">Staff Sign In</h1>
                  <p className="text-sm text-espresso-muted">
                    Enter your StayDine credentials to access your dashboard.
                  </p>
                </div>

                {serverError && (
                  <div
                    role="alert"
                    className="mb-5 flex items-start gap-2.5 rounded-xl border border-status-cancelled/25 bg-[#F5E4E4] px-3.5 py-3 text-sm text-status-cancelled"
                  >
                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                    <span>{serverError}</span>
                  </div>
                )}

                <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
                  <div>
                    <label
                      htmlFor="email"
                      className="mb-1.5 block text-sm font-medium text-espresso"
                    >
                      Work Email
                    </label>
                    <input
                      id="email"
                      type="email"
                      autoComplete="email"
                      placeholder="name@staydine.local"
                      className="sd-input"
                      aria-invalid={Boolean(errors.email)}
                      {...register('email')}
                    />
                    {errors.email && (
                      <p className="mt-1.5 text-xs font-medium text-status-occupied">
                        {errors.email.message}
                      </p>
                    )}
                  </div>

                  <div>
                    <div className="mb-1.5 flex items-center justify-between">
                      <label htmlFor="password" className="text-sm font-medium text-espresso">
                        Password
                      </label>
                      <Link
                        to="/forgot-password"
                        className="text-xs font-medium text-terracotta hover:underline"
                      >
                        Forgot password?
                      </Link>
                    </div>
                    <div className="relative">
                      <input
                        id="password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="current-password"
                        placeholder="Enter your password"
                        className="sd-input pr-11"
                        aria-invalid={Boolean(errors.password)}
                        {...register('password')}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-espresso-light hover:text-espresso"
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                    {errors.password && (
                      <p className="mt-1.5 text-xs font-medium text-status-occupied">
                        {errors.password.message}
                      </p>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="sd-btn-primary w-full py-3"
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Signing in...
                      </>
                    ) : (
                      'Sign In to Workspace'
                    )}
                  </button>
                </form>

                {GOOGLE_CLIENT_ID && (
                  <div className="mt-5 space-y-4">
                    <div className="flex items-center gap-3 text-xs text-espresso-light">
                      <span className="h-px flex-1 bg-beige-border" />
                      <span>OR</span>
                      <span className="h-px flex-1 bg-beige-border" />
                    </div>
                    <div ref={googleBtnRef} className="flex justify-center" />
                  </div>
                )}

                <p className="mt-6 text-center text-xs text-espresso-muted">
                  New hotel or restaurant?{' '}
                  <Link
                    to="/register-business"
                    className="font-semibold text-terracotta hover:underline"
                  >
                    Register Your Business
                  </Link>
                </p>
              </>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}

export default Login;
