import type { CSSProperties } from 'react';
import { OUTPUT_ROLE_LABELS, type ScreenMode } from '@shared/types';
import { Badge } from '@/components/ui/badge';
import { useClock } from '@/lib/useClock';
import { cn } from '@/lib/utils';
import { useOperatorStore } from '@/store/operatorStore';

const MODE_LABEL: Record<ScreenMode, string> = { live: 'Live', black: 'Black', clear: 'Text cleared', logo: 'Logo' };

export function TopBar() {
  const state = useOperatorStore((s) => s.state);
  const outputs = useOperatorStore((s) => s.outputs);
  const info = useOperatorStore((s) => s.info);
  const clock = useClock();
  const isMac = info?.platform.startsWith('darwin');
  const mode = state?.mode ?? 'live';

  return (
    <header
      className={cn('flex h-12 shrink-0 items-center gap-4 border-b bg-card px-4', isMac && 'pl-[84px]')}
      style={{ WebkitAppRegion: 'drag' } as CSSProperties}
    >
      <div className="flex items-baseline gap-2">
        <span className="text-sm font-semibold tracking-tight">Calvary Presenter</span>
        {info?.testMode && <Badge variant="muted">Test mode</Badge>}
      </div>
      <div className="h-5 w-px bg-border" />
      <div className="min-w-0 truncate text-sm text-muted-foreground" data-testid="service-name">
        {state?.serviceName ?? 'No service loaded'}
      </div>
      <div className="flex-1" />
      <div className="flex items-center gap-3" style={{ WebkitAppRegion: 'no-drag' } as CSSProperties}>
        {outputs.map(({ config, status }) => (
          <div key={config.role} className="flex items-center gap-1.5 text-xs text-muted-foreground" title={status.message ?? ''}>
            <span
              className={cn(
                'size-2 rounded-full',
                status.state === 'open' && 'bg-ok',
                status.state === 'waiting' && 'bg-cue',
                status.state === 'error' && 'bg-destructive',
                status.state === 'disabled' && 'bg-muted-foreground/30',
              )}
            />
            {OUTPUT_ROLE_LABELS[config.role]}
          </div>
        ))}
      </div>
      <Badge variant={mode === 'live' ? 'live' : 'cue'} className="px-2 py-1 text-[11px]" data-testid="mode-badge">
        {MODE_LABEL[mode]}
      </Badge>
      <div className="w-[88px] text-right font-mono text-sm tabular-nums text-muted-foreground">{clock}</div>
    </header>
  );
}
