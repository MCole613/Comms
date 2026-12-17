import { ChevronLeft, ChevronRight, CircleOff, Eraser, Radio, Sparkles } from 'lucide-react';
import { hintFor } from '@shared/keymap';
import type { PresentationCommand } from '@shared/schemas';
import type { ScreenMode } from '@shared/types';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useOperatorStore } from '@/store/operatorStore';

function Kbd({ children }: { children: string }) {
  return <kbd className="rounded border border-border bg-muted px-1 font-sans text-[10px] text-muted-foreground">{children}</kbd>;
}

function ModeButton({
  mode,
  active,
  label,
  icon: Icon,
}: {
  mode: Exclude<ScreenMode, 'live'>;
  active: boolean;
  label: string;
  icon: typeof Eraser;
}) {
  const command = useOperatorStore((s) => s.command);
  const cmd: PresentationCommand = { type: 'toggleMode', mode };
  return (
    <Button
      variant="secondary"
      className={cn('h-11 min-w-[104px] flex-col gap-0.5', active && 'bg-cue text-black hover:bg-cue/90')}
      onClick={() => void command(cmd)}
      aria-pressed={active}
      data-testid={`mode-${mode}`}
    >
      <span className="flex items-center gap-1.5">
        <Icon />
        {label}
      </span>
      <Kbd>{hintFor(cmd)}</Kbd>
    </Button>
  );
}

export function TransportBar() {
  const state = useOperatorStore((s) => s.state);
  const command = useOperatorStore((s) => s.command);
  const mode = state?.mode ?? 'live';
  const index = state?.currentIndex ?? -1;
  const count = state?.slideCount ?? 0;

  return (
    <footer className="flex h-16 shrink-0 items-center gap-3 border-t bg-card px-4">
      <Button
        variant="secondary"
        className="h-11 w-28"
        disabled={index <= 0}
        onClick={() => void command({ type: 'previous' })}
        data-testid="previous"
      >
        <ChevronLeft /> Previous
      </Button>
      <Button
        className="h-11 w-36 text-base"
        disabled={index < 0 || index >= count - 1}
        onClick={() => void command({ type: 'next' })}
        data-testid="next"
      >
        Next <ChevronRight />
      </Button>
      <div className="ml-2 font-mono text-sm tabular-nums text-muted-foreground" data-testid="slide-counter">
        {index >= 0 ? `${index + 1} / ${count}` : `– / ${count}`}
      </div>
      <div className="flex-1" />
      <ModeButton mode="black" active={mode === 'black'} label="Black" icon={CircleOff} />
      <ModeButton mode="clear" active={mode === 'clear'} label="Clear" icon={Eraser} />
      <ModeButton mode="logo" active={mode === 'logo'} label="Logo" icon={Sparkles} />
      <Button
        variant={mode === 'live' ? 'secondary' : 'destructive'}
        className="h-11 min-w-[104px] flex-col gap-0.5"
        disabled={mode === 'live'}
        onClick={() => void command({ type: 'setMode', mode: 'live' })}
        data-testid="mode-live"
      >
        <span className="flex items-center gap-1.5">
          <Radio /> Go live
        </span>
        <Kbd>Esc</Kbd>
      </Button>
    </footer>
  );
}
