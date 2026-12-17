import { memo, useEffect, useRef } from 'react';
import type { DeckSlide } from '@shared/types';
import { ScaledCanvas, SlideFace } from '@/components/SlideCanvas';
import { cn } from '@/lib/utils';
import { useOperatorStore } from '@/store/operatorStore';

const Thumbnail = memo(function Thumbnail({
  slide,
  index,
  isCurrent,
  isNext,
  onSelect,
}: {
  slide: DeckSlide;
  index: number;
  isCurrent: boolean;
  isNext: boolean;
  onSelect(index: number): void;
}) {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (isCurrent) ref.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [isCurrent]);

  return (
    <button
      ref={ref}
      onClick={() => onSelect(index)}
      className={cn(
        'group flex flex-col gap-1 rounded-md p-1 text-left transition-colors',
        isCurrent ? 'bg-live/20 ring-2 ring-live' : isNext ? 'ring-1 ring-cue/60' : 'hover:bg-accent',
      )}
      data-testid="slide-thumb"
      data-index={index}
      aria-current={isCurrent ? 'true' : undefined}
    >
      <ScaledCanvas className="pointer-events-none aspect-video w-full rounded-sm">
        <SlideFace slide={slide} />
      </ScaledCanvas>
      <div className="flex items-center gap-1.5 px-0.5 text-[11px]">
        <span className="text-muted-foreground tabular-nums">{index + 1}</span>
        <span className="truncate">{slide.label ?? slide.title.split('\n')[0]}</span>
      </div>
    </button>
  );
});

export function SlideGrid() {
  const deck = useOperatorStore((s) => s.deck);
  const currentIndex = useOperatorStore((s) => s.state?.currentIndex ?? -1);
  const command = useOperatorStore((s) => s.command);
  const select = useRef((index: number) => void command({ type: 'goTo', index }));
  select.current = (index: number) => void command({ type: 'goTo', index });

  if (!deck) {
    return <div className="flex flex-1 items-center justify-center text-sm text-muted-foreground">Choose a service to begin.</div>;
  }

  return (
    <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3" data-testid="slide-grid">
      {deck.items.map((item) => (
        <section key={item.id} className="mb-4">
          <h3 className="mb-2 text-xs font-semibold text-muted-foreground">{item.title}</h3>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(168px,1fr))] gap-2">
            {deck.slides.slice(item.firstSlideIndex, item.firstSlideIndex + item.slideCount).map((slide, offset) => {
              const index = item.firstSlideIndex + offset;
              return (
                <Thumbnail
                  key={slide.id + index}
                  slide={slide}
                  index={index}
                  isCurrent={index === currentIndex}
                  isNext={index === currentIndex + 1}
                  onSelect={(i) => select.current(i)}
                />
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
