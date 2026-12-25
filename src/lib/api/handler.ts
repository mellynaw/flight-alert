import { NextResponse } from "next/server";
import { ZodError } from "zod";

export function apiError(message: string, status = 400): NextResponse {
  return NextResponse.json({ error: message }, { status });
}

export function handleZodError(err: ZodError): NextResponse {
  const message = err.issues.map((e) => e.message).join("; ");
  return apiError(message, 400);
}

export function withErrorHandler(
  handler: (req: Request, ctx?: unknown) => Promise<NextResponse>
) {
  return async (req: Request, ctx?: unknown): Promise<NextResponse> => {
    try {
      return await handler(req, ctx);
    } catch (err) {
      if (err instanceof ZodError) return handleZodError(err);
      console.error("[api]", err);
      return apiError("Internal server error", 500);
    }
  };
}
