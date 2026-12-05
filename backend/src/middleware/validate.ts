import { NextFunction, Request, Response } from "express";
import { ZodSchema } from "zod";

/** Valida req.body contra o schema zod; substitui o body pelo dado validado. */
export function validateBody<T>(schema: ZodSchema<T>) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return next(parsed.error);
    req.body = parsed.data;
    next();
  };
}

/** Valida req.query contra o schema zod; substitui a query pelo dado validado. */
export function validateQuery<T>(schema: ZodSchema<T>) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const parsed = schema.safeParse(req.query);
    if (!parsed.success) return next(parsed.error);
    req.query = parsed.data as unknown as typeof req.query;
    next();
  };
}

/** Valida req.params contra o schema zod. */
export function validateParams<T>(schema: ZodSchema<T>) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const parsed = schema.safeParse(req.params);
    if (!parsed.success) return next(parsed.error);
    req.params = parsed.data as unknown as typeof req.params;
    next();
  };
}
