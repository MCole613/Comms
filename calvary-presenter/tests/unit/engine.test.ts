import { describe, expect, it, vi } from 'vitest';
import { LibraryRepository } from '../../src/main/db/repositories/library';
import { SettingsRepository } from '../../src/main/db/repositories/settings';
import { seedSampleLibrary } from '../../src/main/db/seed';
import { PresentationEngine } from '../../src/main/presentation/PresentationEngine';
import { memoryDb, silentLogger } from './helpers';

function setup() {
  const opened = memoryDb();
  seedSampleLibrary(opened.db, silentLogger);
  const library = new LibraryRepository(opened.db);
  const settings = new SettingsRepository(opened.db, silentLogger);
  return { ...opened, library, settings, engine: new PresentationEngine(library, settings, silentLogger) };
}

describe('PresentationEngine', () => {
  it('loads the next upcoming service on first run', () => {
    const { engine, library, close } = setup();
    engine.restore();
    expect(engine.getSnapshot().serviceId).toBe(library.listServices()[0]!.id);
    expect(engine.getSnapshot().currentIndex).toBe(0);
    close();
  });

  it('emits one state event per change, with increasing revisions', () => {
    const { engine, close } = setup();
    engine.restore();
    const listener = vi.fn();
    engine.on('state', listener);
    engine.execute({ type: 'next' });
    engine.execute({ type: 'toggleMode', mode: 'black' });
    engine.execute({ type: 'setMode', mode: 'black' }); // no change, no event
    expect(listener).toHaveBeenCalledTimes(2);
    const revisions = listener.mock.calls.map(([s]) => s.revision);
    expect(revisions[1]).toBeGreaterThan(revisions[0]);
    close();
  });

  it('restores the last service and slide after a restart', () => {
    const { db, library, settings, engine, close } = setup();
    engine.restore();
    const other = library.listServices()[1]!;
    engine.execute({ type: 'loadService', serviceId: other.id });
    engine.execute({ type: 'goTo', index: 2 });

    const restarted = new PresentationEngine(new LibraryRepository(db), settings, silentLogger);
    restarted.restore();
    expect(restarted.getSnapshot()).toMatchObject({ serviceId: other.id, currentIndex: 2 });
    close();
  });

  it('rejects an unknown service without changing state', () => {
    const { engine, close } = setup();
    engine.restore();
    const before = engine.getSnapshot();
    expect(() => engine.execute({ type: 'loadService', serviceId: 'missing' })).toThrow(/not found/);
    expect(engine.getSnapshot()).toBe(before);
    close();
  });

  it('persists the logo screen', () => {
    const { engine, settings, library, close } = setup();
    engine.setLogo({ churchName: 'Grace Fellowship', tagline: 'All are welcome', backgroundColor: '#223344' });
    const again = new PresentationEngine(library, settings, silentLogger);
    expect(again.getLogo().churchName).toBe('Grace Fellowship');
    close();
  });
});
