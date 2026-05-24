import { type ReactNode } from 'react';

interface Props {
  text: string;
  children: ReactNode;
}

export function Tooltip({ text, children }: Props) {
  return (
    <div className="relative group flex justify-center">
      {children}
      <span className="pointer-events-none absolute left-12 top-1/2 -translate-y-1/2 px-2 py-0.5 text-xs whitespace-nowrap rounded bg-[var(--color-surface)] text-[var(--color-text-primary)] opacity-0 group-hover:opacity-100 transition-opacity z-50">
        {text}
      </span>
    </div>
  );
}
