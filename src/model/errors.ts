export type ModelErrorCode = 'notPausljud' | 'tooNew';

/** Data som inte går att läsa som Pausljud-data. */
export class ModelError extends Error {
  constructor(readonly code: ModelErrorCode) {
    super(code);
  }
}
