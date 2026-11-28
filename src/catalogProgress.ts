import { ApiError, getSession, type SessionResponse } from './api';

const snapshotLifetimeMs = 60_000;

// One cache per signed-in App. A newer chat snapshot wins over a pending read.
export class CatalogProgress {
  private readonly snapshots = new Map<string, { data: SessionResponse | null; loadedAt: number }>();
  private readonly pending = new Map<string, Promise<SessionResponse | null>>();

  remember(snapshot: SessionResponse) {
    const previous = this.snapshots.get(snapshot.session_id)?.data;
    if (!previous || snapshot.revision >= previous.revision) {
      this.snapshots.set(snapshot.session_id, { data: snapshot, loadedAt: Date.now() });
    }
  }

  async read(id: string) {
    const cached = this.snapshots.get(id);
    if (cached && Date.now() - cached.loadedAt < snapshotLifetimeMs) return cached.data;
    const existing = this.pending.get(id);
    if (existing) return existing;
    const request = getSession(id).then(({ data }) => {
      this.remember(data);
      return this.snapshots.get(id)?.data ?? null;
    }).catch((error: unknown) => {
      const latest = this.snapshots.get(id);
      if (latest !== cached && latest) return latest.data;
      if (!(error instanceof ApiError && error.status === 404)) {
        if (cached?.data) return cached.data;
        throw error;
      }
      this.snapshots.set(id, { data: null, loadedAt: Date.now() });
      return null;
    }).finally(() => this.pending.delete(id));
    this.pending.set(id, request);
    return request;
  }
}
