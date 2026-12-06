-- AlterTable
ALTER TABLE "File" ADD COLUMN     "mealPlanId" TEXT;

-- AddForeignKey
ALTER TABLE "File" ADD CONSTRAINT "File_mealPlanId_fkey" FOREIGN KEY ("mealPlanId") REFERENCES "MealPlan"("id") ON DELETE SET NULL ON UPDATE CASCADE;

