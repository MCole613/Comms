import { asc, count, eq, inArray } from 'drizzle-orm';
import type { Deck, DeckItem, DeckSlide, ServiceItemKind, ServiceSummary } from '@shared/types';
import type { AppDatabase } from '../client';
import { serviceItems, services, slides } from '../schema';

export class NotFoundError extends Error {}

/** Read access to services and their slides. */
export class LibraryRepository {
  constructor(private readonly db: AppDatabase) {}

  /**
   * Upcoming services first (soonest first, including ones that started in the
   * last 12 hours), then past services (most recent first), then unscheduled.
   */
  listServices(now = Date.now()): ServiceSummary[] {
    const rows = this.db
      .select({
        id: services.id,
        name: services.name,
        scheduledAt: services.scheduledAt,
        itemCount: count(serviceItems.id),
      })
      .from(services)
      .leftJoin(serviceItems, eq(serviceItems.serviceId, services.id))
      .groupBy(services.id)
      .orderBy(asc(services.name))
      .all();
    const cutoff = now - 12 * 60 * 60 * 1000;
    const rank = (s: ServiceSummary) => (s.scheduledAt === null ? 2 : s.scheduledAt >= cutoff ? 0 : 1);
    return rows.sort((a, b) => {
      const byRank = rank(a) - rank(b);
      if (byRank !== 0) return byRank;
      if (a.scheduledAt === null || b.scheduledAt === null) return 0;
      return rank(a) === 0 ? a.scheduledAt - b.scheduledAt : b.scheduledAt - a.scheduledAt;
    });
  }

  countServices(): number {
    return this.db.select({ n: count() }).from(services).get()?.n ?? 0;
  }

  /** Flattens a service's items into the running order of slides. */
  getDeck(serviceId: string): Deck {
    const service = this.db.select().from(services).where(eq(services.id, serviceId)).get();
    if (!service) throw new NotFoundError(`Service ${serviceId} was not found`);

    const items = this.db
      .select()
      .from(serviceItems)
      .where(eq(serviceItems.serviceId, serviceId))
      .orderBy(asc(serviceItems.position))
      .all();

    const itemIds = items.map((i) => i.id);
    const songIds = items.map((i) => i.songId).filter((id): id is string => id !== null);

    const itemSlides =
      itemIds.length > 0
        ? this.db
            .select()
            .from(slides)
            .where(inArray(slides.serviceItemId, itemIds))
            .orderBy(asc(slides.position))
            .all()
        : [];
    const songSlides =
      songIds.length > 0
        ? this.db
            .select()
            .from(slides)
            .where(inArray(slides.songId, songIds))
            .orderBy(asc(slides.position))
            .all()
        : [];

    const deckItems: DeckItem[] = [];
    const deckSlides: DeckSlide[] = [];
    for (const item of items) {
      const source = item.songId
        ? songSlides.filter((s) => s.songId === item.songId)
        : itemSlides.filter((s) => s.serviceItemId === item.id);
      deckItems.push({
        id: item.id,
        title: item.title,
        kind: item.kind as ServiceItemKind,
        firstSlideIndex: deckSlides.length,
        slideCount: source.length,
      });
      for (const s of source) {
        deckSlides.push({
          id: s.id,
          label: s.label,
          title: s.title,
          subtitle: s.subtitle,
          scriptureReference: s.scriptureReference,
          backgroundColor: s.backgroundColor,
          notes: s.notes,
          itemId: item.id,
          itemTitle: item.title,
        });
      }
    }

    return { serviceId: service.id, serviceName: service.name, items: deckItems, slides: deckSlides };
  }
}
