import { useEffect, useState } from 'react';
import { CheckCircle2, AlertCircle, UtensilsCrossed, BedDouble, Database } from 'lucide-react';
import api from './services/api.js';

function App() {
  const [health, setHealth] = useState({ status: 'checking', database: 'unknown', message: '' });

  useEffect(() => {
    let active = true;
    api
      .get('/health')
      .then((res) => {
        if (!active) return;
        const dbState = res.data?.data?.database || 'unknown';
        setHealth({
          status: 'online',
          database: dbState,
          message: res.data?.message || 'StayDine API is running',
        });
      })
      .catch(() => {
        if (!active) return;
        setHealth({
          status: 'offline',
          database: 'unreachable',
          message: 'Backend API is not running yet.',
        });
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <main className="min-h-screen bg-ivory flex items-center justify-center p-6">
      <div className="sd-card w-full max-w-2xl p-8 md:p-10">
        <div className="flex items-center gap-3 mb-6">
          <div className="h-12 w-12 rounded-2xl bg-espresso text-ivory flex items-center justify-center shadow-soft">
            <UtensilsCrossed className="h-6 w-6" />
          </div>
          <div>
            <h1 className="font-display text-3xl tracking-tight text-espresso">StayDine</h1>
            <p className="text-sm text-espresso-muted">Restaurant &amp; Lodging Management System</p>
          </div>
        </div>

        <div className="sd-panel p-5 mb-6">
          <p className="text-xs font-semibold uppercase tracking-wider text-terracotta mb-1">
            Phase 1 Foundation
          </p>
          <p className="text-sm text-espresso leading-relaxed">
            Project structure, Express API skeleton, Warm Ivory + Terracotta design system, and
            PostgreSQL/Prisma data layer have been configured. Authentication and modules begin in
            Phase 2.
          </p>
        </div>

        <div className="grid sm:grid-cols-2 gap-4 mb-6">
          <div className="rounded-xl border border-beige-border bg-ivory-soft p-4 flex items-start gap-3">
            <Database className="h-5 w-5 text-terracotta mt-0.5 shrink-0" />
            <div>
              <p className="text-sm font-semibold text-espresso">API &amp; Database Health</p>
              <div className="flex items-center gap-1.5 mt-1 text-xs">
                {health.status === 'online' ? (
                  <>
                    <CheckCircle2 className="h-4 w-4 text-sage" />
                    <span className="text-sage font-medium">
                      API Online · DB: {health.database}
                    </span>
                  </>
                ) : health.status === 'checking' ? (
                  <span className="text-espresso-muted">Checking backend connection...</span>
                ) : (
                  <>
                    <AlertCircle className="h-4 w-4 text-status-occupied" />
                    <span className="text-status-occupied">{health.message}</span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-beige-border bg-ivory-soft p-4 flex items-start gap-3">
            <BedDouble className="h-5 w-5 text-sage mt-0.5 shrink-0" />
            <div>
              <p className="text-sm font-semibold text-espresso">Theme Palette Ready</p>
              <div className="flex items-center gap-2 mt-2">
                <span className="h-5 w-5 rounded-full bg-ivory border border-beige-border" title="Warm Ivory" />
                <span className="h-5 w-5 rounded-full bg-terracotta" title="Terracotta" />
                <span className="h-5 w-5 rounded-full bg-espresso" title="Espresso Brown" />
                <span className="h-5 w-5 rounded-full bg-beige border border-beige-border" title="Warm Beige" />
                <span className="h-5 w-5 rounded-full bg-sage" title="Sage Green" />
              </div>
            </div>
          </div>
        </div>

        <p className="text-xs text-espresso-light">
          Next up: Phase 2 — Staff authentication, JWT HTTP-only cookies, RBAC, and Dashboard layout.
        </p>
      </div>
    </main>
  );
}

export default App;
