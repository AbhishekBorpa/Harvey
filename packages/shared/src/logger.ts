import { pino, stdSerializers } from "pino";

export const logger = pino({
  level: process.env["LOG_LEVEL"] ?? "info",
  redact: ["req.headers.authorization", "res.headers.set-cookie"],
  serializers: {
    err: stdSerializers.err,
  },
});

export type Logger = typeof logger;
