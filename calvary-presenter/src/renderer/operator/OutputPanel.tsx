import { useEffect, useState } from 'react';
import { Monitor, ScanEye } from 'lucide-react';
import type { OutputConfigPatch } from '@shared/schemas';
import {
  OUTPUT_ROLE_LABELS,
  type DisplayInfo,
  type LivestreamBackground,
  type LivestreamLayout,
  type LogoSettings,
  type OutputOptions,
  type OutputView,
} from '@shared/types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { cn } from '@/lib/utils';
import { useOperatorStore } from '@/store/operatorStore';

const UNASSIGNED = 'none';

function displayName(d: DisplayInfo): string {
  return `${d.number} · ${d.label} · ${d.pixelWidth}×${d.pixelHeight}`;
}

function Row({ label, children, htmlFor }: { label: string; children: React.ReactNode; htmlFor?: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
    </div>
  );
}

function StatusBadge({ view, displays }: { view: OutputView; displays: DisplayInfo[] }) {
  const { status } = view;
  if (status.state === 'open') {
    const d = displays.find((x) => x.id === status.displayId);
    return <Badge variant="ok">{`On display ${d?.number ?? '?'}${status.fullscreen ? '' : ' · window'}`}</Badge>;
  }
  if (status.state === 'waiting') return <Badge variant="warn">Waiting</Badge>;
  if (status.state === 'error') return <Badge variant="live">Error</Badge>;
  return <Badge variant="muted">Off</Badge>;
}

function OutputCard({ view }: { view: OutputView }) {
  const displays = useOperatorStore((s) => s.displays);
  const updateOutput = useOperatorStore((s) => s.updateOutput);
  const { config, status } = view;
  const role = config.role;
  const id = (name: string) => `${role}-${name}`;
  const update = (patch: OutputConfigPatch) => void updateOutput(role, patch);
  const setOption = <K extends keyof OutputOptions>(key: K, value: OutputOptions[K]) =>
    update({ options: { [key]: value } });

  const assignedMissing =
    config.displayId !== null && !displays.some((d) => d.id === config.displayId) && status.displayId === null;
  const selectValue = config.displayId === null ? UNASSIGNED : String(status.displayId ?? config.displayId);

  return (
    <section className="rounded-lg border bg-background/40 p-3" data-testid={`output-card-${role}`} data-state={status.state}>
      <header className="mb-3 flex items-center gap-2">
        <h3 className="text-sm font-semibold">{OUTPUT_ROLE_LABELS[role]}</h3>
        <StatusBadge view={view} displays={displays} />
        <div className="flex-1" />
        <Switch
          checked={config.enabled}
          onCheckedChange={(enabled) => update({ enabled })}
          aria-label={`${OUTPUT_ROLE_LABELS[role]} output on`}
          data-testid={`toggle-${role}`}
        />
      </header>
      <div className="space-y-2.5">
        <Row label="Display" htmlFor={id('display')}>
          <Select
            value={selectValue}
            onValueChange={(value) => update({ displayId: value === UNASSIGNED ? null : Number(value) })}
          >
            <SelectTrigger id={id('display')} className="w-[190px]" data-testid={`display-select-${role}`}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={UNASSIGNED}>{role === 'livestream' ? 'Main display' : 'Not assigned'}</SelectItem>
              {displays.map((d) => (
                <SelectItem key={d.id} value={String(d.id)} data-testid={`display-option-${d.id}`}>
                  {displayName(d)}
                </SelectItem>
              ))}
              {assignedMissing && (
                <SelectItem value={String(config.displayId)} disabled>
                  {`${config.displayLabel ?? 'Display'} (disconnected)`}
                </SelectItem>
              )}
            </SelectContent>
          </Select>
        </Row>
        <Row label="Full screen" htmlFor={id('fullscreen')}>
          <Switch id={id('fullscreen')} checked={config.fullscreen} onCheckedChange={(fullscreen) => update({ fullscreen })} />
        </Row>

        {role !== 'stage' && (
          <Row label="Follows Logo" htmlFor={id('logo')}>
            <Switch id={id('logo')} checked={config.options.followLogo} onCheckedChange={(v) => setOption('followLogo', v)} />
          </Row>
        )}
        <Row label="Follows Black" htmlFor={id('black')}>
          <Switch id={id('black')} checked={config.options.followBlack} onCheckedChange={(v) => setOption('followBlack', v)} />
        </Row>

        {role === 'stage' && (
          <>
            <Row label="Show next slide" htmlFor={id('next')}>
              <Switch id={id('next')} checked={config.options.showNext} onCheckedChange={(v) => setOption('showNext', v)} />
            </Row>
            <Row label="Show clock" htmlFor={id('clock')}>
              <Switch id={id('clock')} checked={config.options.showClock} onCheckedChange={(v) => setOption('showClock', v)} />
            </Row>
            <Row label="Show notes" htmlFor={id('notes')}>
              <Switch id={id('notes')} checked={config.options.showNotes} onCheckedChange={(v) => setOption('showNotes', v)} />
            </Row>
          </>
        )}

        {role === 'livestream' && (
          <>
            <Row label="Layout">
              <Select value={config.options.layout} onValueChange={(v) => setOption('layout', v as LivestreamLayout)}>
                <SelectTrigger className="w-[150px]" data-testid="livestream-layout">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="lowerThird">Lower third</SelectItem>
                  <SelectItem value="fullSlide">Full slide</SelectItem>
                </SelectContent>
              </Select>
            </Row>
            <Row label="Background">
              <Select value={config.options.background} onValueChange={(v) => setOption('background', v as LivestreamBackground)}>
                <SelectTrigger className="w-[150px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="chromaGreen">Chroma green</SelectItem>
                  <SelectItem value="black">Black</SelectItem>
                  <SelectItem value="slide">Slide colour</SelectItem>
                </SelectContent>
              </Select>
            </Row>
          </>
        )}

        {status.message && (
          <p className={cn('text-[11px] leading-snug', status.state === 'error' ? 'text-destructive' : 'text-cue')} data-testid={`status-${role}`}>
            {status.message}
          </p>
        )}
      </div>
    </section>
  );
}

function LogoForm() {
  const state = useOperatorStore((s) => s.state);
  const saveLogo = useOperatorStore((s) => s.saveLogo);
  const saved = state?.logo;
  const [draft, setDraft] = useState<LogoSettings | null>(saved ?? null);

  useEffect(() => {
    if (saved) setDraft(saved);
  }, [saved]);

  if (!draft || !saved) return null;
  const changed = JSON.stringify(draft) !== JSON.stringify(saved);
  const valid = draft.churchName.trim().length > 0;

  return (
    <form
      className="space-y-2.5"
      onSubmit={(e) => {
        e.preventDefault();
        if (valid && changed) void saveLogo(draft);
      }}
    >
      <div className="space-y-1.5">
        <Label htmlFor="logo-name">Church name</Label>
        <Input id="logo-name" value={draft.churchName} maxLength={120} onChange={(e) => setDraft({ ...draft, churchName: e.target.value })} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="logo-tagline">Tagline</Label>
        <Input id="logo-tagline" value={draft.tagline} maxLength={200} onChange={(e) => setDraft({ ...draft, tagline: e.target.value })} />
      </div>
      <div className="flex items-end gap-2">
        <div className="space-y-1.5">
          <Label htmlFor="logo-color">Background</Label>
          <input
            id="logo-color"
            type="color"
            value={draft.backgroundColor}
            onChange={(e) => setDraft({ ...draft, backgroundColor: e.target.value })}
            className="block h-8 w-14 cursor-pointer rounded-md border border-input bg-transparent p-0.5"
          />
        </div>
        <div className="flex-1" />
        <Button type="button" variant="ghost" size="sm" disabled={!changed} onClick={() => setDraft(saved)}>
          Revert
        </Button>
        <Button type="submit" size="sm" disabled={!changed || !valid} data-testid="logo-save">
          Save
        </Button>
      </div>
    </form>
  );
}

export function OutputPanel() {
  const outputs = useOperatorStore((s) => s.outputs);
  const displays = useOperatorStore((s) => s.displays);
  const identify = useOperatorStore((s) => s.identifyDisplays);

  return (
    <aside className="flex w-[340px] shrink-0 flex-col overflow-y-auto bg-card">
      <section className="border-b p-3">
        <div className="mb-2 flex items-center justify-between px-1">
          <h2 className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">Displays</h2>
          <Button variant="ghost" size="sm" onClick={() => void identify()} disabled={displays.length === 0}>
            <ScanEye /> Identify
          </Button>
        </div>
        <ul className="space-y-1" data-testid="display-list">
          {displays.map((d) => (
            <li key={d.id} className="flex items-center gap-2 rounded-md px-2 py-1.5 text-xs" data-testid="display-entry">
              <Monitor className="size-4 text-muted-foreground" />
              <span className="font-semibold tabular-nums">{d.number}</span>
              <span className="min-w-0 flex-1 truncate">{d.label}</span>
              <span className="text-muted-foreground tabular-nums">
                {d.pixelWidth}×{d.pixelHeight}
              </span>
              {d.isPrimary && <Badge variant="muted">Main</Badge>}
            </li>
          ))}
          {displays.length === 0 && <li className="px-2 text-xs text-muted-foreground">No displays detected.</li>}
        </ul>
      </section>
      <section className="space-y-3 border-b p-3">
        <h2 className="px-1 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">Outputs</h2>
        {outputs.map((view) => (
          <OutputCard key={view.config.role} view={view} />
        ))}
      </section>
      <section className="p-3">
        <h2 className="mb-2 px-1 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">Logo screen</h2>
        <LogoForm />
      </section>
    </aside>
  );
}
