import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link } from 'react-router-dom';
import {
  UtensilsCrossed,
  BedDouble,
  Building2,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ArrowLeft,
  Eye,
  EyeOff,
} from 'lucide-react';
import { toast } from 'sonner';
import { onboardingService } from '../../services/onboardingService.js';
import { getErrorMessage } from '../../services/api.js';

const schema = z
  .object({
    ownerFullName: z.string().trim().min(2, 'Owner full name is required'),
    businessName: z.string().trim().min(2, 'Business name is required'),
    businessType: z.enum(['RESTAURANT', 'HOTEL', 'BOTH']),
    businessEmail: z.string().trim().email('Enter a valid business email'),
    phone: z.string().trim().min(7, 'Enter a valid phone number'),
    address: z.string().trim().min(5, 'Enter your business address'),
    password: z.string().min(8, 'Password must be at least 8 characters'),
    confirmPassword: z.string().min(1, 'Please confirm your password'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

const BUSINESS_TYPES = [
  { value: 'RESTAURANT', label: 'Restaurant', icon: UtensilsCrossed, desc: 'Dining, tables, menu & KOT' },
  { value: 'HOTEL', label: 'Hotel / Lodging', icon: BedDouble, desc: 'Rooms, bookings & stays' },
  { value: 'BOTH', label: 'Both', icon: Building2, desc: 'Full restaurant + lodging' },
];

export function RegisterBusiness() {
  const [serverError, setServerError] = useState('');
  const [registered, setRegistered] = useState(null);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      ownerFullName: '',
      businessName: '',
      businessType: 'BOTH',
      businessEmail: '',
      phone: '',
      address: '',
      password: '',
      confirmPassword: '',
    },
  });

  const selectedType = watch('businessType');

  const onSubmit = async (values) => {
    setServerError('');
    try {
      const res = await onboardingService.registerBusiness(values);
      setRegistered(res.data);
      toast.success('Business registered successfully!');
    } catch (error) {
      setServerError(getErrorMessage(error, 'Could not complete registration.'));
    }
  };

  if (registered) {
    return (
      <main className="min-h-screen bg-ivory flex items-center justify-center p-6">
        <div className="sd-card w-full max-w-lg p-8 text-center space-y-5">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-sage-soft text-sage">
            <CheckCircle2 className="h-7 w-7" />
          </div>
          <div>
            <h1 className="font-display text-3xl text-espresso">Registration Submitted</h1>
            <p className="mt-2 text-sm text-espresso-muted leading-relaxed">
              <strong>{registered.organization?.name}</strong> has been registered for{' '}
              <strong>{registered.owner?.fullName}</strong>.
            </p>
          </div>
          <div className="sd-panel p-4 text-left text-xs space-y-2 text-espresso-muted">
            <p>
              <strong className="text-espresso">1. Verify your email:</strong> We sent a verification
              link to <strong className="text-espresso">{registered.owner?.email}</strong>.
            </p>
            <p>
              <strong className="text-espresso">2. Pending approval:</strong> Your business status
              is currently <strong>PENDING</strong>. Once approved by a StayDine Platform Admin,
              your workspace will be activated automatically.
            </p>
          </div>
          <Link to="/login" className="sd-btn-primary w-full py-3">
            Proceed to Sign In
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-ivory py-10 px-4 sm:px-6">
      <div className="mx-auto max-w-2xl space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-espresso text-ivory">
              <UtensilsCrossed className="h-5 w-5" />
            </div>
            <div>
              <p className="font-display text-2xl leading-none text-espresso">StayDine</p>
              <p className="text-xs text-espresso-muted">Multi-Tenant Hospitality SaaS</p>
            </div>
          </div>
          <Link
            to="/login"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-espresso-muted hover:text-espresso"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Sign In
          </Link>
        </div>

        <div className="sd-card p-6 sm:p-8">
          <div className="mb-6">
            <h1 className="font-display text-3xl text-espresso">Register Your Business</h1>
            <p className="mt-1 text-sm text-espresso-muted">
              Create your independent StayDine organization with its own branches, staff, menu,
              rooms, and billing.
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
              <label className="mb-2 block text-sm font-medium text-espresso">Business Type</label>
              <div className="grid gap-3 sm:grid-cols-3">
                {BUSINESS_TYPES.map((type) => {
                  const Icon = type.icon;
                  const active = selectedType === type.value;
                  return (
                    <button
                      key={type.value}
                      type="button"
                      onClick={() => setValue('businessType', type.value)}
                      className={`rounded-xl border p-3.5 text-left transition-colors ${
                        active
                          ? 'border-terracotta bg-terracotta-soft/45'
                          : 'border-beige-border bg-white hover:border-terracotta/40'
                      }`}
                    >
                      <Icon
                        className={`h-5 w-5 mb-2 ${
                          active ? 'text-terracotta' : 'text-espresso-muted'
                        }`}
                      />
                      <p className="text-sm font-semibold text-espresso">{type.label}</p>
                      <p className="text-[11px] text-espresso-muted mt-0.5">{type.desc}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-espresso">
                  Owner Full Name
                </label>
                <input
                  type="text"
                  className="sd-input"
                  placeholder="Riya Kapoor"
                  {...register('ownerFullName')}
                />
                {errors.ownerFullName && (
                  <p className="mt-1 text-xs text-status-occupied">{errors.ownerFullName.message}</p>
                )}
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-espresso">
                  Business Name
                </label>
                <input
                  type="text"
                  className="sd-input"
                  placeholder="The Heritage Courtyard"
                  {...register('businessName')}
                />
                {errors.businessName && (
                  <p className="mt-1 text-xs text-status-occupied">{errors.businessName.message}</p>
                )}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-espresso">
                  Business Email
                </label>
                <input
                  type="email"
                  className="sd-input"
                  placeholder="owner@yourbusiness.com"
                  {...register('businessEmail')}
                />
                {errors.businessEmail && (
                  <p className="mt-1 text-xs text-status-occupied">{errors.businessEmail.message}</p>
                )}
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-espresso">
                  Phone Number
                </label>
                <input
                  type="tel"
                  className="sd-input"
                  placeholder="+91-9876543210"
                  {...register('phone')}
                />
                {errors.phone && (
                  <p className="mt-1 text-xs text-status-occupied">{errors.phone.message}</p>
                )}
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-espresso">
                Business Address
              </label>
              <textarea
                rows={2}
                className="sd-input"
                placeholder="Street, city, state, postal code"
                {...register('address')}
              />
              {errors.address && (
                <p className="mt-1 text-xs text-status-occupied">{errors.address.message}</p>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-espresso">Password</label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    className="sd-input pr-10"
                    placeholder="Min 8 characters"
                    {...register('password')}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-espresso-muted transition-colors hover:text-espresso"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {errors.password && (
                  <p className="mt-1 text-xs text-status-occupied">{errors.password.message}</p>
                )}
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-espresso">
                  Confirm Password
                </label>
                <div className="relative">
                  <input
                    type={showConfirmPassword ? 'text' : 'password'}
                    className="sd-input pr-10"
                    placeholder="Repeat password"
                    {...register('confirmPassword')}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((prev) => !prev)}
                    aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-espresso-muted transition-colors hover:text-espresso"
                  >
                    {showConfirmPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
                {errors.confirmPassword && (
                  <p className="mt-1 text-xs text-status-occupied">
                    {errors.confirmPassword.message}
                  </p>
                )}
              </div>
            </div>

            <button type="submit" disabled={isSubmitting} className="sd-btn-primary w-full py-3">
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Creating Organization...
                </>
              ) : (
                'Register Your Business'
              )}
            </button>
          </form>

          <p className="mt-5 text-center text-xs text-espresso-muted">
            Already have an account?{' '}
            <Link to="/login" className="font-semibold text-terracotta hover:underline">
              Sign In
            </Link>
          </p>
        </div>
      </div>
    </main>
  );
}

export default RegisterBusiness;
