import React, { useState, useEffect } from 'react';
import { StudentSubmission, ExerciseItem } from '../types';
import { BarChart3, CheckCircle2, XCircle, Clock, Trophy, Award, TrendingUp, Layers, Terminal } from 'lucide-react';

export const StudentProgressView: React.FC = () => {
  const [submissions, setSubmissions] = useState<StudentSubmission[]>([]);
  const [exercises, setExercises] = useState<ExerciseItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      fetch('/api/submissions?studentId=estudante-demo').then(r => r.json()),
      fetch('/api/exercises?isPublished=true').then(r => r.json())
    ])
      .then(([dataS, dataE]) => {
        setSubmissions(dataS.submissions || []);
        setExercises(dataE.exercises || []);
      })
      .catch(err => console.error('Erro ao carregar progresso:', err))
      .finally(() => setLoading(false));
  }, []);

  const totalExercises = exercises.length;
  const passedExercisesIds = new Set(submissions.filter(s => s.passed).map(s => s.exerciseId));
  const completedCount = passedExercisesIds.size;
  const progressPct = totalExercises > 0 ? Math.round((completedCount / totalExercises) * 100) : 0;

  const totalSubmissions = submissions.length;
  const correctSubmissions = submissions.filter(s => s.passed).length;
  const accuracyPct = totalSubmissions > 0 ? Math.round((correctSubmissions / totalSubmissions) * 100) : 0;

  // Breakdown by difficulty
  const diffStats: Record<string, { total: number; solved: number }> = {
    'Básico': { total: 0, solved: 0 },
    'Intermediário': { total: 0, solved: 0 },
    'Avançado': { total: 0, solved: 0 },
    'Especialista': { total: 0, solved: 0 }
  };

  for (const ex of exercises) {
    if (diffStats[ex.difficulty]) {
      diffStats[ex.difficulty].total++;
      if (passedExercisesIds.has(ex.id)) {
        diffStats[ex.difficulty].solved++;
      }
    }
  }

  if (loading) {
    return <div className="p-12 text-center text-slate-500">Carregando painel do estudante...</div>;
  }

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="p-6 rounded-2xl bg-gradient-to-r from-indigo-950/40 via-slate-900 to-purple-950/40 border border-indigo-800/40 shadow-xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-indigo-400 font-semibold text-xs tracking-wider uppercase mb-1">
              <Trophy className="w-4 h-4" />
              <span>Painel de Aprendizado Individual</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
              Meu Progresso e Desempenho
            </h2>
            <p className="text-sm text-slate-400 max-w-3xl mt-1">
              Acompanhe sua taxa de acerto determinística, exercícios concluídos e histórico de submissões sobre o TPC-H.
            </p>
          </div>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 shadow-lg space-y-2">
          <div className="text-xs text-slate-400">Progresso Geral</div>
          <div className="text-2xl font-bold font-mono text-white">{completedCount} / {totalExercises}</div>
          <div className="text-xs text-indigo-400 font-semibold">{progressPct}% concluído</div>
        </div>

        <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 shadow-lg space-y-2">
          <div className="text-xs text-slate-400">Taxa de Acerto</div>
          <div className="text-2xl font-bold font-mono text-emerald-400">{accuracyPct}%</div>
          <div className="text-xs text-slate-400">{correctSubmissions} de {totalSubmissions} tentativas</div>
        </div>

        <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 shadow-lg space-y-2">
          <div className="text-xs text-slate-400">Total de Submissões</div>
          <div className="text-2xl font-bold font-mono text-white">{totalSubmissions}</div>
          <div className="text-xs text-slate-400">Avaliadas pelo motor SQL</div>
        </div>

        <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 shadow-lg space-y-2">
          <div className="text-xs text-slate-400">Nível Atual</div>
          <div className="text-2xl font-bold text-purple-400">
            {completedCount >= 4 ? 'Avançado' : completedCount >= 2 ? 'Intermediário' : 'Iniciante'}
          </div>
          <div className="text-xs text-slate-400">Trilha TPC-H</div>
        </div>
      </div>

      {/* Performance by Difficulty */}
      <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 shadow-xl space-y-4">
        <h3 className="font-bold text-base text-white flex items-center gap-2">
          <BarChart3 className="w-4 h-4 text-indigo-400" />
          <span>Desempenho por Nível de Dificuldade</span>
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {Object.entries(diffStats).map(([diff, stats]) => {
            const pct = stats.total > 0 ? Math.round((stats.solved / stats.total) * 100) : 0;
            return (
              <div key={diff} className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
                <div className="flex justify-between items-center text-xs">
                  <span className="font-semibold text-slate-200">{diff}</span>
                  <span className="font-mono text-slate-400">{stats.solved}/{stats.total}</span>
                </div>
                <div className="h-2 w-full rounded-full bg-slate-900 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-indigo-500"
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <div className="text-[10px] text-right text-slate-500">{pct}% resolvido</div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Submissions History Table */}
      <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 shadow-xl space-y-4">
        <h3 className="font-bold text-base text-white flex items-center gap-2">
          <Clock className="w-4 h-4 text-purple-400" />
          <span>Histórico Recente de Submissões</span>
        </h3>

        <div className="overflow-x-auto rounded-xl border border-slate-800">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-950 text-slate-400 font-semibold border-b border-slate-800">
              <tr>
                <th className="py-2.5 px-3">Data/Hora</th>
                <th className="py-2.5 px-3">Exercício</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3">Tempo de Execução</th>
                <th className="py-2.5 px-3">Diagnóstico</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 font-mono">
              {submissions.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-500 font-sans italic">
                    Nenhuma submissão realizada ainda. Resolva um exercício para registrar seu histórico.
                  </td>
                </tr>
              ) : (
                submissions.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-800/30 transition-colors">
                    <td className="py-2.5 px-3 text-slate-400 font-sans">
                      {new Date(s.submittedAt).toLocaleTimeString('pt-BR')}
                    </td>
                    <td className="py-2.5 px-3 font-semibold text-slate-200 font-sans">
                      {s.exerciseTitle}
                    </td>
                    <td className="py-2.5 px-3">
                      {s.passed ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                          <CheckCircle2 className="w-2.5 h-2.5" /> CORRETO
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-rose-500/20 text-rose-300 border border-rose-500/40">
                          <XCircle className="w-2.5 h-2.5" /> {s.status}
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-slate-400">
                      {s.executionTimeMs} ms
                    </td>
                    <td className="py-2.5 px-3 font-sans text-slate-400 text-xs truncate max-w-xs">
                      {s.feedbackMessage}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
