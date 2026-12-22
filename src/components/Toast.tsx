import { CheckCircle2, AlertCircle } from 'lucide-react';

interface ToastProps {
  message: string | null;
  variant?: 'default' | 'error';
}

export function Toast({ message, variant = 'default' }: ToastProps) {
  if (!message) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed bottom-6 right-6 z-50 flex items-center gap-2.5 px-4 py-3 rounded-xl shadow-lg font-label text-label-lg transition-all duration-200 ${
        variant === 'error'
          ? 'bg-error text-on-error'
          : 'bg-light-primary text-light-on-primary'
      }`}
    >
      {variant === 'error' ? (
        <AlertCircle className="w-5 h-5 shrink-0" aria-hidden="true" />
      ) : (
        <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-400" aria-hidden="true" />
      )}
      <span>{message}</span>
    </div>
  );
}
