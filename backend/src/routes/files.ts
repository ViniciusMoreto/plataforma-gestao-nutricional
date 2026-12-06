import fs from "fs";
import path from "path";
import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { assertOwnStudent, authenticate, authenticateWithQueryToken } from "../lib/auth";
import { absoluteUploadPath, deleteUploadFile, relativeUploadPath, upload } from "../lib/upload";
import { validateParams } from "../middleware/validate";
import { AppError } from "../middleware/errorHandler";

export const filesRouter = Router();

const idParam = z.object({ id: z.string().min(1, "Informe o id.") });

const metadataSchema = z.object({
  titulo: z.string().trim().min(1, "Informe o título."),
  descricao: z.string().trim().optional(),
  tipo: z.enum(["PLANO", "DOCUMENTO", "FOTO"]),
  categoriaFoto: z.enum(["FRENTE", "COSTAS", "LATERAL", "OUTRA"]).optional(),
  /** Categoria do documento (ex.: Avaliação, Exame, Receita). Texto livre, opcional; não afeta o fluxo de fotos. */
  categoriaDocumento: z.string().trim().optional(),
  data: z.coerce.date().optional(),
  studentId: z.string().min(1, "Informe o aluno."),
  assessmentId: z.string().optional(),
  /** Plano alimentar ao qual o arquivo é anexado (foto/PDF do plano). */
  mealPlanId: z.string().optional(),
});

// Autenticação por rota (não global neste router): o download usa
// authenticateWithQueryToken (?token=...), as demais usam authenticate
// (Authorization: Bearer). Nenhuma outra rota aceita token por query.

/** Lista arquivos de um aluno (filtro opcional ?mealPlanId=). Aluno só lista os próprios. */
filesRouter.get("/", authenticate, async (req, res, next) => {
  try {
    const studentId = typeof req.query.studentId === "string" ? req.query.studentId : undefined;
    const mealPlanId = typeof req.query.mealPlanId === "string" ? req.query.mealPlanId : undefined;
    if (req.user!.role === "ALUNO") {
      const ownId = req.user!.studentId!;
      res.json(await prisma.file.findMany({ where: { studentId: ownId, ...(mealPlanId ? { mealPlanId } : {}) }, orderBy: { data: "desc" } }));
      return;
    }
    if (mealPlanId) {
      const plan = await prisma.mealPlan.findUnique({ where: { id: mealPlanId } });
      if (!plan) throw new AppError("Plano alimentar não encontrado.", 404);
      if (studentId && plan.studentId !== studentId) throw new AppError("O plano não pertence a este aluno.", 400);
      res.json(await prisma.file.findMany({ where: { mealPlanId, ...(studentId ? { studentId } : {}) }, orderBy: { data: "desc" } }));
      return;
    }
    if (!studentId) throw new AppError("Informe o aluno (studentId).", 400);
    res.json(await prisma.file.findMany({ where: { studentId }, orderBy: { data: "desc" } }));
  } catch (err) {
    next(err);
  }
});

filesRouter.get("/:id", authenticate, validateParams(idParam), async (req, res, next) => {
  try {
    const file = await prisma.file.findUnique({ where: { id: req.params.id } });
    if (!file) throw new AppError("Arquivo não encontrado.", 404);
    assertOwnStudent(req, file.studentId);
    res.json(file);
  } catch (err) {
    next(err);
  }
});

/** Upload de arquivo (multipart/form-data, campo "arquivo") + metadados. Apenas nutricionista envia. */
filesRouter.post("/", authenticate, (req, res, next) => {
  if (req.user!.role !== "NUTRICIONISTA") return next(new AppError("Acesso negado: apenas o nutricionista pode enviar arquivos.", 403));
  upload.single("arquivo")(req, res, (err: unknown) => {
    if (err) return next(err);
    void (async () => {
      try {
        if (!req.file) throw new AppError("Envie um arquivo no campo \"arquivo\".", 400);
        const parsed = metadataSchema.safeParse(req.body);
        if (!parsed.success) {
          deleteUploadFile(relativeUploadPath(req.file.filename));
          return next(parsed.error);
        }
        const dados = parsed.data;
        if (dados.tipo === "FOTO" && !dados.categoriaFoto) {
          deleteUploadFile(relativeUploadPath(req.file.filename));
          throw new AppError("Informe a categoria da foto (FRENTE, COSTAS, LATERAL ou OUTRA).", 400);
        }
        const student = await prisma.student.findUnique({ where: { id: dados.studentId } });
        if (!student) {
          deleteUploadFile(relativeUploadPath(req.file.filename));
          throw new AppError("Aluno não encontrado.", 404);
        }
        if (dados.assessmentId) {
          const assessment = await prisma.assessment.findFirst({ where: { id: dados.assessmentId, studentId: dados.studentId } });
          if (!assessment) {
            deleteUploadFile(relativeUploadPath(req.file.filename));
            throw new AppError("Avaliação não encontrada para este aluno.", 404);
          }
        }
        if (dados.mealPlanId) {
          const plan = await prisma.mealPlan.findUnique({ where: { id: dados.mealPlanId } });
          if (!plan || plan.studentId !== dados.studentId) {
            deleteUploadFile(relativeUploadPath(req.file.filename));
            throw new AppError("Plano alimentar não encontrado para este aluno.", 404);
          }
        }
        const file = await prisma.file.create({
          data: {
            studentId: dados.studentId,
            assessmentId: dados.assessmentId,
            mealPlanId: dados.mealPlanId,
            uploadedById: req.user!.id,
            titulo: dados.titulo,
            descricao: dados.descricao,
            tipo: dados.tipo,
            categoriaFoto: dados.categoriaFoto,
            categoriaDocumento: dados.categoriaDocumento,
            data: dados.data ?? new Date(),
            caminho: relativeUploadPath(req.file.filename),
            nomeOriginal: req.file.originalname,
            mimeType: req.file.mimetype,
            tamanhoBytes: req.file.size,
          },
        });
        res.status(201).json(file);
      } catch (e) {
        next(e);
      }
    })();
  });
});

/** Download com checagem de permissão: nutricionista ou aluno dono.
 * Aceita o JWT por query string (?token=...) porque <img src> e links
 * diretos não enviam o cabeçalho Authorization — mesma verificação
 * (validarToken) e mesmo 401. Só este endpoint aceita token por query. */
filesRouter.get("/:id/download", authenticateWithQueryToken, validateParams(idParam), async (req, res, next) => {
  try {
    const file = await prisma.file.findUnique({ where: { id: req.params.id } });
    if (!file) throw new AppError("Arquivo não encontrado.", 404);
    assertOwnStudent(req, file.studentId);
    const abs = absoluteUploadPath(file.caminho);
    if (!fs.existsSync(abs)) throw new AppError("Arquivo não encontrado no servidor.", 404);
    res.setHeader("Content-Type", file.mimeType);
    res.setHeader("Content-Disposition", `attachment; filename="${encodeURIComponent(file.nomeOriginal)}"`);
    res.sendFile(abs);
  } catch (err) {
    next(err);
  }
});

filesRouter.delete("/:id", authenticate, validateParams(idParam), async (req, res, next) => {
  try {
    if (req.user!.role !== "NUTRICIONISTA") throw new AppError("Acesso negado: apenas o nutricionista pode excluir arquivos.", 403);
    const file = await prisma.file.findUnique({ where: { id: req.params.id } });
    if (!file) throw new AppError("Arquivo não encontrado.", 404);
    await prisma.file.delete({ where: { id: req.params.id } });
    deleteUploadFile(file.caminho);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});
