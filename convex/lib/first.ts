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

/** True when we only have to wait our turn. A free plan allows a few requests a minute. */
export const isBusy = (error: unknown) =>
  /quota|rate.?limit|too many requests|\b429\b/i.test(String(error));

/** Tries again after a pause when the answer was "not so fast". Any other error is passed on. */
export async function inTurn<Answer>(
  ask: () => Promise<Answer>,
  pause: number,
  tries = 3,
): Promise<Answer> {
  for (let left = tries - 1; ; left--) {
    try {
      return await ask();
    } catch (error) {
      if (left <= 0 || !isBusy(error)) throw error;
      await new Promise((done) => setTimeout(done, pause));
    }
  }
}

/**
 * Goes to the spare once the usual one has nothing left, and stays there for a while, so a run does
 * not wait in vain before every move. Any other error is passed on.
 */
export function withSpare(rest: number) {
  let emptyUntil = 0;
  return async <Answer>(
    usual: () => Promise<Answer>,
    spare: (() => Promise<Answer>) | null,
  ): Promise<Answer> => {
    if (spare && Date.now() < emptyUntil) return await spare();
    try {
      return await usual();
    } catch (error) {
      if (!spare || !isBusy(error)) throw error;
      emptyUntil = Date.now() + rest;
      return await spare();
    }
  };
}
