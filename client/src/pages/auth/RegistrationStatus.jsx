import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Clock,
  CheckCircle2,
  XCircle,
  Ban,
  RefreshCw,
  LogOut,
  MailWarning,
  UtensilsCrossed,
} from 'lucide-react';
import { toast } from 'sonner';
import { onboardingService } from '../../services/onboardingService.js';
import { authService } from '../../services/authService.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { getErrorMessage } from '../../services/api.js';
import { Loader } from '../../components/common/Loader.jsx';
import { StatusBadge } from '../../components/common/StatusBadge.jsx';

const STATUS_META = {
  PENDING: {
    icon: Clock,
    color: 'bg-[#F8EFE0] text-status-cleaning',
    title: 'Registration Pending Approval',
    description:
      'Your business registration is under review by the StayDine Platform Admin team. You will receive access to your dashboard as soon as it is approved.',
  },
  APPROVED: {
    icon: CheckCircle2,
    color: 'bg-sage-soft text-sage',
    title: 'Business Approved',
    description: 'Your organization is active and ready for operations.',
  },
  REJECTED: {
    icon: XCircle,
    color: 'bg-[#F5E4E4] text-status-cancelled',
    title: 'Registration Rejected',
    description:
      'Your registration could not be approved at this time. Please review the reason below or contact StayDine support.',
  },
  SUSPENDED: {
    icon: Ban,
    color: 'bg-[#F5E4E4] text-status-cancelled',
    title: 'Organization Suspended',
    description:
      'Access to this organization is currently suspended. Protected operations are paused until reactivated by a Platform Admin.',
  },
};

export function RegistrationStatus() {
  const { user, logout, refreshUser } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [resending, setResending] = useState(false);

  const loadStatus = useCallback(async () => {
    setLoading(true);
    try {
      const result = await onboardingService.getRegistrationStatus();
      setData(result);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not fetch registration status'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  const handleResend = async () => {
    if (!user?.email) return;
    setResending(true);
    try {
      await authService.resendVerification(user.email);
      toast.success('Verification email sent if still required.');
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not resend verification email'));
    } finally {
      setResending(false);
    }
  };

  const handleRefresh = async () => {
    await refreshUser();
    await loadStatus();
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  if (loading) return <Loader fullScreen label="Checking organization status..." />;

  const org = data?.currentOrganization;
  const meta = STATUS_META[org?.status] || STATUS_META.PENDING;
  const Icon = meta.icon;

  return (
    <main className="min-h-screen bg-ivory flex items-center justify-center p-6">
      <div className="w-full max-w-xl space-y-6">
        <div className="flex items-center justify-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-espresso text-ivory">
            <UtensilsCrossed className="h-5 w-5" />
          </div>
          <p className="font-display text-2xl text-espresso">StayDine</p>
        </div>

        <div className="sd-card p-8 space-y-5">
          {!org ? (
            <div className="text-center space-y-4">
              <h1 className="font-display text-2xl text-espresso">No Organization Assigned</h1>
              <p className="text-sm text-espresso-muted">
                Your account is signed in, but it does not belong to any organization yet. Register
                your business or accept a staff invitation.
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                <Link to="/register-business" className="sd-btn-primary">
                  Register Your Business
                </Link>
                <button type="button" onClick={handleLogout} className="sd-btn-secondary">
                  <LogOut className="h-4 w-4" />
                  Sign Out
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className={`flex h-12 w-12 items-center justify-center rounded-2xl ${meta.color}`}>
                    <Icon className="h-6 w-6" />
                  </div>
                  <div>
                    <h1 className="font-display text-2xl text-espresso">{meta.title}</h1>
                    <p className="text-xs text-espresso-muted">{org.name} · {org.businessType}</p>
                  </div>
                </div>
                <StatusBadge status={org.status} />
              </div>

              <p className="text-sm text-espresso-muted leading-relaxed">{meta.description}</p>

              {org.status === 'REJECTED' && org.rejectionReason && (
                <div className="rounded-xl border border-status-cancelled/25 bg-[#F5E4E4] p-4 text-xs text-status-cancelled">
                  <strong>Reason:</strong> {org.rejectionReason}
                </div>
              )}

              {org.status === 'SUSPENDED' && org.suspendedReason && (
                <div className="rounded-xl border border-status-cancelled/25 bg-[#F5E4E4] p-4 text-xs text-status-cancelled">
                  <strong>Reason:</strong> {org.suspendedReason}
                </div>
              )}

              {!user?.emailVerified && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-status-cleaning/30 bg-[#FBF4E7] p-4 text-xs text-espresso">
                  <div className="flex items-center gap-2">
                    <MailWarning className="h-4 w-4 text-status-cleaning shrink-0" />
                    <span>Your email address ({user?.email}) is not verified yet.</span>
                  </div>
                  <button
                    type="button"
                    disabled={resending}
                    onClick={handleResend}
                    className="font-semibold text-terracotta hover:underline"
                  >
                    {resending ? 'Sending...' : 'Resend Link'}
                  </button>
                </div>
              )}

              <div className="flex flex-wrap justify-between gap-2 pt-3 border-t border-beige-border">
                <button type="button" onClick={handleLogout} className="sd-btn-secondary">
                  <LogOut className="h-4 w-4" />
                  Sign Out
                </button>
                <div className="flex gap-2">
                  <button type="button" onClick={handleRefresh} className="sd-btn-secondary">
                    <RefreshCw className="h-4 w-4" />
                    Refresh Status
                  </button>
                  {org.status === 'APPROVED' && (
                    <Link to="/dashboard" className="sd-btn-primary">
                      Open Dashboard
                    </Link>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </main>
  );
}

export default RegistrationStatus;
