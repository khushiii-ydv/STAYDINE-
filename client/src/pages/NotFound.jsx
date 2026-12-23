import { Link } from 'react-router-dom';
import { ArrowLeft, Compass } from 'lucide-react';

export function NotFound() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-ivory p-6">
      <div className="sd-card w-full max-w-md p-8 text-center">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-beige/70 text-espresso">
          <Compass className="h-6 w-6" />
        </div>
        <p className="text-xs font-semibold uppercase tracking-wider text-terracotta mb-1">404</p>
        <h1 className="font-display text-3xl text-espresso mb-2">Page not found</h1>
        <p className="text-sm text-espresso-muted mb-6">
          The StayDine route you requested does not exist or has been moved.
        </p>
        <Link to="/dashboard" className="sd-btn-primary">
          <ArrowLeft className="h-4 w-4" />
          Go to Dashboard
        </Link>
      </div>
    </main>
  );
}

export default NotFound;
