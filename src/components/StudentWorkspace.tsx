import React, { useState, useEffect } from 'react';
import { ExerciseItem, TableMeta, QueryExecutionResult, EvaluationResult } from '../types';
import { SqlEditor } from './SqlEditor';
import { ResultTable } from './ResultTable';
import { EvaluationFeedback } from './EvaluationFeedback';
import { Database, CheckCircle2, BookOpen, Layers, Terminal, ChevronLeft, ChevronRight, Tag, HelpCircle } from 'lucide-react';

interface StudentWorkspaceProps {
  schema: TableMeta[];
  selectedInstance: string;
  initialExerciseId?: string;
  onSubmissionSuccess?: () => void;
}

export const StudentWorkspace: React.FC<StudentWorkspaceProps> = ({
  schema,
  selectedInstance,
  initialExerciseId,
  onSubmissionSuccess
}) => {
  const [exercises, setExercises] = useState<ExerciseItem[]>([]);
  const [selectedExercise, setSelectedExercise] = useState<ExerciseItem | null>(null);
  const [sqlQuery, setSqlQuery] = useState<string>('');

  // Execution states
  const [isExecutingTest, setIsExecutingTest] = useState(false);
  const [testResult, setTestResult] = useState<QueryExecutionResult | null>(null);

  // Evaluation states
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [evalResult, setEvalResult] = useState<EvaluationResult | null>(null);

  // Quick schema reference helper drawer
  const [expandedTable, setExpandedTable] = useState<string | null>(null);

  // Load published exercises
  useEffect(() => {
    fetch('/api/exercises?isPublished=true')
      .then((res) => res.json())
      .then((data) => {
        const list = data.exercises || [];
        setExercises(list);
        if (list.length > 0) {
          const target = initialExerciseId ? list.find((e: ExerciseItem) => e.id === initialExerciseId) || list[0] : list[0];
          setSelectedExercise(target);
          setSqlQuery(`-- Solução para: ${target.title}\nSELECT \nFROM ${target.tables[0] || 'CUSTOMER'}\nLIMIT 10;`);
        }
      })
      .catch((err) => console.error('Erro ao carregar exercícios:', err));
  }, [initialExerciseId]);

  const handleSelectExercise = (ex: ExerciseItem) => {
    setSelectedExercise(ex);
    setTestResult(null);
    setEvalResult(null);
    setSqlQuery(`-- Solução para: ${ex.title}\nSELECT \nFROM ${ex.tables[0] || 'CUSTOMER'}\nLIMIT 10;`);
  };

  // Test Execution (Playground)
  const handleExecuteTest = async () => {
    if (!sqlQuery.trim()) return;
    setIsExecutingTest(true);
    setTestResult(null);
    try {
      const res = await fetch('/api/tpch/execute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sql: sqlQuery, instanceId: selectedInstance })
      });
      const data = await res.json();
      setTestResult(data);
    } catch (err: any) {
      setTestResult({
        columns: [],
        values: [],
        rowCount: 0,
        executionTimeMs: 0,
        error: err.message || 'Erro de conexão.'
      });
    } finally {
      setIsExecutingTest(false);
    }
  };

  // Deterministic Evaluation (Grading)
  const handleSubmitEvaluation = async () => {
    if (!selectedExercise || !sqlQuery.trim()) return;
    setIsEvaluating(true);
    setEvalResult(null);
    try {
      const res = await fetch('/api/exercises/evaluate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentSql: sqlQuery,
          canonicalSql: selectedExercise.canonicalSql,
          options: { activeInstanceId: selectedInstance, checkAllInstances: true }
        })
      });
      const evalData: EvaluationResult = await res.json();
      setEvalResult(evalData);

      // Record submission
      await fetch('/api/submissions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentId: 'estudante-demo',
          exerciseId: selectedExercise.id,
          exerciseTitle: selectedExercise.title,
          sql: sqlQuery,
          passed: evalData.passed,
          status: evalData.status,
          feedbackMessage: evalData.feedbackMessage,
          executionTimeMs: evalData.executionTimeMs,
          instanceId: selectedInstance,
          instanceBreakdown: evalData.instanceBreakdown
        })
      });

      if (evalData.passed && onSubmissionSuccess) {
        onSubmissionSuccess();
      }
    } catch (err: any) {
      console.error('Falha na avaliação determinística:', err);
    } finally {
      setIsEvaluating(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Exercise Navigation Selector Bar */}
      <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between gap-3 overflow-x-auto scrollbar-none">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-300">
          <BookOpen className="w-4 h-4 text-indigo-400" />
          <span>Exercícios Disponíveis:</span>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto">
          {exercises.map((ex, index) => {
            const active = selectedExercise?.id === ex.id;
            return (
              <button
                key={ex.id}
                onClick={() => handleSelectExercise(ex)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-all flex items-center gap-1.5 ${
                  active
                    ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/20'
                    : 'bg-slate-950 border border-slate-800 text-slate-300 hover:bg-slate-800'
                }`}
              >
                <span>#{index + 1}</span>
                <span className="max-w-[140px] truncate">{ex.title}</span>
              </button>
            );
          })}
        </div>
      </div>

      {selectedExercise ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Panel: Statement, Concepts, Tables, Quick Schema Reference */}
          <div className="lg:col-span-4 space-y-4">
            {/* Statement Card */}
            <div className="bg-slate-900 rounded-2xl border border-slate-800 p-5 shadow-xl space-y-4">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                  {selectedExercise.difficulty}
                </span>
                <span className="text-xs text-slate-400 font-mono">
                  {selectedExercise.tables.length} tabela(s)
                </span>
              </div>

              <div>
                <h3 className="font-bold text-lg text-white tracking-tight">{selectedExercise.title}</h3>
                <p className="text-sm text-slate-300 mt-2 leading-relaxed whitespace-pre-wrap">
                  {selectedExercise.statement}
                </p>
              </div>

              {/* Concepts Tags */}
              <div className="space-y-1.5 pt-2">
                <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">
                  Conceitos SQL Envolvidos:
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {selectedExercise.concepts.map((c, i) => (
                    <span
                      key={i}
                      className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-slate-950 text-indigo-300 border border-slate-800"
                    >
                      {c}
                    </span>
                  ))}
                </div>
              </div>

              {/* Involved Tables Badges */}
              <div className="space-y-1.5 pt-2">
                <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">
                  Tabelas TPC-H Relevantes:
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {selectedExercise.tables.map((t, i) => (
                    <span
                      key={i}
                      className="px-2 py-0.5 rounded-md text-[11px] font-mono font-semibold bg-indigo-950/40 text-indigo-300 border border-indigo-800/40"
                    >
                      {t}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            {/* Quick Schema Reference Accordion */}
            <div className="bg-slate-900 rounded-2xl border border-slate-800 p-4 shadow-xl space-y-3">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-300">
                <span className="flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-indigo-400" />
                  Atributos do Esquema TPC-H
                </span>
                <span className="text-[10px] text-slate-500">Clique para expandir</span>
              </div>

              <div className="space-y-1.5 max-h-[300px] overflow-y-auto pr-1 scrollbar-thin">
                {schema.map((t) => (
                  <div key={t.name} className="rounded-xl border border-slate-800/80 bg-slate-950/50 overflow-hidden text-xs">
                    <button
                      onClick={() => setExpandedTable(expandedTable === t.name ? null : t.name)}
                      className="w-full p-2.5 flex items-center justify-between text-left font-mono font-bold text-slate-200 hover:bg-slate-900 transition"
                    >
                      <span>{t.name}</span>
                      <span className="text-[10px] text-slate-500 font-sans font-normal">
                        {expandedTable === t.name ? '▲' : '▼'}
                      </span>
                    </button>

                    {expandedTable === t.name && (
                      <div className="p-2.5 pt-0 border-t border-slate-800/60 font-mono text-[11px] space-y-1 text-slate-400">
                        {t.columns.map((c) => (
                          <div key={c.name} className="flex items-center justify-between py-0.5 border-b border-slate-900 last:border-0">
                            <span className={c.isPk ? 'text-amber-300 font-semibold' : c.isFk ? 'text-indigo-300' : 'text-slate-300'}>
                              {c.name}
                            </span>
                            <span className="text-[10px] text-slate-500">{c.type}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Central & Lower Panels: SQL Editor & Result View */}
          <div className="lg:col-span-8 space-y-5">
            {/* SQL Editor */}
            <div className="h-[360px]">
              <SqlEditor
                value={sqlQuery}
                onChange={setSqlQuery}
                onExecute={handleExecuteTest}
                onSubmitEvaluation={handleSubmitEvaluation}
                isExecuting={isExecutingTest}
                isEvaluating={isEvaluating}
              />
            </div>

            {/* Deterministic Evaluation Feedback Display */}
            {evalResult && (
              <EvaluationFeedback result={evalResult} />
            )}

            {/* Test Run Execution Result Grid */}
            {testResult && !evalResult && (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span className="font-semibold text-slate-300 flex items-center gap-1.5">
                    <Terminal className="w-3.5 h-3.5 text-blue-400" />
                    Resultado da Execução de Teste (Instância: {selectedInstance})
                  </span>
                  <span className="text-[11px] text-slate-500">
                    Clique em &quot;Submeter Resposta&quot; quando estiver pronto para avaliação formal.
                  </span>
                </div>
                <ResultTable
                  columns={testResult.columns}
                  values={testResult.values}
                  rowCount={testResult.rowCount}
                  executionTimeMs={testResult.executionTimeMs}
                  error={testResult.error}
                />
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="p-12 text-center text-slate-500 bg-slate-900 rounded-2xl border border-slate-800">
          Nenhum exercício publicado no momento.
        </div>
      )}
    </div>
  );
};
