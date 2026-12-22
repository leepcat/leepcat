import { createLogger } from "./logger";
import { loadConfig, sleep, type RateLimitConfig } from "./utils";

const log = createLogger("batch");

/**
 * Runs an async worker over an iterable or async iterable using a
 * sliding-window worker pool bounded by `concurrency`.
 * Sleeps `delayMs` after each item to respect rate limits.
 * If `shouldStop(err)` returns true, halts all workers from pulling more items.
 */
export async function runWithConcurrency<T>(
  source: Iterable<T> | AsyncIterable<T>,
  worker: (item: T) => Promise<void>,
  config: RateLimitConfig = loadConfig(),
  shouldStop?: (err: unknown) => boolean
): Promise<{ stoppedEarly: boolean; failures: number }> {
  const iterator =
    Symbol.asyncIterator in source
      ? (source as AsyncIterable<T>)[Symbol.asyncIterator]()
      : (source as Iterable<T>)[Symbol.iterator]();

  const concurrency = Math.max(1, config.concurrency);
  const delayMs = Math.max(0, config.delayMs);
  let stopped = false;
  let failures = 0;

  const runWorker = async () => {
    while (!stopped) {
      const { value, done } = await iterator.next();
      if (done || stopped) return;

      try {
        await worker(value);
      } catch (err) {
        failures++;
        log.error({ item: value, err }, "Worker failed");
        if (shouldStop?.(err)) {
          log.warn({ item: value }, "Halting remaining workers due to fatal error");
          stopped = true;
          return;
        }
      }

      if (delayMs > 0 && !stopped) {
        await sleep(delayMs);
      }
    }
  };

  await Promise.all(Array.from({ length: concurrency }, () => runWorker()));
  return { stoppedEarly: stopped, failures };
}
