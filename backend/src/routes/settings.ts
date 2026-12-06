import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { authenticate, requireNutritionist } from "../lib/auth";
import { validateBody } from "../middleware/validate";

export const settingsRouter = Router();

const settingsSchema = z.object({
  nomeProfissional: z.string().trim().optional(),
  crn: z.string().trim().optional(),
  nomeClinica: z.string().trim().optional(),
  endereco: z.string().trim().optional(),
  telefone: z.string().trim().optional(),
  email: z.string().trim().email("Informe um e-mail válido.").optional(),
  fotoUrl: z.string().trim().optional(),
  logoUrl: z.string().trim().optional(),
  dadosPdf: z.string().trim().optional(),
  rodape: z.string().trim().optional(),
});

settingsRouter.use(authenticate, requireNutritionist);

settingsRouter.get("/", async (req, res, next) => {
  try {
    const settings = await prisma.settings.findUnique({ where: { nutritionistId: req.user!.id } });
    res.json(
      settings ?? {
        nutritionistId: req.user!.id,
        nomeProfissional: null, crn: null, nomeClinica: null, endereco: null, telefone: null, email: null,
        fotoUrl: null, logoUrl: null, dadosPdf: null, rodape: null,
      },
    );
  } catch (err) {
    next(err);
  }
});

settingsRouter.put("/", validateBody(settingsSchema), async (req, res, next) => {
  try {
    const dados = req.body as z.infer<typeof settingsSchema>;
    const settings = await prisma.settings.upsert({
      where: { nutritionistId: req.user!.id },
      update: dados,
      create: { nutritionistId: req.user!.id, ...dados },
    });
    res.json(settings);
  } catch (err) {
    next(err);
  }
});
