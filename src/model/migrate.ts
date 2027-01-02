import { ModelError } from './errors';
import { toButtonOrder } from './buttonOrder';
import { toMatchFrame } from './matchFrame';
import { isObject } from './sanitize';
import { toSequencePick } from './sequencePick';
import { toTeamButtons } from './teamButtons';

/** Gör om data från versionen i nyckeln till nästa version. */
export type Migrations = Readonly<Record<number, (doc: Record<string, unknown>) => unknown>>;

/** En ny version lägger till sin migrering här. */
const MIGRATIONS: Migrations = {
  1: toTeamButtons,
  2: toSequencePick,
  3: toMatchFrame,
  4: toButtonOrder,
};

type Versioned = Record<string, unknown> & { schemaVersion: number };

function isVersioned(value: unknown): value is Versioned {
  return isObject(value) && Number.isInteger(value.schemaVersion);
}

/** Kör migreringarna steg för steg tills data har versionen `to`. */
export function migrate(doc: unknown, to: number, migrations: Migrations = MIGRATIONS): unknown {
  if (!isVersioned(doc)) throw new ModelError('notPausljud');
  if (doc.schemaVersion > to) throw new ModelError('tooNew');
  let current: Versioned = doc;
  while (current.schemaVersion < to) {
    const step = migrations[current.schemaVersion];
    if (!step) throw new ModelError('notPausljud');
    const next = step(current) as Record<string, unknown>;
    current = { ...next, schemaVersion: current.schemaVersion + 1 };
  }
  return current;
}
