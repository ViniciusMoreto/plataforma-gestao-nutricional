import crypto from "crypto";
import fs from "fs";
import path from "path";
import multer from "multer";
import { AppError } from "../middleware/errorHandler";

export const UPLOAD_DIR = process.env.UPLOAD_DIR ?? "uploads";

export const ALLOWED_MIME_TYPES = [
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

const EXT_BY_MIME: Record<string, string> = {
  "application/pdf": ".pdf",
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
};

/** Nome seguro: uuid + extensão derivada do MIME (nunca o nome enviado). */
function safeFilename(_req: unknown, file: Express.Multer.File, cb: (err: Error | null, name: string) => void): void {
  const ext = EXT_BY_MIME[file.mimetype] ?? path.extname(file.originalname).toLowerCase();
  cb(null, `${crypto.randomUUID()}${ext}`);
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    const dir = path.resolve(UPLOAD_DIR);
    fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: safeFilename,
});

function fileFilter(_req: unknown, file: Express.Multer.File, cb: multer.FileFilterCallback): void {
  if ((ALLOWED_MIME_TYPES as readonly string[]).includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new AppError("Tipo de arquivo não permitido. Envie PDF, JPG, PNG ou WebP.", 400));
  }
}

export const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 10 * 1024 * 1024, files: 1 }, // 10 MB
});

/** Caminho relativo armazenado no banco (ex.: uploads/<uuid>.pdf). */
export function relativeUploadPath(filename: string): string {
  return path.join(UPLOAD_DIR, filename).replace(/\\/g, "/");
}

export function absoluteUploadPath(caminho: string): string {
  return path.isAbsolute(caminho) ? caminho : path.resolve(caminho);
}

export function deleteUploadFile(caminho: string): void {
  try {
    const abs = absoluteUploadPath(caminho);
    // Segurança: só apaga dentro do diretório de uploads.
    const root = path.resolve(UPLOAD_DIR);
    if (!abs.startsWith(root + path.sep)) return;
    if (fs.existsSync(abs)) fs.unlinkSync(abs);
  } catch {
    // Falha ao apagar o arquivo não deve quebrar a exclusão do registro.
  }
}
