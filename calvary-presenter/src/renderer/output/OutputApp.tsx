import { useEffect, useState } from 'react';
import type { OutputConfig, OutputRole, PresentationSnapshot, ScreenMode } from '@shared/types';
import { LogoFace, ScaledCanvas, SlideFace } from '@/components/SlideCanvas';
import { useClock } from '@/lib/useClock';

/**
 * Audience, stage and livestream windows. They hold no state of their own:
 * they render whatever snapshot the main process last sent.
 */
export function OutputApp() {
  const [role, setRole] = useState<OutputRole | null>(null);
  const [config, setConfig] = useState<OutputConfig | null>(null);
  const [state, setState] = useState<PresentationSnapshot | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    document.body.classList.add('output');
    const api = window.calvaryOutput;
    if (!api) {
      setError('Output bridge unavailable');
      return;
    }
    // Subscribe first so no update is missed, then ignore stale snapshots.
    const offState = api.onState((next) =>
      setState((prev) => (prev && prev.revision > next.revision ? prev : next)),
    );
    const offConfig = api.onConfig(setConfig);
    api
      .hello()
      .then((hello) => {
        setRole(hello.role);
        setConfig(hello.config);
        setState((prev) => (prev && prev.revision > hello.state.revision ? prev : hello.state));
      })
      .catch((e: unknown) => setError(String(e)));
    return () => {
      offState();
      offConfig();
    };
  }, []);

  if (error) return <div className="flex h-full items-center justify-center text-sm text-white/40">{error}</div>;
  if (!role || !config || !state) return <div className="h-full bg-black" />;

  return (
    <ScaledCanvas className="h-full w-full bg-black">
      <div className="h-full w-full" data-testid={`output-${role}`} data-mode={state.mode} data-revision={state.revision}>
        {role === 'audience' && <AudienceView state={state} config={config} />}
        {role === 'stage' && <StageView state={state} config={config} />}
        {role === 'livestream' && <LivestreamView state={state} config={config} />}
      </div>
    </ScaledCanvas>
  );
}

/** What a given output should show for the current mode, given its options. */
function effectiveMode(mode: ScreenMode, config: OutputConfig): ScreenMode {
  if (mode === 'black' && !config.options.followBlack) return 'live';
  if (mode === 'logo' && !config.options.followLogo) return 'live';
  return mode;
}

function AudienceView({ state, config }: { state: PresentationSnapshot; config: OutputConfig }) {
  const mode = effectiveMode(state.mode, config);
  if (mode === 'black') return <div className="h-full w-full bg-black" data-testid="black" />;
  if (mode === 'logo') return <LogoFace logo={state.logo} />;
  return <SlideFace slide={state.current} showText={mode !== 'clear'} />;
}

const MODE_BANNER: Record<ScreenMode, string | null> = {
  live: null,
  black: 'AUDIENCE BLACK',
  clear: 'TEXT CLEARED',
  logo: 'LOGO SCREEN',
};

function StageView({ state, config }: { state: PresentationSnapshot; config: OutputConfig }) {
  const clock = useClock();
  const mode = effectiveMode(state.mode, config);
  const { options } = config;
  if (mode === 'black') return <div className="h-full w-full bg-black" data-testid="black" />;
  const banner = MODE_BANNER[state.mode];
  const current = state.current;
  // Stage keeps lyrics when the audience text is cleared; the banner says so.
  const showCurrentText = mode === 'live' || mode === 'clear';

  return (
    <div className="flex h-full w-full flex-col bg-black px-[64px] py-[48px] text-white">
      <div className="flex h-[96px] items-center justify-between border-b border-white/15 pb-6">
        <div className="text-[44px] font-semibold text-white/70">
          {current ? current.itemTitle : state.serviceName}
          {current?.label && <span className="ml-6 text-white/40">{current.label}</span>}
        </div>
        <div className="flex items-center gap-10">
          {banner && (
            <div className="rounded-lg bg-red-600 px-6 py-2 text-[40px] font-bold tracking-wider" data-testid="stage-banner">
              {banner}
            </div>
          )}
          {options.showClock && <div className="font-mono text-[64px] font-semibold tabular-nums">{clock}</div>}
        </div>
      </div>
      <div className="flex min-h-0 flex-1 gap-[56px] pt-10">
        <div className="flex min-w-0 flex-[2] flex-col justify-center">
          {mode === 'logo' ? (
            <div className="text-[80px] font-semibold text-white/50">{state.logo.churchName}</div>
          ) : current && showCurrentText ? (
            <>
              <div
                className="font-semibold whitespace-pre-line"
                style={{ fontSize: Math.min(96, Math.max(56, 5200 / Math.sqrt(current.title.length + 40))), lineHeight: 1.15 }}
                data-testid="stage-current"
              >
                {current.title}
              </div>
              {current.subtitle && <div className="mt-8 text-[44px] text-white/70">{current.subtitle}</div>}
              {current.scriptureReference && (
                <div className="mt-8 text-[40px] font-semibold text-amber-300">{current.scriptureReference}</div>
              )}
            </>
          ) : (
            <div className="text-[64px] text-white/30">{current ? '' : 'No slide'}</div>
          )}
        </div>
        {options.showNext && (
          <div className="flex min-w-0 flex-1 flex-col border-l border-white/15 pl-[56px]">
            <div className="text-[34px] font-bold tracking-[0.2em] text-amber-300">NEXT</div>
            {state.next ? (
              <>
                <div className="mt-3 text-[30px] text-white/50">
                  {state.next.itemTitle}
                  {state.next.label ? ` · ${state.next.label}` : ''}
                </div>
                <div className="mt-6 text-[44px] leading-tight whitespace-pre-line text-white/80" data-testid="stage-next">
                  {state.next.title}
                </div>
              </>
            ) : (
              <div className="mt-6 text-[44px] text-white/40">End of service</div>
            )}
          </div>
        )}
      </div>
      {options.showNotes && current?.notes && (
        <div className="mt-6 rounded-xl bg-white/10 px-8 py-5 text-[38px] text-amber-100" data-testid="stage-notes">
          {current.notes}
        </div>
      )}
    </div>
  );
}

const LIVESTREAM_BG = { chromaGreen: '#00b140', black: '#000000' } as const;

function LivestreamView({ state, config }: { state: PresentationSnapshot; config: OutputConfig }) {
  const mode = effectiveMode(state.mode, config);
  const { layout, background } = config.options;
  const slide = state.current;
  const bg = background === 'slide' ? (slide?.backgroundColor ?? '#000000') : LIVESTREAM_BG[background];

  if (layout === 'fullSlide') {
    if (mode === 'black') return <div className="h-full w-full bg-black" data-testid="black" />;
    if (mode === 'logo') return <LogoFace logo={state.logo} />;
    return <SlideFace slide={slide} showText={mode !== 'clear'} />;
  }

  // Lower third over a keyable background. Black keeps the key colour but hides
  // the graphic, so the stream shows the camera only.
  const showGraphic = mode === 'live' && slide;
  return (
    <div className="relative h-full w-full" style={{ background: bg }} data-testid="livestream-bg">
      {mode === 'logo' && (
        <div className="absolute right-[80px] bottom-[80px] rounded-xl bg-black/70 px-10 py-6 text-[48px] font-semibold text-white">
          {state.logo.churchName}
        </div>
      )}
      {showGraphic && (
        <div className="absolute right-[120px] bottom-[90px] left-[120px] rounded-2xl bg-[#0b1220]/90 px-[56px] py-[36px] text-white shadow-2xl">
          <div className="text-[52px] leading-tight font-semibold" data-testid="livestream-text">
            {slide.title.replace(/\n/g, ' ')}
          </div>
          {(slide.scriptureReference || slide.subtitle) && (
            <div className="mt-4 text-[34px] tracking-wide text-amber-300">{slide.scriptureReference ?? slide.subtitle}</div>
          )}
        </div>
      )}
    </div>
  );
}

export function IdentifyView() {
  const params = new URLSearchParams(window.location.search);
  return (
    <div className="flex h-full flex-col items-center justify-center border-4 border-primary bg-[#0b0f17] text-white">
      <div className="text-[120px] leading-none font-bold">{params.get('number')}</div>
      <div className="mt-3 max-w-[360px] truncate text-base text-white/70">{params.get('label')}</div>
    </div>
  );
}
