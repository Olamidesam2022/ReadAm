import { cn } from '../lib/cn';

export function SkeletonLine({ className }: { className?: string }) {
  return <span aria-hidden="true" className={cn('skeleton block h-4', className)} />;
}

export function SkeletonText({ lines = 3 }: { lines?: number }) {
  return (
    <span className="block space-y-2" aria-hidden="true">
      {Array.from({ length: lines }, (_, i) => (
        <SkeletonLine key={i} className={i === lines - 1 ? 'w-2/3' : 'w-full'} />
      ))}
    </span>
  );
}

export function FlagCardSkeleton() {
  return (
    <div className="card p-4 sm:p-5" aria-hidden="true">
      <SkeletonLine className="h-6 w-24 rounded-full" />
      <SkeletonLine className="mt-4 h-5 w-3/4" />
      <SkeletonLine className="mt-3 w-full" />
      <SkeletonLine className="mt-4 h-14 w-full" />
    </div>
  );
}
