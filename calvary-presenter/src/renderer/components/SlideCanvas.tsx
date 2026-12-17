import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import type { DeckSlide, LogoSettings, SlideContent } from '@shared/types';
import { cn } from '@/lib/utils';

/** Every slide is laid out on a fixed 1920×1080 canvas and scaled to fit. */
export const CANVAS_WIDTH = 1920;
export const CANVAS_HEIGHT = 1080;

export function ScaledCanvas({ children, className }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => {
      const { width, height } = el.getBoundingClientRect();
      setScale(Math.min(width / CANVAS_WIDTH, height / CANVAS_HEIGHT));
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={ref} className={cn('relative overflow-hidden', className)}>
      <div
        className="absolute top-1/2 left-1/2 origin-center"
        style={{
          width: CANVAS_WIDTH,
          height: CANVAS_HEIGHT,
          transform: `translate(-50%, -50%) scale(${scale})`,
          visibility: scale > 0 ? 'visible' : 'hidden',
        }}
      >
        {children}
      </div>
    </div>
  );
}

/** Picks a title size that keeps long lyric or scripture blocks on screen. */
export function titleSize(title: string): number {
  const lines = title.split('\n');
  const longest = Math.max(...lines.map((l) => l.length));
  const total = title.length;
  if (total > 220 || longest > 90) return 54;
  if (total > 140 || lines.length >= 4) return 64;
  if (total > 70) return 78;
  if (total > 32) return 96;
  return 120;
}

export function SlideFace({ slide, showText = true }: { slide: SlideContent | null; showText?: boolean }) {
  if (!slide) return <div className="h-full w-full bg-black" />;
  return (
    <div
      className="flex h-full w-full flex-col items-center justify-center px-[140px] text-center text-white"
      style={{
        background: `radial-gradient(ellipse at 50% 40%, color-mix(in oklab, ${slide.backgroundColor} 78%, white 10%) 0%, ${slide.backgroundColor} 55%, color-mix(in oklab, ${slide.backgroundColor} 70%, black) 100%)`,
      }}
      data-testid="slide-face"
    >
      {showText && (
        <>
          <div
            className="font-display font-semibold whitespace-pre-line"
            style={{ fontSize: titleSize(slide.title), lineHeight: 1.18, textShadow: '0 4px 24px rgba(0,0,0,0.35)' }}
            data-testid="slide-title"
          >
            {slide.title}
          </div>
          {slide.subtitle && (
            <div className="mt-10 max-w-[1500px] text-[46px] leading-snug text-white/80" data-testid="slide-subtitle">
              {slide.subtitle}
            </div>
          )}
          {slide.scriptureReference && (
            <div
              className="mt-14 text-[38px] font-medium tracking-[0.12em] text-white/70 uppercase"
              data-testid="slide-reference"
            >
              {slide.scriptureReference}
            </div>
          )}
        </>
      )}
    </div>
  );
}

export function LogoFace({ logo }: { logo: LogoSettings }) {
  return (
    <div
      className="flex h-full w-full flex-col items-center justify-center text-white"
      style={{ background: logo.backgroundColor }}
      data-testid="logo-face"
    >
      <div className="mb-12 h-[3px] w-[180px] bg-white/40" />
      <div className="font-display text-[150px] font-bold tracking-tight">{logo.churchName}</div>
      {logo.tagline && <div className="mt-6 text-[48px] font-light tracking-[0.2em] text-white/70 uppercase">{logo.tagline}</div>}
      <div className="mt-12 h-[3px] w-[180px] bg-white/40" />
    </div>
  );
}

/** Small preview label used in the operator console. */
export function slideCaption(slide: DeckSlide | null): string {
  if (!slide) return '—';
  return slide.label ? `${slide.itemTitle} · ${slide.label}` : slide.itemTitle;
}
