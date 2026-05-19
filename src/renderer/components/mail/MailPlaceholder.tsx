import { Mail } from 'lucide-react';

export function MailPlaceholder() {
  return (
    <div className="flex flex-col items-center justify-center h-full text-[var(--color-text-muted)] gap-3">
      <Mail size={48} />
      <p className="text-sm">Email client coming in Phase 2</p>
    </div>
  );
}
