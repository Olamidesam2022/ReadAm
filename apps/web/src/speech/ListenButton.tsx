import { Square, Volume2 } from 'lucide-react';
import { Button } from '../components/Button';
import { useI18n } from '../lib/i18n';
import { useSpeech, type SpeechBlock } from './SpeechProvider';

interface ListenButtonProps {
  sourceId: string;
  title?: string;
  label?: string;
  blocks: readonly SpeechBlock[];
  variant?: 'secondary' | 'ghost';
  disabled?: boolean;
  className?: string;
  main?: boolean;
}

export function ListenButton({ sourceId, title, label, blocks, variant = 'ghost', disabled, className, main }: ListenButtonProps) {
  const { t } = useI18n();
  const speech = useSpeech();
  if (!speech.supported) return null;
  const active = speech.sourceId === sourceId && speech.status !== 'finished';
  return (
    <Button
      variant={variant}
      disabled={disabled}
      className={className}
      data-listen-all={main ? '' : undefined}
      icon={active ? <Square aria-hidden="true" className="size-4" /> : <Volume2 aria-hidden="true" className="size-5" />}
      aria-label={title ? (active ? t.speech.stopReading(title) : t.speech.listenTo(title)) : undefined}
      onClick={() => (active ? speech.stop() : speech.play(sourceId, blocks))}
    >
      {active ? t.speech.stop : (label ?? t.speech.listen)}
    </Button>
  );
}
