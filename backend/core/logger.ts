import pino from "pino";
import { loadAppConfig } from "./utils";

const isProd = process.env.NODE_ENV === "production";
const level = process.env.LOG_LEVEL ?? loadAppConfig().logging.level;

export const logger = pino({
  level,
  timestamp: pino.stdTimeFunctions.isoTime,
  redact: {
    paths: [
      "token",
      "authorization",
      "headers.authorization",
      "*.token",
      "*.authorization",
    ],
    censor: "[REDACTED]",
  },
  transport: isProd
    ? undefined
    : {
        target: "pino-pretty",
        options: {
          colorize: true,
          translateTime: "SYS:yyyy-mm-dd HH:MM:ss.l",
          ignore: "pid,hostname",
        },
      },
});

export function createLogger(module: string) {
  return logger.child({ module });
}
