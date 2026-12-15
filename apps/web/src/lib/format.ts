import type { Strings } from './i18n';

export function formatBytes(bytes: number, t: Strings): string {
  if (bytes < 1024) return `${bytes} ${t.fileSize.bytes}`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} ${t.fileSize.kb}`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} ${t.fileSize.mb}`;
}

export function formatCountdown(totalSeconds: number): string {
  const s = Math.max(0, Math.ceil(totalSeconds));
  const minutes = Math.floor(s / 60);
  const seconds = s % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}
