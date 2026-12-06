-- CreateEnum
CREATE TYPE "Sexo" AS ENUM ('MASCULINO', 'FEMININO', 'OUTRO');

-- CreateEnum
CREATE TYPE "StatusAluno" AS ENUM ('ATIVO', 'INATIVO');

-- CreateEnum
CREATE TYPE "StatusPlano" AS ENUM ('ATIVO', 'ARQUIVADO');

-- CreateEnum
CREATE TYPE "TipoArquivo" AS ENUM ('PLANO', 'DOCUMENTO', 'FOTO');

-- CreateEnum
CREATE TYPE "CategoriaFoto" AS ENUM ('FRENTE', 'COSTAS', 'LATERAL', 'OUTRA');

-- CreateEnum
CREATE TYPE "TipoReset" AS ENUM ('NUTRICIONISTA', 'ALUNO');

-- CreateTable
CREATE TABLE "Nutritionist" (
    "id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "senhaHash" TEXT NOT NULL,
    "crn" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Nutritionist_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Student" (
    "id" TEXT NOT NULL,
    "nomeCompleto" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "telefone" TEXT,
    "dataNascimento" TIMESTAMP(3) NOT NULL,
    "sexo" "Sexo" NOT NULL,
    "alturaCm" DOUBLE PRECISION,
    "observacoes" TEXT,
    "fotoUrl" TEXT,
    "status" "StatusAluno" NOT NULL DEFAULT 'ATIVO',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Student_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StudentCredential" (
    "id" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "senhaHash" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StudentCredential_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Assessment" (
    "id" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "data" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "pesoKg" DOUBLE PRECISION NOT NULL,
    "alturaCm" DOUBLE PRECISION NOT NULL,
    "idade" INTEGER NOT NULL,
    "imc" DOUBLE PRECISION NOT NULL,
    "classificacaoImc" TEXT NOT NULL,
    "pescoco" DOUBLE PRECISION,
    "ombros" DOUBLE PRECISION,
    "torax" DOUBLE PRECISION,
    "cintura" DOUBLE PRECISION,
    "abdomen" DOUBLE PRECISION,
    "quadril" DOUBLE PRECISION,
    "bracoDireito" DOUBLE PRECISION,
    "bracoEsquerdo" DOUBLE PRECISION,
    "bracoRelaxadoDireito" DOUBLE PRECISION,
    "bracoRelaxadoEsquerdo" DOUBLE PRECISION,
    "bracoContraidoDireito" DOUBLE PRECISION,
    "bracoContraidoEsquerdo" DOUBLE PRECISION,
    "antebracoDireito" DOUBLE PRECISION,
    "antebracoEsquerdo" DOUBLE PRECISION,
    "punhoDireito" DOUBLE PRECISION,
    "punhoEsquerdo" DOUBLE PRECISION,
    "coxaDireita" DOUBLE PRECISION,
    "coxaEsquerda" DOUBLE PRECISION,
    "coxaProximalDireita" DOUBLE PRECISION,
    "coxaProximalEsquerda" DOUBLE PRECISION,
    "panturrilhaDireita" DOUBLE PRECISION,
    "panturrilhaEsquerda" DOUBLE PRECISION,
    "tricipital" DOUBLE PRECISION,
    "bicipital" DOUBLE PRECISION,
    "subescapular" DOUBLE PRECISION,
    "suprailica" DOUBLE PRECISION,
    "abdominal" DOUBLE PRECISION,
    "coxa" DOUBLE PRECISION,
    "peitoral" DOUBLE PRECISION,
    "axilarMedia" DOUBLE PRECISION,
    "percentualGordura" DOUBLE PRECISION,
    "massaGordaKg" DOUBLE PRECISION,
    "massaMagraKg" DOUBLE PRECISION,
    "massaMuscularKg" DOUBLE PRECISION,
    "aguaCorporalPct" DOUBLE PRECISION,
    "gorduraVisceral" DOUBLE PRECISION,
    "tmbKcal" DOUBLE PRECISION,
    "percentualMassaMagra" DOUBLE PRECISION,
    "rcq" DOUBLE PRECISION,
    "somaDobras" DOUBLE PRECISION,
    "densidadeCorporal" DOUBLE PRECISION,
    "cmbDireito" DOUBLE PRECISION,
    "cmbEsquerdo" DOUBLE PRECISION,
    "mediaCmb" DOUBLE PRECISION,
    "ambDireito" DOUBLE PRECISION,
    "ambEsquerdo" DOUBLE PRECISION,
    "mediaAmb" DOUBLE PRECISION,
    "agbDireito" DOUBLE PRECISION,
    "agbEsquerdo" DOUBLE PRECISION,
    "mediaAgb" DOUBLE PRECISION,
    "observacoes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Assessment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MealPlan" (
    "id" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "titulo" TEXT NOT NULL,
    "dataCriacao" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "dataValidade" TIMESTAMP(3),
    "status" "StatusPlano" NOT NULL DEFAULT 'ATIVO',
    "orientacoesGerais" TEXT,
    "recomendacoes" TEXT,
    "substituicoes" TEXT,
    "observacoes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MealPlan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Meal" (
    "id" TEXT NOT NULL,
    "mealPlanId" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "horario" TEXT NOT NULL,
    "ordem" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Meal_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Food" (
    "id" TEXT NOT NULL,
    "mealId" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "quantidade" DOUBLE PRECISION NOT NULL,
    "unidade" TEXT NOT NULL,
    "observacoes" TEXT,
    "ordem" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Food_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "File" (
    "id" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "assessmentId" TEXT,
    "uploadedById" TEXT,
    "titulo" TEXT NOT NULL,
    "descricao" TEXT,
    "tipo" "TipoArquivo" NOT NULL,
    "categoriaFoto" "CategoriaFoto",
    "data" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "caminho" TEXT NOT NULL,
    "nomeOriginal" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "tamanhoBytes" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "File_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Settings" (
    "id" TEXT NOT NULL,
    "nutritionistId" TEXT NOT NULL,
    "nomeProfissional" TEXT,
    "crn" TEXT,
    "telefone" TEXT,
    "email" TEXT,
    "fotoUrl" TEXT,
    "logoUrl" TEXT,
    "dadosPdf" TEXT,
    "rodape" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PasswordResetToken" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "tipo" "TipoReset" NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "usedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PasswordResetToken_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Nutritionist_email_key" ON "Nutritionist"("email");

-- CreateIndex
CREATE UNIQUE INDEX "Student_email_key" ON "Student"("email");

-- CreateIndex
CREATE UNIQUE INDEX "StudentCredential_studentId_key" ON "StudentCredential"("studentId");

-- CreateIndex
CREATE INDEX "Assessment_studentId_data_idx" ON "Assessment"("studentId", "data");

-- CreateIndex
CREATE INDEX "MealPlan_studentId_status_idx" ON "MealPlan"("studentId", "status");

-- CreateIndex
CREATE INDEX "Meal_mealPlanId_ordem_idx" ON "Meal"("mealPlanId", "ordem");

-- CreateIndex
CREATE INDEX "Food_mealId_ordem_idx" ON "Food"("mealId", "ordem");

-- CreateIndex
CREATE INDEX "File_studentId_data_idx" ON "File"("studentId", "data");

-- CreateIndex
CREATE UNIQUE INDEX "Settings_nutritionistId_key" ON "Settings"("nutritionistId");

-- CreateIndex
CREATE UNIQUE INDEX "PasswordResetToken_tokenHash_key" ON "PasswordResetToken"("tokenHash");

-- CreateIndex
CREATE INDEX "PasswordResetToken_email_expiresAt_idx" ON "PasswordResetToken"("email", "expiresAt");

-- AddForeignKey
ALTER TABLE "StudentCredential" ADD CONSTRAINT "StudentCredential_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Assessment" ADD CONSTRAINT "Assessment_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MealPlan" ADD CONSTRAINT "MealPlan_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Meal" ADD CONSTRAINT "Meal_mealPlanId_fkey" FOREIGN KEY ("mealPlanId") REFERENCES "MealPlan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Food" ADD CONSTRAINT "Food_mealId_fkey" FOREIGN KEY ("mealId") REFERENCES "Meal"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "File" ADD CONSTRAINT "File_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "File" ADD CONSTRAINT "File_assessmentId_fkey" FOREIGN KEY ("assessmentId") REFERENCES "Assessment"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "File" ADD CONSTRAINT "File_uploadedById_fkey" FOREIGN KEY ("uploadedById") REFERENCES "Nutritionist"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Settings" ADD CONSTRAINT "Settings_nutritionistId_fkey" FOREIGN KEY ("nutritionistId") REFERENCES "Nutritionist"("id") ON DELETE CASCADE ON UPDATE CASCADE;

