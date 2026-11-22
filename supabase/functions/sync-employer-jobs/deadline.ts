/** Resolve promptly when an overall deadline is aborted, even if an operation hangs. */
export async function withinDeadline<T>(operation: PromiseLike<T>, signal: AbortSignal): Promise<T> {
  if (signal.aborted) throw new Error('Refresh time budget reached');
  return new Promise<T>((resolve, reject) => {
    const onAbort = () => reject(new Error('Refresh time budget reached'));
    signal.addEventListener('abort', onAbort, { once: true });
    Promise.resolve(operation).then(resolve, reject).finally(() => signal.removeEventListener('abort', onAbort));
  });
}
