import React, { useState } from 'react';
import { EvaluationResult } from '../types';
import { CheckCircle2, XCircle, AlertTriangle, ShieldAlert, Layers, Split, Clock, ArrowRight } from 'lucide-react';

interface EvaluationFeedbackProps {
  result: EvaluationResult;
}

export const EvaluationFeedback: React.FC<EvaluationFeedbackProps> = ({ result }) => {
  const [showDiffModal, setShowDiffModal] = useState(false);

  const getStatusConfig = () => {
    switch (result.status) {
      case 'CORRECT':
        return {
          bg: 'bg-emerald-950/40 border-emerald-700/60 text-emerald-200',
          badgeBg: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
          icon: <CheckCircle2 className="w-5 h-5 text-emerald-400" />,
          title: 'Resposta Correta!'
        };
      case 'WRONG_COLUMNS':
        return {
          bg: 'bg-amber-950/40 border-amber-700/60 text-amber-200',
          badgeBg: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
          icon: <AlertTriangle className="w-5 h-5 text-amber-400" />,
          title: 'Colunas Incompatíveis'
        };
      case 'WRONG_ROWS':
        return {
          bg: 'bg-orange-950/40 border-orange-700/60 text-orange-200',
          badgeBg: 'bg-orange-500/20 text-orange-300 border-orange-500/40',
          icon: <AlertTriangle className="w-5 h-5 text-orange-400" />,
          title: 'Quantidade de Linhas Incorreta'
        };
      case 'WRONG_ORDER':
        return {
          bg: 'bg-blue-950/40 border-blue-700/60 text-blue-200',
          badgeBg: 'bg-blue-500/20 text-blue-300 border-blue-500/40',
          icon: <AlertTriangle className="w-5 h-5 text-blue-400" />,
          title: 'Ordenação Incorreta (ORDER BY Requerido)'
        };
      case 'WRONG_VALUES':
        return {
          bg: 'bg-rose-950/40 border-rose-700/60 text-rose-200',
          badgeBg: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
          icon: <XCircle className="w-5 h-5 text-rose-400" />,
          title: 'Valores Divergentes do Gabarito'
        };
      case 'FALSE_POSITIVE_MULTI_INSTANCE':
        return {
          bg: 'bg-purple-950/40 border-purple-700/60 text-purple-200',
          badgeBg: 'bg-purple-500/20 text-purple-300 border-purple-500/40',
          icon: <Layers className="w-5 h-5 text-purple-400" />,
          title: 'Falso Positivo Detectado em Múltiplas Instâncias TPC-H'
        };
      case 'SECURITY_VIOLATION':
        return {
          bg: 'bg-red-950/40 border-red-800 text-red-200',
          badgeBg: 'bg-red-500/20 text-red-300 border-red-500/40',
          icon: <ShieldAlert className="w-5 h-5 text-red-400" />,
          title: 'Comando Bloqueado por Segurança'
        };
      case 'TIMEOUT':
        return {
          bg: 'bg-amber-950/40 border-amber-700/70 text-amber-200',
          badgeBg: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
          icon: <Clock className="w-5 h-5 text-amber-400" />,
          title: 'Tempo Limite de Execução Excedido (Timeout)'
        };
      default:
        return {
          bg: 'bg-red-950/40 border-red-800 text-red-200',
          badgeBg: 'bg-red-500/20 text-red-300 border-red-500/40',
          icon: <XCircle className="w-5 h-5 text-red-400" />,
          title: 'Erro de Execução ou Sintaxe'
        };
    }
  };

  const config = getStatusConfig();

  return (
    <div className={`rounded-xl border p-4 sm:p-5 shadow-lg ${config.bg} transition-all`}>
      {/* Status Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3 mb-3">
        <div className="flex items-center gap-2.5">
          {config.icon}
          <h3 className="font-semibold text-base tracking-tight">{config.title}</h3>
        </div>

        <div className="flex items-center gap-2">
          <span className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${config.badgeBg}`}>
            {result.status}
          </span>
          <span className="flex items-center gap-1 text-[11px] text-slate-400 px-2 py-0.5 rounded bg-slate-950/40 border border-slate-800">
            <Clock className="w-3 h-3 text-slate-400" />
            {result.executionTimeMs} ms
          </span>
        </div>
      </div>

      {/* Primary Message */}
      <p className="text-sm leading-relaxed mb-4 text-slate-200">
        {result.feedbackMessage}
      </p>

      {/* Structural Diff Details if Available */}
      {result.diffDetails && (
        <div className="p-3 mb-4 rounded-lg bg-slate-950/70 border border-white/10 text-xs font-mono space-y-2">
          <div className="flex items-center gap-2 text-slate-400 font-sans font-semibold">
            <Split className="w-3.5 h-3.5 text-indigo-400" />
            <span>Diagnóstico Estrutural Determinístico</span>
          </div>
          <p className="text-slate-300 font-sans">{result.diffDetails.description}</p>
          {(result.diffDetails.expectedVal !== undefined || result.diffDetails.receivedVal !== undefined) && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 font-mono text-[11px]">
              <div className="p-2 rounded bg-emerald-950/30 border border-emerald-800/40 text-emerald-300">
                <span className="font-sans font-semibold text-emerald-400 block mb-0.5">Gabarito Esperado:</span>
                {JSON.stringify(result.diffDetails.expectedVal)}
              </div>
              <div className="p-2 rounded bg-rose-950/30 border border-rose-800/40 text-rose-300">
                <span className="font-sans font-semibold text-rose-400 block mb-0.5">Resultado Obtido:</span>
                {JSON.stringify(result.diffDetails.receivedVal)}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Multi-Instance Test Breakdown (Section 15) */}
      {result.instanceBreakdown && result.instanceBreakdown.length > 0 && (
        <div className="mt-3 pt-3 border-t border-white/10">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-indigo-400" />
              Validação Cruzada em Instâncias TPC-H (Prevenção de Falsos Positivos):
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
            {result.instanceBreakdown.map((inst) => (
              <div
                key={inst.instanceId}
                className={`p-2.5 rounded-lg border flex flex-col justify-between ${
                  inst.passed
                    ? 'bg-emerald-950/20 border-emerald-800/40 text-emerald-200'
                    : 'bg-rose-950/20 border-rose-800/40 text-rose-200'
                }`}
              >
                <div className="flex items-center justify-between font-medium mb-1">
                  <span className="truncate" title={inst.instanceName}>
                    {inst.instanceName.replace('TPC-H ', '')}
                  </span>
                  {inst.passed ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  ) : (
                    <XCircle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                  )}
                </div>
                <div className="text-[11px] text-slate-400 space-y-0.5">
                  <div>Linhas: {inst.studentRows} / {inst.canonicalRows}</div>
                  <div>Colunas: {inst.studentCols} / {inst.canonicalCols}</div>
                  {inst.reason && (
                    <div className="text-rose-300 text-[10px] mt-1 italic leading-tight">
                      {inst.reason}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Side-by-side inspection button if not correct */}
      {!result.passed && result.canonicalResult && result.studentResult && (
        <div className="mt-4 pt-3 border-t border-white/10 flex justify-end">
          <button
            onClick={() => setShowDiffModal(!showDiffModal)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900/90 hover:bg-slate-800 border border-slate-700 text-xs font-medium text-slate-200 transition"
          >
            <Split className="w-3.5 h-3.5 text-indigo-400" />
            <span>{showDiffModal ? 'Ocultar Comparação Lado a Lado' : 'Comparar Amostras Lado a Lado'}</span>
          </button>
        </div>
      )}

      {/* Side-by-Side Modal / Section */}
      {showDiffModal && result.canonicalResult && result.studentResult && (
        <div className="mt-4 p-4 rounded-xl bg-slate-950 border border-slate-800 text-xs font-mono">
          <h4 className="font-sans font-semibold text-slate-200 text-sm mb-3 flex items-center gap-2">
            <span>Comparação de Amostras de Execução (Primeiras 5 linhas)</span>
          </h4>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Canonical */}
            <div>
              <div className="font-sans text-xs font-semibold text-emerald-400 mb-1 flex items-center justify-between">
                <span>Resultado Esperado (Gabarito)</span>
                <span className="text-[11px] text-slate-500 font-mono">({result.canonicalResult.rowCount} linhas)</span>
              </div>
              <div className="overflow-x-auto rounded border border-emerald-900/40 bg-slate-900/80 p-2">
                <div className="text-emerald-300 font-bold border-b border-emerald-900/50 pb-1 mb-1 whitespace-nowrap">
                  {result.canonicalResult.columns.join(' | ')}
                </div>
                {result.canonicalResult.sampleValues.slice(0, 5).map((row, r) => (
                  <div key={r} className="text-slate-300 py-0.5 border-b border-slate-800/40 last:border-0 whitespace-nowrap">
                    {row.map((c) => String(c)).join(' | ')}
                  </div>
                ))}
              </div>
            </div>

            {/* Student */}
            <div>
              <div className="font-sans text-xs font-semibold text-rose-400 mb-1 flex items-center justify-between">
                <span>Sua Resposta Submetida</span>
                <span className="text-[11px] text-slate-500 font-mono">({result.studentResult.rowCount} linhas)</span>
              </div>
              <div className="overflow-x-auto rounded border border-rose-900/40 bg-slate-900/80 p-2">
                <div className="text-rose-300 font-bold border-b border-rose-900/50 pb-1 mb-1 whitespace-nowrap">
                  {result.studentResult.columns.join(' | ')}
                </div>
                {result.studentResult.sampleValues.slice(0, 5).map((row, r) => (
                  <div key={r} className="text-slate-300 py-0.5 border-b border-slate-800/40 last:border-0 whitespace-nowrap">
                    {row.map((c) => String(c)).join(' | ')}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
