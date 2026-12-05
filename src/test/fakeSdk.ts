import type {
  SdkPlaybackState,
  SdkPlayer,
  SdkPlayerOptions,
  SpotifySdk,
} from '../spotify/sdkTypes';

// `never` som parameter gör att alla SDK:ns olika callback-typer kan registreras.
type Listener = (payload: never) => void;

/** Ersätter Spotify Web Playback SDK i tester. Testerna styr händelserna med `emit`. */
class FakeSdkPlayer implements SdkPlayer {
  readonly options: SdkPlayerOptions;
  readonly volumes: number[] = [];
  pauseCalls = 0;
  activateCalls = 0;
  connected = false;
  connectResult = true;
  currentState: SdkPlaybackState | null = null;
  private listeners = new Map<string, Listener[]>();

  constructor(options: SdkPlayerOptions) {
    this.options = options;
    this.volumes.push(options.volume ?? 1);
  }

  get volume(): number {
    return this.volumes[this.volumes.length - 1] ?? 1;
  }

  async connect() {
    this.connected = this.connectResult;
    return this.connectResult;
  }

  disconnect() {
    this.connected = false;
  }

  addListener(event: string, cb: Listener): boolean {
    this.listeners.set(event, [...(this.listeners.get(event) ?? []), cb]);
    return true;
  }

  emit(event: string, payload?: unknown) {
    for (const cb of this.listeners.get(event) ?? []) (cb as (p: unknown) => void)(payload);
  }

  /** Skickar ett uppspelningsläge, som SDK:n gör när något börjar spela. */
  emitState(state: Partial<SdkPlaybackState> & { uri?: string }) {
    const { uri, ...rest } = state;
    const full: SdkPlaybackState = {
      paused: false,
      position: 0,
      duration: 200_000,
      track_window: { current_track: uri ? { uri, id: uri.split(':')[2] ?? null } : null },
      ...rest,
    };
    this.currentState = full;
    this.emit('player_state_changed', full);
  }

  async setVolume(volume: number) {
    this.volumes.push(volume);
  }

  async pause() {
    this.pauseCalls += 1;
    if (this.currentState) this.currentState = { ...this.currentState, paused: true };
  }

  async getCurrentState() {
    return this.currentState;
  }

  async activateElement() {
    this.activateCalls += 1;
  }

  /** Hämtar token som SDK:n skulle göra. */
  requestToken(): Promise<string> {
    return new Promise((resolve) => this.options.getOAuthToken(resolve));
  }
}

/** En falsk `window.Spotify` som minns spelarna som skapats. */
export function fakeSdk() {
  const players: FakeSdkPlayer[] = [];
  const sdk: SpotifySdk = {
    Player: class extends FakeSdkPlayer {
      constructor(options: SdkPlayerOptions) {
        super(options);
        players.push(this);
      }
    },
  };
  return { sdk, players };
}
