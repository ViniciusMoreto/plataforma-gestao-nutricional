import { NextFunction, Request, Response } from "express";
import { Prisma } from "@prisma/client";
import { ZodError } from "zod";
import multer from "multer";

export class AppError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction): void {
  if (err instanceof ZodError) {
    res.status(400).json({
      erro: "Dados inválidos.",
      detalhes: err.issues.map((i) => ({ campo: i.path.join("."), mensagem: i.message })),
    });
    return;
  }
  if (err instanceof multer.MulterError) {
    const mensagem =
      err.code === "LIMIT_FILE_SIZE"
        ? "Arquivo muito grande. O limite é 10 MB."
        : "Falha no upload do arquivo.";
    res.status(400).json({ erro: mensagem });
    return;
  }
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === "P2002") {
      res.status(409).json({ erro: "Já existe um registro com esses dados (valor duplicado)." });
      return;
    }
    if (err.code === "P2025") {
      res.status(404).json({ erro: "Registro não encontrado." });
      return;
    }
  }
  if (err instanceof AppError) {
    res.status(err.status).json({ erro: err.message });
    return;
  }
  console.error(err);
  res.status(500).json({ erro: "Erro interno do servidor." });
}

export function notFound(_req: Request, res: Response): void {
  res.status(404).json({ erro: "Rota não encontrada." });
}
