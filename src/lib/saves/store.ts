import { readSavedState, saveKey, setAccountSaved, type SaveTarget } from "./service";
export interface SaveState { saved: boolean | undefined; pending: boolean; error: string | null }
const UNKNOWN: SaveState = {saved: undefined, pending: false, error: null};
export class AccountSaveStore {
  private states = new Map<string, SaveState>();
  private listeners = new Set<() => void>();
  private targets = new Map<string, SaveTarget>();
  private revisions = new Map<string, number>();
  private timer: ReturnType<typeof setTimeout> | undefined;
  private generation = 0;
  private user: string | null = null;
  private controller = new AbortController();
  constructor(private read = readSavedState, private write = setAccountSaved, private changed: (target: SaveTarget) => void = () => {}) {}
  subscribe = (fn: () => void) => {this.listeners.add(fn); return () => {this.listeners.delete(fn);};};
  get = (target: SaveTarget) => this.states.get(saveKey(target)) ?? UNKNOWN;
  getForUser = (target: SaveTarget, user: string | null) => user === this.user ? this.get(target) : UNKNOWN;
  invalidate(target: SaveTarget) { this.revisions.set(saveKey(target), (this.revisions.get(saveKey(target)) ?? 0) + 1); this.retry(target); }
  private emit = () => this.listeners.forEach(fn => fn());
  setUser(user: string | null) {
    if (this.user === user) return;
    this.user = user; this.generation++; this.controller.abort(); this.controller = new AbortController();
    clearTimeout(this.timer); this.targets.clear(); this.states.clear(); this.revisions.clear(); this.emit();
  }
  prime(target: SaveTarget) {
    if (!this.user || this.states.has(saveKey(target))) return;
    this.targets.set(saveKey(target), target);
    clearTimeout(this.timer); this.timer = setTimeout(() => void this.flush(), 40);
  }
  retry(target: SaveTarget) { this.states.delete(saveKey(target)); this.prime(target); this.emit(); }
  async flush() {
    if (!this.user) return;
    const generation = this.generation;
    const targets = Array.from(this.targets.values()); this.targets.clear();
    for (let offset = 0; offset < targets.length; offset += 200) {
      const batch = targets.slice(offset, offset + 200);
      const revisions = new Map(batch.map(target => [saveKey(target), this.revisions.get(saveKey(target)) ?? 0]));
      try {
        const truth = await this.read(batch, this.controller.signal);
        if (generation !== this.generation) return;
        batch.forEach(target => {const key = saveKey(target); if (!this.states.get(key)?.pending && revisions.get(key) === (this.revisions.get(key) ?? 0)) this.states.set(key, {saved: truth.get(key) ?? false, pending: false, error: null});});
      } catch {
        if (generation !== this.generation) return;
        batch.forEach(target => {const key = saveKey(target); if (!this.get(target).pending && revisions.get(key) === (this.revisions.get(key) ?? 0)) this.states.set(key, {...UNKNOWN, error: "Couldn’t load your save status."});});
      }
      this.emit();
    }
  }
  async set(target: SaveTarget, desired: boolean, known?: boolean): Promise<boolean | undefined> {
    if (!this.user) throw new Error("Sign in to save items to your account.");
    const previous = this.get(target), generation = this.generation;
    if (previous.pending) return;
    const baseline = previous.saved ?? known;
    if (baseline === undefined) return;
    const key = saveKey(target);
    this.revisions.set(key, (this.revisions.get(key) ?? 0) + 1);
    this.states.set(key, {saved: desired, pending: true, error: null}); this.emit();
    try {
      const truth = await this.write(target, desired);
      if (generation !== this.generation) return;
      this.states.set(key, {saved: truth, pending: false, error: null}); this.changed(target); this.emit();
      return truth;
    } catch (error) {
      if (generation !== this.generation) return;
      this.states.set(key, {saved: baseline, pending: false, error: "Couldn’t update this bookmark. Try again."}); this.emit();
      throw error;
    }
  }
}
export const accountSaveStore = new AccountSaveStore(readSavedState, setAccountSaved, target => window.dispatchEvent(new CustomEvent("account-saves-changed", {detail: {...target, origin: "unified"}})));
