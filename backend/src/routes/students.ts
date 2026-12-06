import { Router } from "express";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { assertOwnStudent, authenticate, requireNutritionist } from "../lib/auth";
import { validateBody, validateParams } from "../middleware/validate";
import { AppError } from "../middleware/errorHandler";

export const studentsRouter = Router();

const idParam = z.object({ id: z.string().min(1, "Informe o id.") });

const createStudentSchema = z.object({
  nomeCompleto: z.string().trim().min(2, "Informe o nome completo."),
  email: z.string().trim().toLowerCase().email("Informe um e-mail válido."),
  telefone: z.string().trim().optional(),
  dataNascimento: z.coerce.date(),
  sexo: z.enum(["MASCULINO", "FEMININO", "OUTRO"]),
  alturaCm: z.number().positive("A altura deve ser maior que zero.").optional(),
  observacoes: z.string().trim().optional(),
  objetivo: z.string().trim().optional(),
  fotoUrl: z.string().trim().optional(),
  status: z.enum(["ATIVO", "INATIVO"]).optional().default("ATIVO"),
  /** Senha de acesso do aluno; se omitida, uma senha temporária é gerada. */
  senha: z.string().min(8, "A senha deve ter ao menos 8 caracteres.").optional(),
});

const updateStudentSchema = z.object({
  nomeCompleto: z.string().trim().min(2).optional(),
  email: z.string().trim().toLowerCase().email("Informe um e-mail válido.").optional(),
  telefone: z.string().trim().nullable().optional(),
  dataNascimento: z.coerce.date().optional(),
  sexo: z.enum(["MASCULINO", "FEMININO", "OUTRO"]).optional(),
  alturaCm: z.number().positive().nullable().optional(),
  observacoes: z.string().trim().nullable().optional(),
  objetivo: z.string().trim().nullable().optional(),
  fotoUrl: z.string().trim().nullable().optional(),
  status: z.enum(["ATIVO", "INATIVO"]).optional(),
  senha: z.string().min(8, "A senha deve ter ao menos 8 caracteres.").optional(),
});

/** O que o aluno pode alterar nos próprios dados: telefone e observações. */
const updateMeSchema = z.object({
  telefone: z.string().trim().nullable().optional(),
  observacoes: z.string().trim().nullable().optional(),
});

function publicStudent(s: {
  id: string; nomeCompleto: string; email: string; telefone: string | null;
  dataNascimento: Date; sexo: string; alturaCm: number | null; observacoes: string | null;
  objetivo: string | null;
  fotoUrl: string | null; status: string; createdAt: Date; updatedAt: Date;
  /** Data da avaliação mais recente do aluno (só na listagem GET /). */
  lastAssessmentAt?: Date | null;
}) {
  return { ...s };
}

studentsRouter.use(authenticate);

/** Aluno autenticado: apenas os próprios dados. */
studentsRouter.get("/me", async (req, res, next) => {
  try {
    if (req.user!.role !== "ALUNO" || !req.user!.studentId) {
      throw new AppError("Acesso negado.", 403);
    }
    const student = await prisma.student.findUnique({ where: { id: req.user!.studentId } });
    if (!student) throw new AppError("Aluno não encontrado.", 404);
    res.json(publicStudent(student));
  } catch (err) {
    next(err);
  }
});

studentsRouter.put("/me", validateBody(updateMeSchema), async (req, res, next) => {
  try {
    if (req.user!.role !== "ALUNO" || !req.user!.studentId) {
      throw new AppError("Acesso negado.", 403);
    }
    const updated = await prisma.student.update({
      where: { id: req.user!.studentId },
      data: req.body as z.infer<typeof updateMeSchema>,
    });
    res.json(publicStudent(updated));
  } catch (err) {
    next(err);
  }
});

// --- A partir daqui, apenas o nutricionista ---

studentsRouter.get("/", requireNutritionist, async (req, res, next) => {
  try {
    const status = typeof req.query.status === "string" ? req.query.status : undefined;
    const busca = typeof req.query.busca === "string" ? req.query.busca : undefined;
    const students = await prisma.student.findMany({
      where: {
        ...(status === "ATIVO" || status === "INATIVO" ? { status: status as "ATIVO" | "INATIVO" } : {}),
        ...(busca
          ? { OR: [{ nomeCompleto: { contains: busca, mode: "insensitive" } }, { email: { contains: busca, mode: "insensitive" } }] }
          : {}),
      },
      orderBy: { nomeCompleto: "asc" },
      include: { assessments: { orderBy: { data: "desc" }, take: 1, select: { data: true } } },
    });
    res.json(students.map(({ assessments, ...s }) => publicStudent({
      ...s,
      lastAssessmentAt: assessments[0]?.data ?? null,
    })));
  } catch (err) {
    next(err);
  }
});

studentsRouter.get("/:id", requireNutritionist, validateParams(idParam), async (req, res, next) => {
  try {
    const student = await prisma.student.findUnique({ where: { id: req.params.id } });
    if (!student) throw new AppError("Aluno não encontrado.", 404);
    res.json(publicStudent(student));
  } catch (err) {
    next(err);
  }
});

studentsRouter.post("/", requireNutritionist, validateBody(createStudentSchema), async (req, res, next) => {
  try {
    const { senha, ...dados } = req.body as z.infer<typeof createStudentSchema>;
    const existente = await prisma.student.findUnique({ where: { email: dados.email } });
    if (existente) throw new AppError("Já existe um aluno com este e-mail.", 409);
    const senhaGerada = senha ?? crypto.randomBytes(6).toString("hex");
    const senhaHash = await bcrypt.hash(senhaGerada, 10);
    const student = await prisma.student.create({
      data: { ...dados, credential: { create: { senhaHash } } },
    });
    res.status(201).json({
      ...publicStudent(student),
      // Devolvida apenas na criação, para o nutricionista repassar ao aluno.
      ...(senha ? {} : { senhaTemporaria: senhaGerada }),
    });
  } catch (err) {
    next(err);
  }
});

studentsRouter.put("/:id", requireNutritionist, validateParams(idParam), validateBody(updateStudentSchema), async (req, res, next) => {
  try {
    const { senha, ...dados } = req.body as z.infer<typeof updateStudentSchema>;
    const student = await prisma.student.findUnique({ where: { id: req.params.id } });
    if (!student) throw new AppError("Aluno não encontrado.", 404);
    if (dados.email && dados.email !== student.email) {
      const conflito = await prisma.student.findUnique({ where: { email: dados.email } });
      if (conflito) throw new AppError("Já existe um aluno com este e-mail.", 409);
    }
    const updated = await prisma.student.update({ where: { id: req.params.id }, data: dados });
    if (senha) {
      const senhaHash = await bcrypt.hash(senha, 10);
      await prisma.studentCredential.upsert({
        where: { studentId: req.params.id },
        update: { senhaHash },
        create: { studentId: req.params.id, senhaHash },
      });
    }
    res.json(publicStudent(updated));
  } catch (err) {
    next(err);
  }
});

studentsRouter.delete("/:id", requireNutritionist, validateParams(idParam), async (req, res, next) => {
  try {
    const student = await prisma.student.findUnique({ where: { id: req.params.id } });
    if (!student) throw new AppError("Aluno não encontrado.", 404);
    await prisma.student.delete({ where: { id: req.params.id } });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

// Helper exportado para uso interno (não é rota): garante que aluno só veja o próprio id.
export { assertOwnStudent };
