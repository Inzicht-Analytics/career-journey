/** Resolve promptly when an overall deadline is aborted, even if an operation hangs. */
export async function withinDeadline<T>(operation: PromiseLike<T>, signal: AbortSignal): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const cleanup = () => signal.removeEventListener('abort', onAbort);
    const onAbort = () => {
      cleanup();
      reject(new Error('Refresh time budget reached'));
    };
    // Observe the operation even if the deadline has already expired.
    Promise.resolve(operation).then(
      (value) => { cleanup(); resolve(value); },
      (error) => { cleanup(); reject(error); },
    );
    if (signal.aborted) onAbort();
    else signal.addEventListener('abort', onAbort, { once: true });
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
