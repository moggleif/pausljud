export interface BackendPlayRequest {
  uri: string;
  positionMs: number;
}

/**
 * En ljudkälla, till exempel Spotify eller lokala filer. Ljudmotorn vet inte vilken
 * källa som spelar, bara att den klarar det här (#14).
 */
export interface AudioBackend {
  /** Om volymen kan ändras i täta steg, så att ljudet kan tonas ut. */
  readonly canFade: boolean;
  /** Högst så många volymsteg i en uttoning, när varje steg kostar ett anrop (#86). */
  readonly maxFadeSteps?: number;
  /** Gör källan redo för en låt utan att spela den. */
  prepare(uri: string): Promise<void>;
  /** Spelar låten från positionen och ersätter det som spelar. */
  play(request: BackendPlayRequest): Promise<void>;
  stop(): Promise<void>;
  /** Var i låten uppspelningen är, eller null när inget spelar. */
  position(): Promise<number | null>;
  /** 0–1. Gäller direkt och för nästa låt. */
  setVolume(volume: number): Promise<void>;
}
