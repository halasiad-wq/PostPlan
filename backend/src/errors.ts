import type { ErrorRequestHandler } from "express";
import { ZodError } from "zod";

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
    public code?: string,
  ) {
    super(message);
  }
}

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof ZodError) {
    return res.status(400).json({
      error: {
        message: "Please check the highlighted fields.",
        code: "VALIDATION",
        fields: err.issues.map((i) => ({
          field: i.path.join("."),
          message: i.message,
        })),
      },
    });
  }
  if (err instanceof HttpError)
    return res
      .status(err.status)
      .json({ error: { message: err.message, code: err.code } });
  if (err?.type === "entity.parse.failed")
    return res
      .status(400)
      .json({ error: { message: "Invalid JSON body.", code: "BAD_JSON" } });
  if (err?.type === "entity.too.large")
    return res
      .status(413)
      .json({ error: { message: "Request body is too large." } });
  if (err?.code === "23505")
    return res.status(409).json({
      error: {
        message: "This record already exists. Check the email or name.",
        code: "CONFLICT",
      },
    });
  if (["23503", "23514", "22007", "22008"].includes(err?.code))
    return res.status(400).json({
      error: {
        message: "The record has an invalid relationship or value.",
        code: "INVALID_RECORD",
      },
    });
  console.error("[error]", err?.code || err?.name || "Unknown");
  res.status(500).json({ error: { message: "Internal server error." } });
};
