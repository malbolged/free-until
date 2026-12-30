/**
 * Asks one option at a time, but not patiently: when an answer is slow or fails, the next option
 * is asked too, and the first answer wins. The rest are told to stop.
 */
export function firstAnswer<Option, Answer>(
  options: readonly Option[],
  ask: (option: Option, stop: AbortSignal) => Promise<Answer>,
  patience: number,
): Promise<Answer> {
  const stop = new AbortController();
  return new Promise<Answer>((resolve, reject) => {
    let asked = 0;
    let failed = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const next = () => {
      clearTimeout(timer);
      const option = options[asked];
      if (option === undefined || stop.signal.aborted) return;
      asked += 1;
      timer = setTimeout(next, patience);
      ask(option, stop.signal).then(resolve, (error: unknown) => {
        failed += 1;
        if (failed === options.length) reject(error as Error);
        // Only the newest one failing moves us on. An older one already has a replacement.
        else if (failed === asked) next();
      });
    };
    if (options.length === 0) reject(new Error("Nothing to ask"));
    next();
  }).finally(() => stop.abort());
}
