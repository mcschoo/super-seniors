import type { FastifyError, FastifyReply, FastifyRequest } from "fastify";
import { Prisma } from "@prisma/client";
import { ZodError } from "zod";

export function errorHandler(error: FastifyError, _req: FastifyRequest, reply: FastifyReply) {
  if (error instanceof ZodError) {
    return reply.status(400).send({
      error: "Validation failed",
      details: error.flatten().fieldErrors,
    });
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") {
      return reply.status(409).send({ error: "Resource already exists" });
    }
    if (error.code === "P2025") {
      return reply.status(404).send({ error: "Resource not found" });
    }
  }

  const statusCode = error.statusCode ?? 500;
  if (statusCode >= 500) console.error(error);

  return reply.status(statusCode).send({
    error: error.message || "Internal server error",
  });
}
