import { Router } from "express";
import { prisma } from "../lib/prisma";
import { authenticate, requireNutritionist } from "../lib/auth";
import { serializeAssessment } from "./assessments";

export const dashboardRouter = Router();

dashboardRouter.use(authenticate, requireNutritionist);

dashboardRouter.get("/", async (_req, res, next) => {
  try {
    const agora = new Date();
    const sessentaDiasAtras = new Date(agora);
    sessentaDiasAtras.setDate(agora.getDate() - 60);

    const [totalAlunos, ativos, inativos, totalAvaliacoes] = await Promise.all([
      prisma.student.count(),
      prisma.student.count({ where: { status: "ATIVO" } }),
      prisma.student.count({ where: { status: "INATIVO" } }),
      prisma.assessment.count(),
    ]);

    const avaliacoesRecentes = await prisma.assessment.findMany({
      orderBy: { data: "desc" },
      take: 10,
      include: { student: { select: { id: true, nomeCompleto: true, sexo: true } } },
    });

    // Alunos ativos sem avaliação nos últimos 60 dias (ou sem nenhuma avaliação).
    const alunosSemAvaliacao60Dias = await prisma.student.findMany({
      where: {
        status: "ATIVO",
        OR: [
          { assessments: { none: {} } },
          { assessments: { none: { data: { gte: sessentaDiasAtras } } } },
        ],
      },
      select: { id: true, nomeCompleto: true, email: true, updatedAt: true },
      orderBy: { nomeCompleto: "asc" },
    });

    // Avaliações por mês nos últimos 6 meses (rótulo YYYY-MM).
    const inicio6Meses = new Date(agora.getFullYear(), agora.getMonth() - 5, 1);
    const avaliacoes6Meses = await prisma.assessment.findMany({
      where: { data: { gte: inicio6Meses } },
      select: { data: true },
    });
    const meses: { mes: string; total: number }[] = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(agora.getFullYear(), agora.getMonth() - i, 1);
      const chave = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      const total = avaliacoes6Meses.filter(
        (a) => a.data.getFullYear() === d.getFullYear() && a.data.getMonth() === d.getMonth(),
      ).length;
      meses.push({ mes: chave, total });
    }

    // Última avaliação de cada aluno ativo (para exibir a data correta no
    // painel, em vez de "Nunca avaliado" para quem já foi avaliado antes).
    const ultimasAvaliacoes = await prisma.assessment.findMany({
      orderBy: { data: "desc" },
      select: { studentId: true, data: true },
    });
    const ultimaPorAluno = new Map<string, Date>();
    for (const a of ultimasAvaliacoes) {
      if (!ultimaPorAluno.has(a.studentId)) ultimaPorAluno.set(a.studentId, a.data);
    }

    res.json({
      totalStudents: totalAlunos,
      activeStudents: ativos,
      inactiveStudents: inativos,
      totalAssessments: totalAvaliacoes,
      assessmentsByMonth: meses.map((m) => ({ month: m.mes, count: m.total })),
      recentAssessments: avaliacoesRecentes.map((a) => serializeAssessment(a, a.student?.sexo ?? null)),
      studentsWithoutAssessment: alunosSemAvaliacao60Dias.map((s) => ({
        id: s.id,
        name: s.nomeCompleto,
        email: s.email,
        lastAssessmentAt: ultimaPorAluno.get(s.id)?.toISOString() ?? null,
      })),
      // Chaves em português mantidas para compatibilidade com clientes antigos.
      totalAlunos,
      ativos,
      inativos,
      totalAvaliacoes,
      avaliacoesRecentes: avaliacoesRecentes.map((a) => serializeAssessment(a, a.student?.sexo ?? null)),
      alunosSemAvaliacao60Dias,
      avaliacoesPorMes: meses,
    });
  } catch (err) {
    next(err);
  }
});
