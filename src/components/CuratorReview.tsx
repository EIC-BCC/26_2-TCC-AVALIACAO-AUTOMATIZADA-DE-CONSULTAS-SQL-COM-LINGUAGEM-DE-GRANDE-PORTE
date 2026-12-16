import React, { useState, useEffect } from 'react';
import { ExerciseItem, QueryExecutionResult } from '../types';
import { CheckSquare, Play, Edit3, Trash2, Check, X, Archive, Eye, RefreshCw, AlertTriangle, CheckCircle2, XCircle } from 'lucide-react';
import { ResultTable } from './ResultTable';

interface CuratorReviewProps {
  selectedInstance: string;
  onRefresh: () => void;
}

export const CuratorReview: React.FC<CuratorReviewProps> = ({ selectedInstance, onRefresh }) => {
  const [exercises, setExercises] = useState<ExerciseItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('TODOS');
  const [editingExercise, setEditingExercise] = useState<ExerciseItem | null>(null);
  const [revisionNote, setRevisionNote] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [expandedHistoryId, setExpandedHistoryId] = useState<string | null>(null);

  // Test Run Canonical SQL State
  const [testingSql, setTestingSql] = useState(false);
  const [testResult, setTestResult] = useState<QueryExecutionResult | null>(null);

  const fetchExercises = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/exercises');
      const data = await res.json();
      setExercises(data.exercises || []);
    } catch (err) {
      console.error('Falha ao carregar exercícios:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchExercises();
  }, []);

  const handleUpdateStatus = async (id: string, status: ExerciseItem['validationStatus'], isPublished = true) => {
    try {
      await fetch(`/api/exercises/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ validationStatus: status, isPublished })
      });
      fetchExercises();
      onRefresh();
    } catch (err) {
      console.error('Falha ao atualizar status:', err);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await fetch(`/api/exercises/${id}`, { method: 'DELETE' });
      setConfirmDeleteId(null);
      fetchExercises();
      onRefresh();
    } catch (err) {
      console.error('Falha ao deletar exercício:', err);
    }
  };

  const handleRevalidate = async (id: string) => {
    try {
      await fetch(`/api/exercises/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ revalidate: true, revisionNote: 'Revalidação técnica nas 3 instâncias TPC-H' })
      });
      fetchExercises();
      onRefresh();
    } catch (err) {
      console.error('Falha ao revalidar exercício:', err);
    }
  };

  const handleSaveEdit = async () => {
    if (!editingExercise) return;
    try {
      await fetch(`/api/exercises/${editingExercise.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...editingExercise,
          revalidate: true,
          revisionNote: revisionNote.trim() || undefined,
        })
      });
      setEditingExercise(null);
      setRevisionNote('');
      setTestResult(null);
      fetchExercises();
      onRefresh();
    } catch (err) {
      console.error('Falha ao salvar edição:', err);
    }
  };

  const handleTestCanonical = async (sql: string) => {
    setTestingSql(true);
    setTestResult(null);
    try {
      const res = await fetch('/api/tpch/execute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sql, instanceId: selectedInstance })
      });
      const data = await res.json();
      setTestResult(data);
    } catch (err) {
      console.error('Erro na execução do teste:', err);
    } finally {
      setTestingSql(false);
    }
  };

  const filteredExercises = exercises.filter(e => {
    if (statusFilter === 'TODOS') return true;
    return e.validationStatus === statusFilter;
  });

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="p-6 rounded-2xl bg-gradient-to-r from-purple-950/40 via-slate-900 to-indigo-950/40 border border-purple-800/40 shadow-xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-purple-400 font-semibold text-xs tracking-wider uppercase mb-1">
              <CheckSquare className="w-4 h-4" />
              <span>Supervisão & Curadoria Docente (Human-in-the-Loop)</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
              Fila de Revisão e Curadoria de Exercícios
            </h2>
            <p className="text-sm text-slate-400 max-w-3xl mt-1">
              Valide, edite ou rejeite exercícios propostos pelo LLM antes de publicá-los para os estudantes.
              O professor tem autoridade final sobre o enunciado, gabarito e dificuldade.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={fetchExercises}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 border border-slate-700 transition"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Atualizar Fila</span>
            </button>
          </div>
        </div>

        {/* Quick Filter Tabs */}
        <div className="flex items-center gap-2 mt-5 pt-4 border-t border-slate-800/80 overflow-x-auto scrollbar-none text-xs">
          <button
            onClick={() => setStatusFilter('TODOS')}
            className={`px-3 py-1.5 rounded-lg font-medium transition ${
              statusFilter === 'TODOS'
                ? 'bg-purple-600 text-white'
                : 'bg-slate-950 text-slate-400 hover:text-white'
            }`}
          >
            Todos ({exercises.length})
          </button>
          <button
            onClick={() => setStatusFilter('NECESSITA_REVISAO')}
            className={`px-3 py-1.5 rounded-lg font-medium transition flex items-center gap-1.5 ${
              statusFilter === 'NECESSITA_REVISAO'
                ? 'bg-amber-600 text-white'
                : 'bg-slate-950 text-amber-400 hover:text-amber-300'
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            Necessitam Revisão ({exercises.filter(e => e.validationStatus === 'NECESSITA_REVISAO').length})
          </button>
          <button
            onClick={() => setStatusFilter('INVALIDO')}
            className={`px-3 py-1.5 rounded-lg font-medium transition flex items-center gap-1.5 ${
              statusFilter === 'INVALIDO'
                ? 'bg-rose-600 text-white'
                : 'bg-slate-950 text-rose-400 hover:text-rose-300'
            }`}
          >
            <XCircle className="w-3.5 h-3.5" />
            Inválidos ({exercises.filter(e => e.validationStatus === 'INVALIDO').length})
          </button>
          <button
            onClick={() => setStatusFilter('APROVADO')}
            className={`px-3 py-1.5 rounded-lg font-medium transition flex items-center gap-1.5 ${
              statusFilter === 'APROVADO'
                ? 'bg-emerald-600 text-white'
                : 'bg-slate-950 text-emerald-400 hover:text-emerald-300'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            Aprovados / Publicados ({exercises.filter(e => e.validationStatus === 'APROVADO').length})
          </button>
          <button
            onClick={() => setStatusFilter('REJEITADO')}
            className={`px-3 py-1.5 rounded-lg font-medium transition ${
              statusFilter === 'REJEITADO'
                ? 'bg-slate-700 text-white'
                : 'bg-slate-950 text-slate-400 hover:text-white'
            }`}
          >
            Rejeitados ({exercises.filter(e => e.validationStatus === 'REJEITADO').length})
          </button>
        </div>
      </div>

      {/* Exercises List */}
      <div className="space-y-4">
        {loading ? (
          <div className="p-12 text-center text-slate-500">Carregando exercícios...</div>
        ) : filteredExercises.length === 0 ? (
          <div className="p-12 text-center text-slate-500 bg-slate-900 rounded-2xl border border-slate-800">
            Nenhum exercício encontrado com o filtro selecionado.
          </div>
        ) : (
          filteredExercises.map((ex) => (
            <div
              key={ex.id}
              className="bg-slate-900 rounded-2xl border border-slate-800 p-5 sm:p-6 shadow-xl space-y-4 hover:border-slate-700 transition"
            >
              {/* Exercise Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-3">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h3 className="font-bold text-base text-white">{ex.title}</h3>
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-purple-500/20 text-purple-300 border border-purple-500/30">
                    {ex.difficulty}
                  </span>
                  <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-slate-800 text-slate-400">
                    Fonte: {ex.source === 'LLM_BATCH' ? `LLM (${ex.llmModel})` : 'Manual'}
                  </span>
                </div>

                {/* Status Badge */}
                <div className="flex items-center gap-2">
                  {ex.validationStatus === 'APROVADO' && (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                      <CheckCircle2 className="w-3.5 h-3.5" /> APROVADO & PUBLICADO
                    </span>
                  )}
                  {ex.validationStatus === 'NECESSITA_REVISAO' && (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40">
                      <AlertTriangle className="w-3.5 h-3.5" /> NECESSITA REVISÃO
                    </span>
                  )}
                  {ex.validationStatus === 'INVALIDO' && (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full bg-rose-500/20 text-rose-300 border border-rose-500/40">
                      <XCircle className="w-3.5 h-3.5" /> INVÁLIDO
                    </span>
                  )}
                  {ex.validationStatus === 'REJEITADO' && (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full bg-slate-800 text-slate-400">
                      <Archive className="w-3.5 h-3.5" /> REJEITADO
                    </span>
                  )}
                </div>
              </div>

              {/* Statement */}
              <div className="text-xs sm:text-sm text-slate-200 leading-relaxed bg-slate-950/60 p-3.5 rounded-xl border border-slate-800/80">
                {ex.statement}
              </div>

              {/* Canonical SQL */}
              <div>
                <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
                  <span className="font-semibold uppercase tracking-wider text-[11px]">Consulta-Gabarito:</span>
                  <button
                    onClick={() => handleTestCanonical(ex.canonicalSql)}
                    className="flex items-center gap-1 text-indigo-400 hover:text-indigo-300 font-medium"
                  >
                    <Play className="w-3 h-3" />
                    <span>Testar Execução no TPC-H</span>
                  </button>
                </div>
                <pre className="p-3 bg-slate-950 rounded-xl border border-slate-800 font-mono text-xs text-slate-300 overflow-x-auto leading-relaxed">
                  {ex.canonicalSql}
                </pre>
              </div>

              {/* Per-Instance Technical Validation Badges */}
              {ex.instanceValidations && ex.instanceValidations.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
                  <span className="text-slate-500 font-sans font-semibold">Validação Técnica (3 Instâncias):</span>
                  {ex.instanceValidations.map((iv) => (
                    <span
                      key={iv.instanceId}
                      title={iv.error || `${iv.instanceName}: ${iv.rowCount} linha(s) em ${iv.executionTimeMs}ms`}
                      className={`px-2 py-0.5 rounded border ${
                        !iv.executable
                          ? 'bg-rose-950/40 text-rose-300 border-rose-800/50'
                          : iv.isEmpty
                            ? 'bg-amber-950/40 text-amber-300 border-amber-800/50'
                            : 'bg-emerald-950/30 text-emerald-300 border-emerald-800/40'
                      }`}
                    >
                      {iv.instanceId}: {!iv.executable ? 'ERRO' : `${iv.rowCount} linhas (${iv.executionTimeMs}ms)`}
                    </span>
                  ))}
                </div>
              )}

              {/* Metadata tags */}
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400 pt-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span>Tabelas: <strong className="text-slate-300">{ex.tables.join(', ')}</strong></span>
                  <span>•</span>
                  <span>Conceitos: <strong className="text-slate-300">{ex.concepts.join(', ')}</strong></span>
                  {ex.revisionHistory && ex.revisionHistory.length > 0 && (
                    <>
                      <span>•</span>
                      <button
                        type="button"
                        onClick={() => setExpandedHistoryId(expandedHistoryId === ex.id ? null : ex.id)}
                        className="text-indigo-400 hover:text-indigo-300 underline"
                      >
                        {ex.revisionHistory.length} revisão(ões) registrada(s)
                      </button>
                    </>
                  )}
                </div>
                {ex.validationMessage && (
                  <span className="text-[11px] italic text-amber-300/80">{ex.validationMessage}</span>
                )}
              </div>

              {/* Original Snapshot & Revision Audit Drawer */}
              {expandedHistoryId === ex.id && (
                <div className="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800 space-y-2.5 text-[11px]">
                  {ex.originalSnapshot && (
                    <div>
                      <div className="font-semibold text-slate-300 mb-1">
                        Versão Original Preservada ({new Date(ex.originalSnapshot.capturedAt).toLocaleString('pt-BR')}):
                      </div>
                      <pre className="p-2 rounded bg-slate-900 border border-slate-800 font-mono text-slate-400 overflow-x-auto">
                        {ex.originalSnapshot.canonicalSql}
                      </pre>
                    </div>
                  )}
                  <div className="space-y-1">
                    <div className="font-semibold text-slate-300">Histórico de Alterações na Curadoria:</div>
                    {(ex.revisionHistory || []).map((rev, idx) => (
                      <div key={idx} className="text-slate-400 font-mono">
                        • {new Date(rev.revisedAt).toLocaleString('pt-BR')} — campos: [{rev.changedFields.join(', ')}] | status: {rev.previousStatus} → {rev.newStatus}
                        {rev.note ? ` (${rev.note})` : ''}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Professor Action Toolbar */}
              <div className="pt-3 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={() => {
                      setEditingExercise(ex);
                      setRevisionNote('');
                    }}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 border border-slate-700 transition"
                  >
                    <Edit3 className="w-3.5 h-3.5 text-blue-400" />
                    <span>Editar Exercício</span>
                  </button>
                  <button
                    onClick={() => handleRevalidate(ex.id)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-indigo-300 border border-slate-700 transition"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Revalidar 3 Inst.</span>
                  </button>
                  {confirmDeleteId === ex.id ? (
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-rose-950/50 border border-rose-800 text-xs">
                      <span className="text-rose-200">Excluir?</span>
                      <button
                        onClick={() => handleDelete(ex.id)}
                        className="px-2 py-0.5 rounded bg-rose-600 text-white font-bold hover:bg-rose-500"
                      >
                        Sim
                      </button>
                      <button
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 hover:bg-slate-700"
                      >
                        Não
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={() => setConfirmDeleteId(ex.id)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-rose-950/60 text-xs font-semibold text-slate-400 hover:text-rose-300 border border-slate-700 transition"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Excluir</span>
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  {ex.validationStatus !== 'APROVADO' && (
                    <button
                      onClick={() => handleUpdateStatus(ex.id, 'APROVADO', true)}
                      className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white shadow-sm transition"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Aprovar & Publicar</span>
                    </button>
                  )}
                  {ex.validationStatus !== 'REJEITADO' && (
                    <button
                      onClick={() => handleUpdateStatus(ex.id, 'REJEITADO', false)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-300 border border-slate-700 transition"
                    >
                      <X className="w-3.5 h-3.5 text-rose-400" />
                      <span>Rejeitar</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Test Execution Output Modal / Drawer */}
      {testResult && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-3xl w-full p-6 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="font-bold text-base text-white flex items-center gap-2">
                <Play className="w-4 h-4 text-emerald-400" />
                <span>Resultado da Execução do Gabarito no TPC-H ({selectedInstance})</span>
              </h3>
              <button
                onClick={() => setTestResult(null)}
                className="p-1 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <ResultTable
              columns={testResult.columns}
              values={testResult.values}
              rowCount={testResult.rowCount}
              executionTimeMs={testResult.executionTimeMs}
              error={testResult.error}
            />

            <div className="flex justify-end pt-2">
              <button
                onClick={() => setTestResult(null)}
                className="px-4 py-2 rounded-xl bg-slate-800 text-xs font-semibold text-slate-200 hover:bg-slate-700"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Exercise Modal */}
      {editingExercise && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-3xl w-full p-6 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="font-bold text-base text-white flex items-center gap-2">
                <Edit3 className="w-4 h-4 text-purple-400" />
                <span>Editar Exercício (Curadoria do Professor)</span>
              </h3>
              <button
                onClick={() => setEditingExercise(null)}
                className="p-1 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4 text-xs">
              <div>
                <label className="font-semibold text-slate-300 block mb-1">Título:</label>
                <input
                  type="text"
                  value={editingExercise.title}
                  onChange={(e) => setEditingExercise({ ...editingExercise, title: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-200 focus:outline-none focus:border-purple-500"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-300 block mb-1">Enunciado:</label>
                <textarea
                  rows={4}
                  value={editingExercise.statement}
                  onChange={(e) => setEditingExercise({ ...editingExercise, statement: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-slate-200 focus:outline-none focus:border-purple-500"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-300 block mb-1">Consulta-Gabarito SQL:</label>
                <textarea
                  rows={5}
                  value={editingExercise.canonicalSql}
                  onChange={(e) => setEditingExercise({ ...editingExercise, canonicalSql: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 font-mono text-slate-200 focus:outline-none focus:border-purple-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="font-semibold text-slate-300 block mb-1">Dificuldade:</label>
                  <select
                    value={editingExercise.difficulty}
                    onChange={(e) => setEditingExercise({ ...editingExercise, difficulty: e.target.value as any })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-200 focus:outline-none"
                  >
                    <option value="Básico">Básico</option>
                    <option value="Intermediário">Intermediário</option>
                    <option value="Avançado">Avançado</option>
                    <option value="Especialista">Especialista</option>
                  </select>
                </div>

                <div>
                  <label className="font-semibold text-slate-300 block mb-1">Status de Validação:</label>
                  <select
                    value={editingExercise.validationStatus}
                    onChange={(e) => setEditingExercise({ ...editingExercise, validationStatus: e.target.value as any })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-200 focus:outline-none"
                  >
                    <option value="APROVADO">APROVADO</option>
                    <option value="NECESSITA_REVISAO">NECESSITA_REVISAO</option>
                    <option value="INVALIDO">INVALIDO</option>
                    <option value="REJEITADO">REJEITADO</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="font-semibold text-slate-300 block mb-1">Conceitos SQL (separados por vírgula):</label>
                  <input
                    type="text"
                    value={editingExercise.concepts.join(', ')}
                    onChange={(e) =>
                      setEditingExercise({
                        ...editingExercise,
                        concepts: e.target.value.split(',').map((s) => s.trim()).filter(Boolean),
                      })
                    }
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-200 focus:outline-none focus:border-purple-500"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-300 block mb-1">Tabelas TPC-H (separadas por vírgula):</label>
                  <input
                    type="text"
                    value={editingExercise.tables.join(', ')}
                    onChange={(e) =>
                      setEditingExercise({
                        ...editingExercise,
                        tables: e.target.value.split(',').map((s) => s.trim().toUpperCase()).filter(Boolean),
                      })
                    }
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-200 focus:outline-none focus:border-purple-500"
                  />
                </div>
              </div>

              <div>
                <label className="font-semibold text-slate-300 block mb-1">Nota da Revisão (Opcional — salva no histórico):</label>
                <input
                  type="text"
                  placeholder="Ex: Ajustado filtro de data no gabarito após revisão semântica"
                  value={revisionNote}
                  onChange={(e) => setRevisionNote(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-purple-500"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-800">
              <button
                onClick={() => setEditingExercise(null)}
                className="px-4 py-2 rounded-xl bg-slate-800 text-xs font-semibold text-slate-300 hover:bg-slate-700"
              >
                Cancelar
              </button>
              <button
                onClick={handleSaveEdit}
                className="px-5 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-xs font-bold text-white shadow-md shadow-purple-600/25"
              >
                Salvar Alterações
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
