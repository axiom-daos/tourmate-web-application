import { Injectable } from '@angular/core';
import { Observable, switchMap, timer } from 'rxjs';

/**
 * Abstract port for live tour monitoring updates.
 *
 * <p>Allows components to subscribe to real-time streams without coupling to the transport
 * mechanism (RxJS polling in Increment 1, replaceable by WebSocket/SSE in future increments).</p>
 */
export abstract class LiveUpdatesPort {
  abstract watch<T>(loader: () => Observable<T>, intervalMs?: number): Observable<T>;
}

/**
 * Default Increment 1 implementation of {@link LiveUpdatesPort} using RxJS `timer` + `switchMap`.
 */
@Injectable({ providedIn: 'root' })
export class PollingLiveUpdatesService extends LiveUpdatesPort {
  private static readonly DEFAULT_POLL_INTERVAL_MS = 10_000;

  override watch<T>(
    loader: () => Observable<T>,
    intervalMs: number = PollingLiveUpdatesService.DEFAULT_POLL_INTERVAL_MS,
  ): Observable<T> {
    return timer(0, Math.max(1_000, intervalMs)).pipe(switchMap(() => loader()));
  }
}
