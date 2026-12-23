import { Link } from 'react-router-dom';
import { ArrowLeft, Layers } from 'lucide-react';

export function ModulePlaceholder({ title, phase, description }) {
  return (
    <div className="sd-card mx-auto max-w-2xl p-8 text-center">
      <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-terracotta-soft text-terracotta">
        <Layers className="h-6 w-6" />
      </div>
      <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-terracotta">
        Scheduled for {phase}
      </p>
      <h2 className="font-display text-3xl text-espresso mb-2">{title}</h2>
      <p className="mx-auto max-w-md text-sm text-espresso-muted leading-relaxed mb-6">
        {description}
      </p>
      <Link to="/dashboard" className="sd-btn-secondary">
        <ArrowLeft className="h-4 w-4" />
        Back to Dashboard
      </Link>
    </div>
  );
}

export default ModulePlaceholder;
