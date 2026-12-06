import crypto from "crypto";
import { Router } from "express";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { authenticate, gerarToken } from "../lib/auth";
import { validateBody } from "../middleware/validate";
import { AppError } from "../middleware/errorHandler";

export const authRouter = Router();

const setupSchema = z.object({
  nome: z.string().trim().min(2, "Informe o nome completo."),
  email: z.string().trim().toLowerCase().email("Informe um e-mail válido."),
  senha: z.string().min(8, "A senha deve ter ao menos 8 caracteres."),
  crn: z.string().trim().optional(),
});

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Informe um e-mail válido."),
  senha: z.string().min(1, "Informe a senha."),
});

const forgotSchema = z.object({
  email: z.string().trim().toLowerCase().email("Informe um e-mail válido."),
  tipo: z.enum(["NUTRICIONISTA", "ALUNO"]).optional().default("NUTRICIONISTA"),
});

const resetSchema = z.object({
  token: z.string().min(1, "Informe o token."),
  novaSenha: z.string().min(8, "A nova senha deve ter ao menos 8 caracteres."),
});

const changeSchema = z.object({
  senhaAtual: z.string().min(1, "Informe a senha atual."),
  novaSenha: z.string().min(8, "A nova senha deve ter ao menos 8 caracteres."),
});

function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

/** Informa se o primeiro acesso já foi feito, sem expor nenhum dado. */
authRouter.get("/setup-status", async (_req, res, next) => {
  try {
    const existente = await prisma.nutritionist.findFirst();
    res.json({ setupDone: !!existente });
  } catch (err) {
    next(err);
  }
});

/** Cria o nutricionista único. Recusa se já existir um. */
authRouter.post("/setup", validateBody(setupSchema), async (req, res, next) => {
  try {
    const existente = await prisma.nutritionist.findFirst();
    if (existente) throw new AppError("Já existe um nutricionista cadastrado.", 409);
    const { nome, email, senha, crn } = req.body as z.infer<typeof setupSchema>;
    const senhaHash = await bcrypt.hash(senha, 10);
    const nutritionist = await prisma.nutritionist.create({
      data: { nome, email, senhaHash, crn },
    });
    await prisma.settings.create({ data: { nutritionistId: nutritionist.id, nomeProfissional: nome, crn, email } });
    res.status(201).json({
      nutricionista: { id: nutritionist.id, nome: nutritionist.nome, email: nutritionist.email, crn: nutritionist.crn },
    });
  } catch (err) {
    next(err);
  }
});

/** Login do nutricionista por e-mail/senha. */
authRouter.post("/login", validateBody(loginSchema), async (req, res, next) => {
  try {
    const { email, senha } = req.body as z.infer<typeof loginSchema>;
    const nutritionist = await prisma.nutritionist.findUnique({ where: { email } });
    if (!nutritionist || !(await bcrypt.compare(senha, nutritionist.senhaHash))) {
      throw new AppError("E-mail ou senha inválidos.", 401);
    }
    const token = gerarToken({ id: nutritionist.id, role: "NUTRICIONISTA", email: nutritionist.email });
    res.json({
      token,
      usuario: { id: nutritionist.id, nome: nutritionist.nome, email: nutritionist.email, papel: "NUTRICIONISTA" as const },
    });
  } catch (err) {
    next(err);
  }
});

/** Login do aluno por e-mail/senha. */
authRouter.post("/login-aluno", validateBody(loginSchema), async (req, res, next) => {
  try {
    const { email, senha } = req.body as z.infer<typeof loginSchema>;
    const student = await prisma.student.findUnique({
      where: { email },
      include: { credential: true },
    });
    if (!student || !student.credential || student.status !== "ATIVO") {
      throw new AppError("E-mail ou senha inválidos.", 401);
    }
    if (!(await bcrypt.compare(senha, student.credential.senhaHash))) {
      throw new AppError("E-mail ou senha inválidos.", 401);
    }
    const token = gerarToken({ id: student.id, role: "ALUNO", email: student.email, studentId: student.id });
    res.json({
      token,
      usuario: { id: student.id, nome: student.nomeCompleto, email: student.email, papel: "ALUNO" as const },
    });
  } catch (err) {
    next(err);
  }
});

/**
 * Login único (nutricionista ou aluno) por e-mail/senha — um só formulário
 * em /login. Procura primeiro o nutricionista e, se não for ele, o aluno.
 * A mensagem de erro é sempre genérica, sem revelar se o e-mail existe
 * nem qual tipo de conta é. Não há credencial pré-definida: o e-mail/senha
 * do nutricionista continuam sendo os criados no primeiro acesso (/setup).
 */
authRouter.post("/entrar", validateBody(loginSchema), async (req, res, next) => {
  try {
    const { email, senha } = req.body as z.infer<typeof loginSchema>;
    const nutritionist = await prisma.nutritionist.findUnique({ where: { email } });
    if (nutritionist) {
      if (!(await bcrypt.compare(senha, nutritionist.senhaHash))) {
        throw new AppError("E-mail ou senha inválidos.", 401);
      }
      const token = gerarToken({ id: nutritionist.id, role: "NUTRICIONISTA", email: nutritionist.email });
      res.json({
        token,
        usuario: { id: nutritionist.id, nome: nutritionist.nome, email: nutritionist.email, papel: "NUTRICIONISTA" as const },
      });
      return;
    }
    const student = await prisma.student.findUnique({
      where: { email },
      include: { credential: true },
    });
    if (!student || !student.credential || student.status !== "ATIVO") {
      throw new AppError("E-mail ou senha inválidos.", 401);
    }
    if (!(await bcrypt.compare(senha, student.credential.senhaHash))) {
      throw new AppError("E-mail ou senha inválidos.", 401);
    }
    const token = gerarToken({ id: student.id, role: "ALUNO", email: student.email, studentId: student.id });
    res.json({
      token,
      usuario: { id: student.id, nome: student.nomeCompleto, email: student.email, papel: "ALUNO" as const },
    });
  } catch (err) {
    next(err);
  }
});

/**
 * Recuperação de senha: gera token com expiração (1h) e o salva (hash) no banco.
 * Não há envio real de e-mail nesta versão — a resposta é sempre genérica,
 * para não revelar se o e-mail existe. Em desenvolvimento, o token é
 * registrado no log do servidor para permitir o teste do fluxo.
 */
authRouter.post("/forgot-password", validateBody(forgotSchema), async (req, res, next) => {
  try {
    const { email, tipo } = req.body as z.infer<typeof forgotSchema>;
    const existe =
      tipo === "NUTRICIONISTA"
        ? await prisma.nutritionist.findUnique({ where: { email } })
        : await prisma.student.findUnique({ where: { email } });
    if (existe) {
      const token = crypto.randomBytes(32).toString("hex");
      await prisma.passwordResetToken.create({
        data: {
          email,
          tipo,
          tokenHash: hashToken(token),
          expiresAt: new Date(Date.now() + 60 * 60 * 1000),
        },
      });
      if (process.env.NODE_ENV !== "production") {
        console.log(`[dev] Token de redefinição de senha para ${email} (${tipo}): ${token}`);
      }
    }
    res.json({ mensagem: "Se o e-mail estiver cadastrado, você receberá as instruções para redefinir a senha." });
  } catch (err) {
    next(err);
  }
});

authRouter.post("/reset-password", validateBody(resetSchema), async (req, res, next) => {
  try {
    const { token, novaSenha } = req.body as z.infer<typeof resetSchema>;
    const registro = await prisma.passwordResetToken.findUnique({ where: { tokenHash: hashToken(token) } });
    if (!registro || registro.usedAt || registro.expiresAt < new Date()) {
      throw new AppError("Token inválido ou expirado.", 400);
    }
    const senhaHash = await bcrypt.hash(novaSenha, 10);
    if (registro.tipo === "NUTRICIONISTA") {
      await prisma.nutritionist.update({ where: { email: registro.email }, data: { senhaHash } });
    } else {
      const student = await prisma.student.findUnique({ where: { email: registro.email } });
      if (!student) throw new AppError("Token inválido ou expirado.", 400);
      await prisma.studentCredential.upsert({
        where: { studentId: student.id },
        update: { senhaHash },
        create: { studentId: student.id, senhaHash },
      });
    }
    await prisma.passwordResetToken.update({ where: { id: registro.id }, data: { usedAt: new Date() } });
    res.json({ mensagem: "Senha redefinida com sucesso." });
  } catch (err) {
    next(err);
  }
});

/** Troca de senha do usuário autenticado (nutricionista ou aluno). */
authRouter.post("/change-password", authenticate, validateBody(changeSchema), async (req, res, next) => {
  try {
    const { senhaAtual, novaSenha } = req.body as z.infer<typeof changeSchema>;
    const user = req.user!;
    const senhaHash = await bcrypt.hash(novaSenha, 10);
    if (user.role === "NUTRICIONISTA") {
      const nutritionist = await prisma.nutritionist.findUnique({ where: { id: user.id } });
      if (!nutritionist || !(await bcrypt.compare(senhaAtual, nutritionist.senhaHash))) {
        throw new AppError("Senha atual incorreta.", 401);
      }
      await prisma.nutritionist.update({ where: { id: user.id }, data: { senhaHash } });
    } else {
      const credential = await prisma.studentCredential.findUnique({ where: { studentId: user.studentId } });
      if (!credential || !(await bcrypt.compare(senhaAtual, credential.senhaHash))) {
        throw new AppError("Senha atual incorreta.", 401);
      }
      await prisma.studentCredential.update({ where: { studentId: user.studentId }, data: { senhaHash } });
    }
    res.json({ mensagem: "Senha alterada com sucesso." });
  } catch (err) {
    next(err);
  }
});
