/** Resolve promptly when an overall deadline is aborted, even if an operation hangs. */
export async function withinDeadline<T>(operation: PromiseLike<T>, signal: AbortSignal): Promise<T> {
  if (signal.aborted) throw new Error('Refresh time budget reached');
  return new Promise<T>((resolve, reject) => {
    const onAbort = () => reject(new Error('Refresh time budget reached'));
    signal.addEventListener('abort', onAbort, { once: true });
    Promise.resolve(operation).then(resolve, reject).finally(() => signal.removeEventListener('abort', onAbort));
  });
}

/**
 * Publish a provider failure synchronously, before a best-effort status write
 * can stall or be aborted. This keeps the response truthful at the deadline.
 */
export function recordBoardFailure(
  outcomes: Array<{ employer: string; count: number; error?: string }>,
  index: number,
  employer: string,
  message: string,
): void {
  outcomes[index] = { employer, count: 0, error: message };
}
