import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { assertOwnStudent, authenticate, requireNutritionist } from "../lib/auth";
import { validateBody, validateParams } from "../middleware/validate";
import { AppError } from "../middleware/errorHandler";

export const mealPlansRouter = Router();

const idParam = z.object({ id: z.string().min(1, "Informe o id.") });

const foodSchema = z.object({
  nome: z.string().trim().min(1, "Informe o nome do alimento."),
  quantidade: z.number().positive("Informe uma quantidade válida."),
  unidade: z.string().trim().min(1, "Informe a unidade (ex.: g, ml, unidade)."),
  observacoes: z.string().trim().optional(),
});

const mealSchema = z.object({
  nome: z.string().trim().min(1, "Informe o nome da refeição."),
  horario: z.string().trim().min(1, "Informe o horário da refeição."),
  ordem: z.number().int().min(0).optional().default(0),
  alimentos: z.array(foodSchema).default([]),
});

const createMealPlanSchema = z.object({
  studentId: z.string().min(1, "Informe o aluno."),
  titulo: z.string().trim().min(2, "Informe o título do plano."),
  dataInicio: z.coerce.date().optional(),
  dataValidade: z.coerce.date().optional(),
  status: z.enum(["ATIVO", "RASCUNHO", "ARQUIVADO"]).optional().default("ATIVO"),
  orientacoesGerais: z.string().trim().optional(),
  recomendacoes: z.string().trim().optional(),
  substituicoes: z.string().trim().optional(),
  observacoes: z.string().trim().optional(),
  refeicoes: z.array(mealSchema).default([]),
});

const updateMealPlanSchema = z.object({
  titulo: z.string().trim().min(2).optional(),
  dataInicio: z.coerce.date().nullable().optional(),
  dataValidade: z.coerce.date().nullable().optional(),
  status: z.enum(["ATIVO", "RASCUNHO", "ARQUIVADO"]).optional(),
  orientacoesGerais: z.string().trim().nullable().optional(),
  recomendacoes: z.string().trim().nullable().optional(),
  substituicoes: z.string().trim().nullable().optional(),
  observacoes: z.string().trim().nullable().optional(),
  refeicoes: z.array(mealSchema).optional(),
});

const includeMeals = { meals: { include: { foods: { orderBy: { ordem: "asc" as const } } }, orderBy: { ordem: "asc" as const } } };

/** Ao ativar um plano, arquiva os demais planos ativos do aluno. */
async function arquivarOutrosAtivos(studentId: string, excetoId?: string): Promise<void> {
  await prisma.mealPlan.updateMany({
    where: { studentId, status: "ATIVO", ...(excetoId ? { id: { not: excetoId } } : {}) },
    data: { status: "ARQUIVADO" },
  });
}

mealPlansRouter.use(authenticate);

mealPlansRouter.get("/", async (req, res, next) => {
  try {
    const studentIdParam = typeof req.query.studentId === "string" ? req.query.studentId : undefined;
    if (req.user!.role === "ALUNO") {
      const studentId = req.user!.studentId!;
      res.json(await prisma.mealPlan.findMany({ where: { studentId }, include: includeMeals, orderBy: { dataCriacao: "desc" } }));
      return;
    }
    if (!studentIdParam) throw new AppError("Informe o aluno (studentId).", 400);
    res.json(await prisma.mealPlan.findMany({ where: { studentId: studentIdParam }, include: includeMeals, orderBy: { dataCriacao: "desc" } }));
  } catch (err) {
    next(err);
  }
});

mealPlansRouter.get("/:id", validateParams(idParam), async (req, res, next) => {
  try {
    const plan = await prisma.mealPlan.findUnique({ where: { id: req.params.id }, include: includeMeals });
    if (!plan) throw new AppError("Plano alimentar não encontrado.", 404);
    assertOwnStudent(req, plan.studentId);
    res.json(plan);
  } catch (err) {
    next(err);
  }
});

mealPlansRouter.post("/", requireNutritionist, validateBody(createMealPlanSchema), async (req, res, next) => {
  try {
    const dados = req.body as z.infer<typeof createMealPlanSchema>;
    const student = await prisma.student.findUnique({ where: { id: dados.studentId } });
    if (!student) throw new AppError("Aluno não encontrado.", 404);
    const plan = await prisma.$transaction(async (tx) => {
      if (dados.status === "ATIVO") await arquivarOutrosAtivos(dados.studentId);
      return tx.mealPlan.create({
        data: {
          studentId: dados.studentId,
          titulo: dados.titulo,
          dataInicio: dados.dataInicio,
          dataValidade: dados.dataValidade,
          status: dados.status,
          orientacoesGerais: dados.orientacoesGerais,
          recomendacoes: dados.recomendacoes,
          substituicoes: dados.substituicoes,
          observacoes: dados.observacoes,
          meals: {
            create: dados.refeicoes.map((refeicao, i) => ({
              nome: refeicao.nome,
              horario: refeicao.horario,
              ordem: refeicao.ordem ?? i,
              foods: {
                create: refeicao.alimentos.map((alimento, j) => ({
                  nome: alimento.nome,
                  quantidade: alimento.quantidade,
                  unidade: alimento.unidade,
                  observacoes: alimento.observacoes,
                  ordem: j,
                })),
              },
            })),
          },
        },
        include: includeMeals,
      });
    });
    res.status(201).json(plan);
  } catch (err) {
    next(err);
  }
});

mealPlansRouter.put("/:id", requireNutritionist, validateParams(idParam), validateBody(updateMealPlanSchema), async (req, res, next) => {
  try {
    const existente = await prisma.mealPlan.findUnique({ where: { id: req.params.id } });
    if (!existente) throw new AppError("Plano alimentar não encontrado.", 404);
    const dados = req.body as z.infer<typeof updateMealPlanSchema>;
    const updated = await prisma.$transaction(async (tx) => {
      if (dados.status === "ATIVO") await arquivarOutrosAtivos(existente.studentId, existente.id);
      const { refeicoes, ...resto } = dados;
      const plan = await tx.mealPlan.update({ where: { id: req.params.id }, data: resto });
      if (refeicoes !== undefined) {
        await tx.meal.deleteMany({ where: { mealPlanId: req.params.id } });
        for (let i = 0; i < refeicoes.length; i++) {
          const refeicao = refeicoes[i];
          await tx.meal.create({
            data: {
              mealPlanId: req.params.id,
              nome: refeicao.nome,
              horario: refeicao.horario,
              ordem: refeicao.ordem ?? i,
              foods: {
                create: refeicao.alimentos.map((alimento, j) => ({
                  nome: alimento.nome,
                  quantidade: alimento.quantidade,
                  unidade: alimento.unidade,
                  observacoes: alimento.observacoes,
                  ordem: j,
                })),
              },
            },
          });
        }
      }
      return tx.mealPlan.findUnique({ where: { id: req.params.id }, include: includeMeals });
    });
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

mealPlansRouter.delete("/:id", requireNutritionist, validateParams(idParam), async (req, res, next) => {
  try {
    const existente = await prisma.mealPlan.findUnique({ where: { id: req.params.id } });
    if (!existente) throw new AppError("Plano alimentar não encontrado.", 404);
    await prisma.mealPlan.delete({ where: { id: req.params.id } });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});
