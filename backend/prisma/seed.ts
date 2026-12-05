// Seed — NÃO cria dados fictícios.
// Este seed não cria alunos, avaliações, planos nem arquivos.
// Apenas garante que, se já existir um nutricionista cadastrado (via
// POST /api/auth/setup), exista uma linha de Settings vinculada a ele.
// Rode com: npm run seed
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main(): Promise<void> {
  const nutritionist = await prisma.nutritionist.findFirst();
  if (!nutritionist) {
    console.log("Nenhum nutricionista cadastrado. Nada a semear.");
    console.log("Cadastre o nutricionista primeiro via POST /api/auth/setup.");
    return;
  }
  await prisma.settings.upsert({
    where: { nutritionistId: nutritionist.id },
    update: {},
    create: { nutritionistId: nutritionist.id },
  });
  console.log(`Settings garantida para o nutricionista ${nutritionist.email}.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
