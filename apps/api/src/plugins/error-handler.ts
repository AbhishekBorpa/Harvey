import type { FastifyPluginAsync } from "fastify";
import fp from "fastify-plugin";
import { ZodError } from "zod";
import { isAppError } from "@harvey/shared";
import { MAX_UPLOAD_BYTES } from "../config";

export const errorHandlerPlugin: FastifyPluginAsync = fp(async (fastify) => {
  fastify.setErrorHandler((error, request, reply) => {
    const traceId = request.id ?? crypto.randomUUID();

    if (isAppError(error)) {
      return reply.status(error.statusCode).send({
        error: {
          code: error.code,
          message: error.message,
          trace_id: error.traceId ?? traceId,
        },
      });
    }

    // Raised by @fastify/multipart when an upload passes `limits.fileSize`.
    // Without this it would surface as a 500 with no explanation.
    if ((error as { code?: string }).code === "FST_REQ_FILE_TOO_LARGE") {
      return reply.status(413).send({
        error: {
          code: "payload_too_large",
          message: `Uploaded file exceeds the ${Math.round(MAX_UPLOAD_BYTES / (1024 * 1024))} MB limit`,
          trace_id: traceId,
        },
      });
    }

    if (error instanceof ZodError) {
      return reply.status(400).send({
        error: {
          code: "validation_error",
          message: error.issues.map((i) => i.message).join("; "),
          trace_id: traceId,
        },
      });
    }

    request.log.error({ err: error, traceId }, "unhandled_error");
    return reply.status(500).send({
      error: {
        code: "internal_error",
        message: "Internal error",
        trace_id: traceId,
      },
    });
  });
});
