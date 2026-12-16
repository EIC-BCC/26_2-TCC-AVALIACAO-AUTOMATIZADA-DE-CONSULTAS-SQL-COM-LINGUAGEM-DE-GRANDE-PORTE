import React, { useState, useEffect } from 'react';
import { ResearchMetrics, GenerationExperimentLog } from '../types';
import { BarChart3, Download, Layers, ShieldCheck, Sparkles, TrendingUp, Cpu, PieChart, CheckCircle2, AlertTriangle, XCircle, Database } from 'lucide-react';

export const ResearchMetricsView: React.FC = () => {
  const [metrics, setMetrics] = useState<ResearchMetrics | null>(null);
  const [logs, setLogs] = useState<GenerationExperimentLog[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchMetricsAndLogs = async () => {
    setLoading(true);
    try {
      const [resM, resL] = await Promise.all([
        fetch('/api/metrics'),
        fetch('/api/experiments')
      ]);
      const dataM = await resM.json();
      const dataL = await resL.json();
      setMetrics(dataM.metrics);
      setLogs(dataL.logs || []);
    } catch (err) {
      console.error('Falha ao carregar métricas:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMetricsAndLogs();
  }, []);

  const exportJson = async () => {
    try {
      const res = await fetch('/api/export/all');
      const exportData = await res.json();
      const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `tpch-sql-research-dataset-completo-${Date.now()}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Falha ao exportar dataset científico completo:', err);
    }
  };

  const exportCsv = () => {
    if (!logs.length) return;
    const headers = [
      'id',
      'timestamp',
      'model',
      'temperature',
      'promptVersion',
      'requested',
      'produced',
      'executableWithData',
      'needsReview',
      'emptyResult',
      'invalid',
      'executabilityRatePercent',
      'durationMs',
      'promptTokens',
      'candidatesTokens',
      'totalTokens'
    ];
    const rows = logs.map(l => [
      l.id,
      l.timestamp,
      l.model,
      l.temperature,
      l.promptVersion,
      l.requestedCount,
      l.producedCount,
      l.validCount,
      l.needsReviewCount,
      l.emptyResultCount ?? '',
      l.invalidCount,
      l.approvalRatePercent,
      l.durationMs,
      l.tokenUsage?.promptTokens ?? '',
      l.tokenUsage?.candidatesTokens ?? '',
      l.tokenUsage?.totalTokens ?? ''
    ].join(','));
    const csvContent = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tpch-llm-generation-experiments-${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading || !metrics) {
    return <div className="p-12 text-center text-slate-500">Calculando métricas experimentais...</div>;
  }

  return (
    <div className="space-y-6">
      {/* Research Header Banner */}
      <div className="p-6 rounded-2xl bg-gradient-to-r from-purple-950/40 via-slate-900 to-indigo-950/40 border border-purple-800/40 shadow-xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-purple-400 font-semibold text-xs tracking-wider uppercase mb-1">
              <BarChart3 className="w-4 h-4" />
              <span>Investigação Acadêmica & Estatística Experimental</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
              Métricas de Avaliação do Projeto
            </h2>
            <p className="text-sm text-slate-400 max-w-3xl mt-1">
              Dados empíricos para avaliar a capacidade do LLM em gerar exercícios válidos,
              a diversidade de conceitos SQL, cobertura de tabelas e a eficácia da avaliação determinística.
            </p>
          </div>

          {/* Academic Export Actions */}
          <div className="flex items-center gap-2">
            <button
              onClick={exportJson}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold shadow-md transition"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Exportar JSON Completo</span>
            </button>
            <button
              onClick={exportCsv}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700 transition"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Exportar CSV</span>
            </button>
          </div>
        </div>
      </div>

      {/* Top 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* KPI 1 */}
        <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 shadow-lg space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Exercícios no Banco</span>
            <Database className="w-4 h-4 text-indigo-400" />
          </div>
          <div className="text-2xl font-bold font-mono text-white">{metrics.totalExercises}</div>
          <div className="text-xs text-emerald-400 flex items-center gap-1">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>{metrics.approvedExercises} aprovados para uso</span>
          </div>
        </div>

        {/* KPI 2 */}
        <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 shadow-lg space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Validade do LLM</span>
            <Cpu className="w-4 h-4 text-purple-400" />
          </div>
          <div className="text-2xl font-bold font-mono text-white">{metrics.averageLlmValidityRate}%</div>
          <div className="text-xs text-slate-400">
            {metrics.totalGenerations} lotes executados
          </div>
        </div>

        {/* KPI 3 */}
        <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 shadow-lg space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Submissões de Estudantes</span>
            <TrendingUp className="w-4 h-4 text-blue-400" />
          </div>
          <div className="text-2xl font-bold font-mono text-white">{metrics.totalSubmissions}</div>
          <div className="text-xs text-emerald-400">
            {metrics.correctSubmissions} resoluções corretas
          </div>
        </div>

        {/* KPI 4 */}
        <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 shadow-lg space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Taxa de Acerto Determinística</span>
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-2xl font-bold font-mono text-white">{metrics.successRatePercent}%</div>
          <div className="text-xs text-slate-400">
            Avaliadas em 3 instâncias TPC-H
          </div>
        </div>
      </div>

      {/* Complexity & Diversity Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Difficulty Distribution */}
        <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 shadow-xl space-y-4">
          <h3 className="font-bold text-base text-white flex items-center gap-2">
            <PieChart className="w-4 h-4 text-indigo-400" />
            <span>Distribuição por Nível de Dificuldade</span>
          </h3>

          <div className="space-y-3">
            {Object.entries(metrics.difficultyDistribution).map(([diff, count]) => {
              const pct = Math.round((count / (metrics.totalExercises || 1)) * 100);
              return (
                <div key={diff} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-semibold text-slate-300">{diff}</span>
                    <span className="font-mono text-slate-400">{count} ({pct}%)</span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-950 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-purple-500"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Error Types Classification */}
        <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 shadow-xl space-y-4">
          <h3 className="font-bold text-base text-white flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-400" />
            <span>Classificação de Erros dos Estudantes</span>
          </h3>

          <div className="space-y-3">
            {Object.keys(metrics.errorTypeDistribution).length === 0 ? (
              <p className="text-xs text-slate-500 italic py-4 text-center">
                Nenhum erro registrado ainda.
              </p>
            ) : (
              Object.entries(metrics.errorTypeDistribution).map(([type, count]) => (
                <div key={type} className="flex items-center justify-between p-2.5 rounded-xl bg-slate-950 border border-slate-800/80 text-xs">
                  <span className="font-mono text-slate-300">{type}</span>
                  <span className="font-bold text-rose-400 font-mono">{count} ocorrência(s)</span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* SQL Concepts Coverage Breakdown */}
      <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 shadow-xl space-y-4">
        <h3 className="font-bold text-base text-white flex items-center gap-2">
          <Layers className="w-4 h-4 text-purple-400" />
          <span>Cobertura de Conceitos SQL no Banco de Questões</span>
        </h3>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 text-xs">
          {Object.entries(metrics.conceptDistribution).map(([concept, count]) => (
            <div key={concept} className="p-3 rounded-xl bg-slate-950 border border-slate-800/80 flex items-center justify-between">
              <span className="text-slate-300 font-medium">{concept}</span>
              <span className="font-mono font-bold text-purple-400 bg-purple-950/40 px-2 py-0.5 rounded border border-purple-900/50">
                {count}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Experimental Tracking Logs Table (Section 25) */}
      <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 shadow-xl space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h3 className="font-bold text-base text-white flex items-center gap-2">
            <Cpu className="w-4 h-4 text-indigo-400" />
            <span>Registro de Rastreamento Experimental (Lotes LLM)</span>
          </h3>
          <span className="text-xs text-slate-400">
            Reprodutibilidade científica & versões de prompt
          </span>
        </div>

        <div className="overflow-x-auto rounded-xl border border-slate-800">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-950 text-slate-400 font-semibold border-b border-slate-800">
              <tr>
                <th className="py-2.5 px-3">Data/Hora</th>
                <th className="py-2.5 px-3">Modelo</th>
                <th className="py-2.5 px-3">Versão Prompt</th>
                <th className="py-2.5 px-3">Temp</th>
                <th className="py-2.5 px-3">Solicitadas / Geradas</th>
                <th className="py-2.5 px-3">Exec. 3 Inst.</th>
                <th className="py-2.5 px-3">Taxa Executab.</th>
                <th className="py-2.5 px-3">Tokens</th>
                <th className="py-2.5 px-3">Duração</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 font-mono">
              {logs.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-slate-500 font-sans italic">
                    Nenhum lote gerado via LLM ainda. Gere exercícios na aba &quot;Geração em Lote&quot;.
                  </td>
                </tr>
              ) : (
                logs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-800/30 transition-colors">
                    <td className="py-2.5 px-3 text-slate-400">
                      {new Date(log.timestamp).toLocaleString('pt-BR')}
                    </td>
                    <td className="py-2.5 px-3 text-purple-300 font-semibold">
                      {log.model}
                    </td>
                    <td className="py-2.5 px-3 text-slate-400">
                      {log.promptVersion}
                    </td>
                    <td className="py-2.5 px-3 text-slate-300">
                      {log.temperature}
                    </td>
                    <td className="py-2.5 px-3 text-slate-300">
                      {log.requestedCount} / {log.producedCount}
                    </td>
                    <td className="py-2.5 px-3 text-emerald-400 font-bold">
                      {log.validCount}
                    </td>
                    <td className="py-2.5 px-3">
                      <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 font-semibold">
                        {log.approvalRatePercent}%
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-slate-300">
                      {log.tokenUsage?.totalTokens ?? '—'}
                    </td>
                    <td className="py-2.5 px-3 text-slate-400">
                      {log.durationMs} ms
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
