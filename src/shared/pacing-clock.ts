import type { PacingClock, Session } from './model';

export function getPacingClock(session: Session): PacingClock {
  if (session.pacingClock) return session.pacingClock;
  const { startedAt, endedAt } = session;
  if (endedAt) {
    return { accruedMs: pacingElapsedMs({ accruedMs: 0, runningSince: startedAt }, Date.parse(endedAt)) };
  }
  return { accruedMs: 0, runningSince: startedAt };
}

export function pacingElapsedMs(clock: PacingClock, now: number): number {
  const runningMs = clock.runningSince ? Math.max(0, now - Date.parse(clock.runningSince)) : 0;
  return clock.accruedMs + runningMs;
}
