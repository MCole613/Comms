import { BookOpen, CalendarDays, Megaphone, Mic, Music, Sparkles } from 'lucide-react';
import type { ServiceItemKind } from '@shared/types';
import { cn } from '@/lib/utils';
import { useOperatorStore } from '@/store/operatorStore';

const KIND_ICON: Record<ServiceItemKind, typeof Music> = {
  song: Music,
  scripture: BookOpen,
  sermon: Mic,
  announcement: Megaphone,
  custom: Sparkles,
};

const dateFormat = new Intl.DateTimeFormat(undefined, { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

export function ServiceSidebar() {
  const services = useOperatorStore((s) => s.services);
  const state = useOperatorStore((s) => s.state);
  const deck = useOperatorStore((s) => s.deck);
  const command = useOperatorStore((s) => s.command);
  const currentItemId = state?.current?.itemId;

  return (
    <aside className="flex w-64 shrink-0 flex-col bg-card">
      <section className="border-b p-3">
        <h2 className="mb-2 px-1 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">Services</h2>
        <ul className="space-y-1">
          {services.map((service) => {
            const active = service.id === state?.serviceId;
            return (
              <li key={service.id}>
                <button
                  className={cn(
                    'w-full rounded-md px-2.5 py-2 text-left transition-colors',
                    active ? 'bg-primary/15 ring-1 ring-primary/40' : 'hover:bg-accent',
                  )}
                  onClick={() => !active && void command({ type: 'loadService', serviceId: service.id })}
                  data-testid="service-entry"
                >
                  <div className="truncate text-sm font-medium">{service.name}</div>
                  <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-muted-foreground">
                    <CalendarDays className="size-3" />
                    {service.scheduledAt ? dateFormat.format(service.scheduledAt) : 'Unscheduled'}
                    <span className="ml-auto">{service.itemCount} items</span>
                  </div>
                </button>
              </li>
            );
          })}
          {services.length === 0 && <li className="px-1 text-xs text-muted-foreground">No services in the library.</li>}
        </ul>
      </section>
      <section className="min-h-0 flex-1 overflow-y-auto p-3">
        <h2 className="mb-2 px-1 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">Order of service</h2>
        <ol className="space-y-0.5">
          {deck?.items.map((item) => {
            const Icon = KIND_ICON[item.kind];
            const active = item.id === currentItemId;
            return (
              <li key={item.id}>
                <button
                  disabled={item.slideCount === 0}
                  onClick={() => void command({ type: 'goTo', index: item.firstSlideIndex })}
                  className={cn(
                    'flex w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-left text-sm transition-colors disabled:opacity-40',
                    active ? 'bg-live/15 text-foreground' : 'text-foreground/85 hover:bg-accent',
                  )}
                >
                  <Icon className={cn('size-4 shrink-0', active ? 'text-live' : 'text-muted-foreground')} />
                  <span className="min-w-0 flex-1 truncate">{item.title}</span>
                  <span className="text-[11px] text-muted-foreground tabular-nums">{item.slideCount}</span>
                </button>
              </li>
            );
          })}
        </ol>
      </section>
    </aside>
  );
}
