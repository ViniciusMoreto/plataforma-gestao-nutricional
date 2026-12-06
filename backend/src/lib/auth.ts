import { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { AppError } from "../middleware/errorHandler";

export type Role = "NUTRICIONISTA" | "ALUNO";

export interface AuthUser {
  id: string;
  role: Role;
  email: string;
  /** Preenchido apenas para alunos: id do Student. */
  studentId?: string;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

const JWT_SECRET = () => {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error("JWT_SECRET não configurado no ambiente.");
  return secret;
};

export function gerarToken(user: AuthUser): string {
  return jwt.sign(
    { sub: user.id, role: user.role, email: user.email, studentId: user.studentId },
    JWT_SECRET(),
    { expiresIn: (process.env.JWT_EXPIRES_IN ?? "7d") as jwt.SignOptions["expiresIn"] },
  );
}

export function validarToken(token: string): AuthUser {
  const decoded = jwt.verify(token, JWT_SECRET()) as jwt.JwtPayload;
  if (!decoded.sub || !decoded.role || !decoded.email) {
    throw new AppError("Token inválido.", 401);
  }
  return {
    id: String(decoded.sub),
    role: decoded.role as Role,
    email: String(decoded.email),
    studentId: decoded.studentId ? String(decoded.studentId) : undefined,
  };
}

/** Exige um JWT válido no cabeçalho Authorization: Bearer <token>. */
export function authenticate(req: Request, _res: Response, next: NextFunction): void {
  try {
    const header = req.headers.authorization;
    if (!header?.startsWith("Bearer ")) {
      throw new AppError("Autenticação necessária.", 401);
    }
    req.user = validarToken(header.slice("Bearer ".length).trim());
    next();
  } catch (err) {
    next(err instanceof AppError ? err : new AppError("Token inválido ou expirado.", 401));
  }
}

/**
 * Como `authenticate`, mas aceita o JWT também por query string (`?token=...`).
 * Uso restrito ao endpoint de download de arquivo (GET /files/:id/download):
 * links <img src> e <a href> não enviam cabeçalho Authorization, então o
 * token precisa ir na URL. O token passa pela MESMA verificação (validarToken)
 * e tem o MESMO 401 quando ausente/inválido/expirado. Não usar em outras rotas.
 */
export function authenticateWithQueryToken(req: Request, _res: Response, next: NextFunction): void {
  try {
    const header = req.headers.authorization;
    if (header?.startsWith("Bearer ")) {
      req.user = validarToken(header.slice("Bearer ".length).trim());
      next();
      return;
    }
    const queryToken = req.query.token;
    if (typeof queryToken !== "string" || !queryToken) {
      throw new AppError("Autenticação necessária.", 401);
    }
    req.user = validarToken(queryToken);
    next();
  } catch (err) {
    next(err instanceof AppError ? err : new AppError("Token inválido ou expirado.", 401));
  }
}

/** Exige um dos papéis informados (após authenticate). */
export function requireRole(...roles: Role[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) return next(new AppError("Autenticação necessária.", 401));
    if (!roles.includes(req.user.role)) {
      return next(new AppError("Acesso negado: permissão insuficiente.", 403));
    }
    next();
  };
}

export const requireNutritionist = requireRole("NUTRICIONISTA");
export const requireStudent = requireRole("ALUNO");

/**
 * Garante que um aluno só acesse recursos do próprio studentId.
 * Nutricionista passa livremente. Lança 403 caso contrário.
 */
export function assertOwnStudent(req: Request, studentId: string): void {
  if (!req.user) throw new AppError("Autenticação necessária.", 401);
  if (req.user.role === "ALUNO" && req.user.studentId !== studentId) {
    throw new AppError("Acesso negado: você só pode acessar os seus próprios dados.", 403);
  }
}
