import type { PresentationSnapshot } from '@shared/types';
import { LogoFace, ScaledCanvas, SlideFace, slideCaption } from '@/components/SlideCanvas';
import { Badge } from '@/components/ui/badge';
import { useOperatorStore } from '@/store/operatorStore';

/** What the audience currently sees, honouring black / clear / logo. */
function ProgramFace({ state }: { state: PresentationSnapshot }) {
  if (state.mode === 'black') return <div className="h-full w-full bg-black" />;
  if (state.mode === 'logo') return <LogoFace logo={state.logo} />;
  return <SlideFace slide={state.current} showText={state.mode !== 'clear'} />;
}

export function PreviewArea() {
  const state = useOperatorStore((s) => s.state);
  if (!state) return null;

  return (
    <div className="flex shrink-0 gap-4 border-b p-4">
      <figure className="flex min-w-0 flex-[1.7] flex-col gap-2">
        <figcaption className="flex items-center gap-2 text-xs">
          <Badge variant="live">Program</Badge>
          <span className="truncate text-muted-foreground" data-testid="current-caption">
            {slideCaption(state.current)}
          </span>
        </figcaption>
        <ScaledCanvas className="aspect-video w-full rounded-md ring-2 ring-live/80" >
          <ProgramFace state={state} />
        </ScaledCanvas>
      </figure>
      <figure className="flex min-w-0 flex-1 flex-col gap-2">
        <figcaption className="flex items-center gap-2 text-xs">
          <Badge variant="cue">Next</Badge>
          <span className="truncate text-muted-foreground" data-testid="next-caption">
            {state.next ? slideCaption(state.next) : 'End of service'}
          </span>
        </figcaption>
        <ScaledCanvas className="aspect-video w-full rounded-md ring-1 ring-cue/50">
          <SlideFace slide={state.next} />
        </ScaledCanvas>
        {state.current?.notes && (
          <div className="rounded-md bg-muted px-3 py-2 text-xs leading-relaxed text-muted-foreground">
            <span className="font-semibold text-foreground/80">Notes: </span>
            {state.current.notes}
          </div>
        )}
      </figure>
    </div>
  );
}
