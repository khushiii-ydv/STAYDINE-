import { Loader2 } from 'lucide-react';

export function Loader({ label = 'Loading StayDine...', fullScreen = false }) {
  const content = (
    <div className="flex flex-col items-center justify-center gap-3 py-10">
      <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-beige/70 text-terracotta">
        <Loader2 className="h-5 w-5 animate-spin" />
      </div>
      <p className="text-sm font-medium text-espresso-muted">{label}</p>
    </div>
  );

  if (fullScreen) {
    return (
      <div className="min-h-screen w-full bg-ivory flex items-center justify-center">
        {content}
      </div>
    );
  }

  return content;
}

export default Loader;
