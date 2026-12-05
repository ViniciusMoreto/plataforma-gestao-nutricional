import "dotenv/config";
import fs from "fs";
import path from "path";
import express, { NextFunction, Request, Response } from "express";
import cors from "cors";
import { prisma } from "./lib/prisma";
import { authenticate } from "./lib/auth";
import { absoluteUploadPath } from "./lib/upload";
import { errorHandler, notFound } from "./middleware/errorHandler";
import { AppError } from "./middleware/errorHandler";
import { authRouter } from "./routes/auth";
import { studentsRouter } from "./routes/students";
import { assessmentsRouter } from "./routes/assessments";
import { mealPlansRouter } from "./routes/mealPlans";
import { filesRouter } from "./routes/files";
import { settingsRouter } from "./routes/settings";
import { dashboardRouter } from "./routes/dashboard";

const app = express();
const PORT = Number(process.env.PORT ?? 3001);

app.use(cors());
app.use(express.json({ limit: "1mb" }));

app.get("/health", (_req, res) => res.json({ status: "ok" }));

app.use("/api/auth", authRouter);
app.use("/api/students", studentsRouter);
app.use("/api/assessments", assessmentsRouter);
app.use("/api/meal-plans", mealPlansRouter);
app.use("/api/files", filesRouter);
app.use("/api/settings", settingsRouter);
app.use("/api/dashboard", dashboardRouter);

/**
 * Servir uploads APENAS com autenticação e checagem de dono.
 * Nada aqui é público: o nutricionista acessa qualquer arquivo;
 * o aluno só acessa arquivos vinculados a ele (registro File.caminho).
 */
app.get(
  "/uploads/:filename",
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const filename = path.basename(req.params.filename);
      const file = await prisma.file.findFirst({ where: { caminho: { endsWith: filename } } });
      if (!file) throw new AppError("Arquivo não encontrado.", 404);
      if (req.user!.role === "ALUNO" && req.user!.studentId !== file.studentId) {
        throw new AppError("Acesso negado: você só pode acessar os seus próprios arquivos.", 403);
      }
      const abs = absoluteUploadPath(file.caminho);
      if (!fs.existsSync(abs)) throw new AppError("Arquivo não encontrado no servidor.", 404);
      res.setHeader("Content-Type", file.mimeType);
      res.sendFile(abs);
    } catch (err) {
      next(err);
    }
  },
);

app.use(notFound);
app.use(errorHandler);

app.listen(PORT, () => {
  console.log(`Backend da Plataforma de Gestão Nutricional na porta ${PORT}`);
});
