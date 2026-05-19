import { Search } from 'lucide-react';

export function SearchPlaceholder() {
  return (
    <div className="flex flex-col items-center justify-center h-full text-[var(--color-text-muted)] gap-3">
      <Search size={48} />
      <p className="text-sm">Unified search coming in Phase 5</p>
    </div>
  );
}
