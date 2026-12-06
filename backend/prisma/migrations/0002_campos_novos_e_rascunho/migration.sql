-- AlterEnum
ALTER TYPE "StatusPlano" ADD VALUE 'RASCUNHO';

-- AlterTable
ALTER TABLE "Student" ADD COLUMN     "objetivo" TEXT;

-- AlterTable
ALTER TABLE "MealPlan" ADD COLUMN     "dataInicio" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "File" ADD COLUMN     "categoriaDocumento" TEXT;

-- AlterTable
ALTER TABLE "Settings" ADD COLUMN     "endereco" TEXT,
ADD COLUMN     "nomeClinica" TEXT;
