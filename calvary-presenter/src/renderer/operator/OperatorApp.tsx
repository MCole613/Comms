import { useEffect } from 'react';
import { commandForKey } from '@shared/keymap';
import { useOperatorStore } from '@/store/operatorStore';
import { OutputPanel } from './OutputPanel';
import { PreviewArea } from './PreviewArea';
import { ServiceSidebar } from './ServiceSidebar';
import { SlideGrid } from './SlideGrid';
import { TopBar } from './TopBar';
import { TransportBar } from './TransportBar';
import { X } from 'lucide-react';

function isEditable(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target.isContentEditable ||
    ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) ||
    target.getAttribute('role') === 'combobox' ||
    target.getAttribute('role') === 'option'
  );
}

export function OperatorApp() {
  const status = useOperatorStore((s) => s.status);
  const error = useOperatorStore((s) => s.error);
  const notice = useOperatorStore((s) => s.notice);
  const dismissNotice = useOperatorStore((s) => s.dismissNotice);
  const init = useOperatorStore((s) => s.init);
  const command = useOperatorStore((s) => s.command);

  useEffect(() => init(), [init]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.repeat && event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
      if (isEditable(event.target)) return;
      const cmd = commandForKey(event.key, { meta: event.metaKey, control: event.ctrlKey, alt: event.altKey });
      if (!cmd) return;
      event.preventDefault();
      void command(cmd);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [command]);

  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(dismissNotice, 6000);
    return () => clearTimeout(id);
  }, [notice, dismissNotice]);

  if (status === 'error') {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2 text-sm">
        <div className="font-semibold">The operator console could not start.</div>
        <div className="text-muted-foreground">{error}</div>
      </div>
    );
  }
  if (status === 'loading') {
    return <div className="flex h-full items-center justify-center text-sm text-muted-foreground">Loading…</div>;
  }

  return (
    <div className="flex h-full flex-col" data-testid="operator">
      <TopBar />
      <div className="flex min-h-0 flex-1">
        <ServiceSidebar />
        <main className="flex min-w-0 flex-1 flex-col border-x bg-[oklch(0.13_0.008_255)]">
          <PreviewArea />
          <SlideGrid />
        </main>
        <OutputPanel />
      </div>
      <TransportBar />
      {notice && (
        <div
          role="alert"
          className="fixed right-4 bottom-20 z-50 flex max-w-sm items-start gap-3 rounded-lg border border-destructive/40 bg-popover px-4 py-3 text-sm shadow-xl"
        >
          <span className="flex-1">{notice}</span>
          <button onClick={dismissNotice} className="text-muted-foreground hover:text-foreground" aria-label="Dismiss">
            <X className="size-4" />
          </button>
        </div>
      )}
    </div>
  );
}
