import { FileText, ImageIcon } from 'lucide-react';
import { useState } from 'react';
import type { PreparedFile } from '../lib/files';
import { cn } from '../lib/cn';

export function FileThumb({ file, size = 'md' }: { file: PreparedFile; size?: 'md' | 'lg' }) {
  const [broken, setBroken] = useState(false);
  const box = size === 'lg' ? 'size-16' : 'size-12';

  if (file.previewUrl && !broken) {
    return (
      <img
        src={file.previewUrl}
        alt=""
        onError={() => setBroken(true)}
        className={cn(box, 'shrink-0 rounded border border-line bg-sand object-cover')}
      />
    );
  }
  const Icon = file.kind === 'pdf' ? FileText : ImageIcon;
  return (
    <span className={cn(box, 'inline-flex shrink-0 items-center justify-center rounded border border-line bg-sand text-primary')}>
      <Icon aria-hidden="true" className="size-6" />
    </span>
  );
}
