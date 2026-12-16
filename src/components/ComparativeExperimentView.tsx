import React, { useState, useEffect } from 'react';
import {
  ComparativeTestCase,
  ComparativeCaseResult,
  ComparativeSummaryMetrics,
  ComparativeExecutionMode,
  ExerciseItem,
  StudentSubmission,
  TestCaseCategory,
  LlmPromptStrategy,
  FeedbackRubricScore,
} from '../types';
import {
  FlaskConical,
  Play,
  Plus,
  Download,
  Upload,
  Trash2,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Layers,
  Cpu,
  Clock,
  Sliders,
  Eye,
  X,
  RotateCcw,
  Star,
  ShieldAlert,
  Split,
  Check,
  HelpCircle,
} from 'lucide-react';

const CATEGORY_LABELS: Record<TestCaseCategory, { label: string; color: string }> = {
  CORRETA_EXATA: {
    label: 'Correta (Exata)',
    color: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  },
  CORRETA_ALTERNATIVA: {
    label: 'Correta (Alternativa)',
    color: 'bg-teal-500/15 text-teal-300 border-teal-500/30',
  },
  FALSO_POSITIVO_INST1: {
    label: 'Falso Positivo (Inst. 1)',
    color: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  },
  ERRO_SEMANTICO: {
    label: 'Erro Semântico',
    color: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  },
  ERRO_ORDENACAO: {
    label: 'Erro de Ordenação',
    color: 'bg-blue-500/15 text-blue-300 border-blue-500/30',
  },
  ERRO_COLUNAS: {
    label: 'Erro de Colunas',
    color: 'bg-orange-500/15 text-orange-300 border-orange-500/30',
  },
  ERRO_SINTAXE: {
    label: 'Erro de Sintaxe',
    color: 'bg-red-500/15 text-red-300 border-red-500/30',
  },
};

export const ComparativeExperimentView: React.FC = () => {
  const [testCases, setTestCases] = useState<ComparativeTestCase[]>([]);
  const [results, setResults] = useState<Record<string, ComparativeCaseResult>>({});
  const [summary, setSummary] = useState<ComparativeSummaryMetrics | null>(null);
  const [exercises, setExercises] = useState<ExerciseItem[]>([]);
  const [studentSubmissions, setStudentSubmissions] = useState<StudentSubmission[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  // Experiment configuration
  const [executionMode, setExecutionMode] = useState<ComparativeExecutionMode>('BOTH');
  const [model, setModel] = useState<string>('gemini-4-hydrogen');
  const [promptStrategy, setPromptStrategy] = useState<LlmPromptStrategy>('WITH_REFERENCE_SQL');
  const [repetitions, setRepetitions] = useState<number>(3);
  const [temperature, setTemperature] = useState<number>(0.3);

  // Execution progress
  const [runningCaseId, setRunningCaseId] = useState<string | null>(null);
  const [batchProgress, setBatchProgress] = useState<{ current: number; total: number } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  // Inspector & Rubric Modal
  const [inspectedCaseId, setInspectedCaseId] = useState<string | null>(null);
  const [showPromptDetails, setShowPromptDetails] = useState(false);
  const [editGtJustification, setEditGtJustification] = useState('');
  const [detScore, setDetScore] = useState<FeedbackRubricScore>({
    technicalAccuracy: 5,
    clarity: 4,
    pedagogicalUtility: 4,
  });
  const [llmScore, setLlmScore] = useState<FeedbackRubricScore>({
    technicalAccuracy: 4,
    clarity: 5,
    pedagogicalUtility: 4,
  });
  const [rubricNotes, setRubricNotes] = useState('');
  const [savingRubric, setSavingRubric] = useState(false);
  const [rubricSavedToast, setRubricSavedToast] = useState(false);

  // Create Test Case Modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newExerciseId, setNewExerciseId] = useState('');
  const [newLabel, setNewLabel] = useState('');
  const [newCategory, setNewCategory] = useState<TestCaseCategory>('ERRO_SEMANTICO');
  const [newStudentSql, setNewStudentSql] = useState('');
  const [newGroundTruth, setNewGroundTruth] = useState<boolean>(false);
  const [newJustification, setNewJustification] = useState('');

  // Batch JSON Import Modal
  const [showImportModal, setShowImportModal] = useState(false);
  const [importJsonText, setImportJsonText] = useState('');
  const [importMode, setImportMode] = useState<'append' | 'replace'>('append');
  const [importing, setImporting] = useState(false);
  const [importFeedback, setImportFeedback] = useState<string | null>(null);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [compRes, exRes, subRes] = await Promise.all([
        fetch('/api/comparative/state').then((r) => r.json()),
        fetch('/api/exercises').then((r) => r.json()),
        fetch('/api/submissions').then((r) => r.json()),
      ]);
      setTestCases(compRes.testCases || []);
      setResults(compRes.results || {});
      setSummary(compRes.summary || null);
      const exList = exRes.exercises || [];
      setExercises(exList);
      if (exList.length > 0 && !newExerciseId) {
        setNewExerciseId(exList[0].id);
      }
      setStudentSubmissions(subRes.submissions || []);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Erro ao carregar módulo experimental.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const openInspector = (caseId: string) => {
    setInspectedCaseId(caseId);
    setShowPromptDetails(false);
    setRubricSavedToast(false);
    const tc = testCases.find((c) => c.id === caseId);
    setEditGtJustification(tc?.groundTruthJustification || '');
    const existing = results[caseId]?.rubric;
    if (existing) {
      setDetScore(existing.deterministic);
      setLlmScore(existing.llm);
      setRubricNotes(existing.notes || '');
    } else {
      setDetScore({ technicalAccuracy: 5, clarity: 4, pedagogicalUtility: 4 });
      setLlmScore({ technicalAccuracy: 4, clarity: 4, pedagogicalUtility: 4 });
      setRubricNotes('');
    }
  };

  const handleUpdateGroundTruth = async (caseId: string, groundTruth: boolean, justification?: string) => {
    setErrorMsg('');
    try {
      const res = await fetch(`/api/comparative/cases/${caseId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          groundTruth,
          ...(justification !== undefined ? { groundTruthJustification: justification } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Erro ao atualizar ground truth.');
      setTestCases((prev) => prev.map((c) => (c.id === caseId ? data.testCase : c)));
      if (data.result) {
        setResults((prev) => ({ ...prev, [caseId]: data.result }));
      }
      if (data.summary) setSummary(data.summary);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Erro ao atualizar ground truth.');
    }
  };

  const handleImportJsonSubmit = async () => {
    setErrorMsg('');
    setImportFeedback(null);
    if (!importJsonText.trim()) return;
    setImporting(true);
    try {
      const parsed = JSON.parse(importJsonText);
      const res = await fetch('/api/comparative/cases/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ payload: parsed, mode: importMode }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Erro ao importar JSON.');
      setTestCases(data.allTestCases || []);
      setResults(data.results || {});
      setSummary(data.summary || null);
      setImportFeedback(
        `Importados ${data.importedCount} caso(s)${data.skippedCount ? ` (${data.skippedCount} ignorado(s))` : ''}.`
      );
      setImportJsonText('');
      if (data.skippedCount === 0) {
        setShowImportModal(false);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'JSON inválido ou falha na importação.');
    } finally {
      setImporting(false);
    }
  };

  const handleImportFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImportJsonText(reader.result);
      }
    };
    reader.readAsText(file);
  };

  const downloadImportTemplate = () => {
    const template = [
      {
        exerciseId: exercises[0]?.id || 'ex-seed-1',
        label: 'Exemplo de consulta alternativa válida',
        category: 'CORRETA_ALTERNATIVA',
        studentSql: exercises[0]?.canonicalSql || 'SELECT c_name, c_phone, c_acctbal FROM CUSTOMER WHERE c_mktsegment = \'AUTOMOBILE\' AND c_acctbal > 3000 ORDER BY c_acctbal DESC;',
        groundTruth: true,
        groundTruthJustification: 'Consulta semanticamente equivalente ao enunciado.'
      },
      {
        exerciseId: exercises[0]?.id || 'ex-seed-1',
        label: 'Exemplo de consulta incorreta (filtro ausente)',
        category: 'ERRO_SEMANTICO',
        studentSql: 'SELECT c_name, c_phone, c_acctbal FROM CUSTOMER WHERE c_mktsegment = \'AUTOMOBILE\' ORDER BY c_acctbal DESC;',
        groundTruth: false,
        groundTruthJustification: 'Falta o predicado c_acctbal > 3000.'
      }
    ];
    const blob = new Blob([JSON.stringify(template, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'modelo-importacao-casos-tcc.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const runSingleCase = async (caseId: string) => {
    setErrorMsg('');
    setRunningCaseId(caseId);
    try {
      const res = await fetch(`/api/comparative/run/${caseId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          executionMode,
          model,
          temperature,
          repetitions,
          promptStrategy,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Falha ao executar caso comparativo.');
      }
      setResults((prev) => ({ ...prev, [caseId]: data.result }));
      setSummary(data.summary);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Erro durante a execução.');
    } finally {
      setRunningCaseId(null);
    }
  };

  const runAllCases = async () => {
    if (testCases.length === 0) return;
    setErrorMsg('');
    setBatchProgress({ current: 0, total: testCases.length });
    for (let i = 0; i < testCases.length; i++) {
      const tc = testCases[i];
      setBatchProgress({ current: i + 1, total: testCases.length });
      await runSingleCase(tc.id);
    }
    setBatchProgress(null);
  };

  const handleCreateCase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newExerciseId || !newLabel.trim() || !newStudentSql.trim()) return;
    setErrorMsg('');
    try {
      const res = await fetch('/api/comparative/cases', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          exerciseId: newExerciseId,
          label: newLabel,
          category: newCategory,
          studentSql: newStudentSql,
          groundTruth: newGroundTruth,
          groundTruthJustification: newJustification,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Erro ao adicionar caso.');
      setTestCases((prev) => [...prev, data.testCase]);
      setSummary(data.summary);
      setShowCreateModal(false);
      setNewLabel('');
      setNewStudentSql('');
      setNewJustification('');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Erro ao salvar caso de teste.');
    }
  };

  const handleImportSubmission = (subId: string) => {
    const sub = studentSubmissions.find((s) => s.id === subId);
    if (!sub) return;
    setNewExerciseId(sub.exerciseId);
    setNewLabel(`Submissão Real: ${sub.exerciseTitle} (${sub.status})`);
    setNewStudentSql(sub.sql);
    setNewGroundTruth(sub.passed);
    setNewCategory(sub.passed ? 'CORRETA_ALTERNATIVA' : 'ERRO_SEMANTICO');
    setNewJustification(`Importado de submissão do estudante (${sub.status}).`);
  };

  const handleDeleteCase = async (caseId: string) => {
    try {
      const res = await fetch(`/api/comparative/cases/${caseId}`, { method: 'DELETE' });
      const data = await res.json();
      setTestCases((prev) => prev.filter((c) => c.id !== caseId));
      setResults((prev) => {
        const next = { ...prev };
        delete next[caseId];
        return next;
      });
      if (data.summary) setSummary(data.summary);
      if (inspectedCaseId === caseId) setInspectedCaseId(null);
    } catch (err) {
      console.error('Erro ao excluir caso:', err);
    }
  };

  const handleResetDataset = async () => {
    setConfirmReset(false);
    try {
      const res = await fetch('/api/comparative/reset', { method: 'POST' });
      const data = await res.json();
      setTestCases(data.testCases || []);
      setResults(data.results || {});
      setSummary(data.summary || null);
      setInspectedCaseId(null);
    } catch (err) {
      console.error('Erro ao restaurar casos padrão:', err);
    }
  };

  const handleSaveRubric = async () => {
    if (!inspectedCaseId) return;
    setSavingRubric(true);
    try {
      const res = await fetch(`/api/comparative/rubric/${inspectedCaseId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          deterministic: detScore,
          llm: llmScore,
          notes: rubricNotes,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Erro ao salvar rubrica.');
      setResults((prev) => ({ ...prev, [inspectedCaseId]: data.result }));
      setSummary(data.summary);
      setRubricSavedToast(true);
      setTimeout(() => setRubricSavedToast(false), 2500);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Erro ao salvar avaliação de feedback.');
    } finally {
      setSavingRubric(false);
    }
  };

  const exportComparativeJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      study: 'Comparação de Avaliação SQL: LLM vs Execução (1 Instância e 3 Instâncias TPC-H)',
      summary,
      dataset: testCases.map((tc) => ({
        testCase: tc,
        evaluation: results[tc.id] || null,
      })),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tcc-experimento-llm-vs-execucao-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportComparativeCsv = () => {
    const headers = [
      'case_id',
      'exercise_id',
      'exercise_title',
      'difficulty',
      'label',
      'category',
      'ground_truth',
      'exec_single_verdict',
      'exec_single_status',
      'exec_single_matches_gt',
      'exec_single_latency_ms',
      'exec_multi_verdict',
      'exec_multi_status',
      'exec_multi_matches_gt',
      'exec_multi_caught_fp',
      'exec_multi_latency_ms',
      'llm_model',
      'llm_strategy',
      'llm_temperature',
      'llm_runs',
      'llm_majority_verdict',
      'llm_majority_label',
      'llm_indeterminate_runs',
      'llm_matches_gt',
      'llm_consistency_pct',
      'llm_avg_latency_ms',
      'llm_total_tokens',
      'rubric_det_tech',
      'rubric_det_clarity',
      'rubric_det_pedagogical',
      'rubric_llm_tech',
      'rubric_llm_clarity',
      'rubric_llm_pedagogical',
    ];

    const esc = (v: any) => `"${String(v ?? '').replace(/"/g, '""')}"`;

    const rows = testCases.map((tc) => {
      const r = results[tc.id];
      return [
        tc.id,
        tc.exerciseId,
        tc.exerciseTitle,
        tc.difficulty,
        tc.label,
        tc.category,
        tc.groundTruth,
        r?.execSingle ? r.execSingle.verdict : '',
        r?.execSingle ? r.execSingle.status : '',
        r?.execSingle ? r.execSingle.matchesGroundTruth : '',
        r?.execSingle ? r.execSingle.latencyMs : '',
        r?.execMulti ? r.execMulti.verdict : '',
        r?.execMulti ? r.execMulti.status : '',
        r?.execMulti ? r.execMulti.matchesGroundTruth : '',
        r?.execMulti ? r.execMulti.caughtFalsePositiveFromSingle : '',
        r?.execMulti ? r.execMulti.latencyMs : '',
        r?.llmEval ? r.config.model : '',
        r?.llmEval ? r.config.promptStrategy : '',
        r?.llmEval ? r.config.temperature : '',
        r?.llmEval ? r.llmEval.totalRuns : '',
        r?.llmEval ? (r.llmEval.majorityVerdict === null ? 'INDETERMINATE' : r.llmEval.majorityVerdict) : '',
        r?.llmEval ? r.llmEval.majorityVerdictLabel : '',
        r?.llmEval ? r.llmEval.verdictIndeterminateCount : '',
        r?.llmEval ? (r.llmEval.matchesGroundTruth === null ? 'INDETERMINATE' : r.llmEval.matchesGroundTruth) : '',
        r?.llmEval ? r.llmEval.consistencyPercent : '',
        r?.llmEval ? r.llmEval.avgLatencyMs : '',
        r?.llmEval?.totalTokenUsage?.totalTokens ?? '',
        r?.rubric ? r.rubric.deterministic.technicalAccuracy : '',
        r?.rubric ? r.rubric.deterministic.clarity : '',
        r?.rubric ? r.rubric.deterministic.pedagogicalUtility : '',
        r?.rubric ? r.rubric.llm.technicalAccuracy : '',
        r?.rubric ? r.rubric.llm.clarity : '',
        r?.rubric ? r.rubric.llm.pedagogicalUtility : '',
      ]
        .map(esc)
        .join(',');
    });

    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tcc-tabela-comparativa-llm-vs-execucao-${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const inspectedCase = inspectedCaseId ? testCases.find((c) => c.id === inspectedCaseId) || null : null;
  const inspectedResult = inspectedCaseId ? results[inspectedCaseId] || null : null;

  const renderVerdictBadge = (verdict: boolean | null, matchesGt: boolean | null) => {
    if (verdict === null) {
      return (
        <div className="inline-flex flex-col items-start gap-0.5">
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border bg-amber-500/15 text-amber-300 border-amber-500/40">
            <HelpCircle className="w-3 h-3" />
            Indeterminada
          </span>
          <span className="text-[10px] font-mono text-amber-400">Sem consenso/erro</span>
        </div>
      );
    }

    return (
      <div className="inline-flex flex-col items-start gap-0.5">
        <span
          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
            verdict
              ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
              : 'bg-rose-500/15 text-rose-300 border-rose-500/40'
          }`}
        >
          {verdict ? <CheckCircle2 className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
          {verdict ? 'Correta' : 'Incorreta'}
        </span>
        <span
          className={`text-[10px] font-mono ${
            matchesGt ? 'text-emerald-400/80' : 'text-amber-400 font-semibold'
          }`}
        >
          {matchesGt ? 'Bate com GT' : verdict ? 'Falso Positivo!' : 'Falso Negativo!'}
        </span>
      </div>
    );
  };

  if (loading) {
    return <div className="p-12 text-center text-slate-500">Carregando laboratório experimental comparativo...</div>;
  }

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="p-6 rounded-2xl bg-gradient-to-r from-purple-950/50 via-slate-900 to-indigo-950/40 border border-purple-800/40 shadow-xl">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-purple-400 font-semibold text-xs tracking-wider uppercase mb-1">
              <FlaskConical className="w-4 h-4" />
              <span>Laboratório Comparativo para Pesquisa (TCC)</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
              Experimento: Avaliação por LLM vs Execução em Múltiplas Instâncias
            </h2>
            <p className="text-sm text-slate-400 max-w-3xl mt-1">
              Avalie um conjunto anotado de consultas SQL comparando <strong className="text-slate-200">Execução (1 Instância)</strong>,{' '}
              <strong className="text-emerald-300">Execução (3 Instâncias TPC-H)</strong> e{' '}
              <strong className="text-purple-300">LLM-as-a-Judge em k rodadas</strong> quanto a precisão, falsos positivos, consistência, latência e qualidade do feedback formativo.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              onClick={() => {
                setImportFeedback(null);
                setShowImportModal(true);
              }}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700 transition"
            >
              <Upload className="w-3.5 h-3.5 text-indigo-400" />
              <span>Importar JSON</span>
            </button>
            <button
              onClick={() => setShowCreateModal(true)}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-md transition"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Novo Caso</span>
            </button>
            <button
              onClick={exportComparativeCsv}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700 transition"
            >
              <Download className="w-3.5 h-3.5 text-emerald-400" />
              <span>CSV (TCC)</span>
            </button>
            <button
              onClick={exportComparativeJson}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700 transition"
            >
              <Download className="w-3.5 h-3.5 text-purple-400" />
              <span>JSON Completo</span>
            </button>
          </div>
        </div>
      </div>

      {/* Experiment Configuration Bar */}
      <div className="bg-slate-900 rounded-2xl border border-slate-800 p-5 shadow-xl space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2 text-slate-200 font-bold text-sm">
            <Sliders className="w-4 h-4 text-purple-400" />
            <span>Parâmetros do Experimento Controlado</span>
          </div>
          <span className="text-[11px] text-slate-500">
            O perfil do estudante permanece 100% determinístico; o LLM é acionado somente quando selecionado neste laboratório.
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 text-xs">
          {/* Execution Mode */}
          <div className="space-y-1.5">
            <label className="font-semibold text-slate-300 block">Modo de Execução:</label>
            <select
              value={executionMode}
              onChange={(e) => setExecutionMode(e.target.value as ComparativeExecutionMode)}
              className="w-full bg-slate-950 border border-emerald-800/60 rounded-xl px-3 py-2 text-slate-200 focus:outline-none focus:border-emerald-500"
            >
              <option value="DETERMINISTIC_ONLY">Somente Determinístico (1 vs 3 Inst.)</option>
              <option value="LLM_ONLY">Somente LLM (k rodadas)</option>
              <option value="BOTH">Ambos (Determinístico + LLM)</option>
            </select>
          </div>

          {/* Model */}
          <div className="space-y-1.5">
            <label className="font-semibold text-slate-300 block">Modelo LLM Avaliador:</label>
            <select
              value={model}
              onChange={(e) => setModel(e.target.value)}
              disabled={executionMode === 'DETERMINISTIC_ONLY'}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-200 focus:outline-none focus:border-purple-500 disabled:opacity-40"
            >
              <option value="gemini-4-hydrogen">gemini-4-hydrogen</option>
              <option value="gemini-4-neon">gemini-4-neon</option>
              <option value="gemini-3.1-flash-lite">gemini-3.1-flash-lite</option>
            </select>
          </div>

          {/* Prompt Strategy */}
          <div className="space-y-1.5">
            <label className="font-semibold text-slate-300 block">Estratégia de Prompt:</label>
            <select
              value={promptStrategy}
              onChange={(e) => setPromptStrategy(e.target.value as LlmPromptStrategy)}
              disabled={executionMode === 'DETERMINISTIC_ONLY'}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-200 focus:outline-none focus:border-purple-500 disabled:opacity-40"
            >
              <option value="WITH_REFERENCE_SQL">Com Consulta-Gabarito de Referência</option>
              <option value="ZERO_SHOT_NO_REF">Zero-Shot (Apenas Esquema + Enunciado)</option>
            </select>
          </div>

          {/* Repetitions k */}
          <div className="space-y-1.5">
            <label className="font-semibold text-slate-300 block">Repetições LLM (k):</label>
            <select
              value={repetitions}
              onChange={(e) => setRepetitions(Number(e.target.value))}
              disabled={executionMode === 'DETERMINISTIC_ONLY'}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-200 focus:outline-none focus:border-purple-500 disabled:opacity-40"
            >
              <option value={1}>k = 1 rodada</option>
              <option value={3}>k = 3 rodadas (TCC)</option>
              <option value={5}>k = 5 rodadas</option>
            </select>
          </div>

          {/* Temperature */}
          <div className="space-y-1.5">
            <label className="font-semibold text-slate-300 flex items-center justify-between">
              <span>Temperatura LLM:</span>
              <span className="font-mono text-purple-400 font-bold">{temperature.toFixed(1)}</span>
            </label>
            <input
              type="range"
              min="0"
              max="1"
              step="0.1"
              value={temperature}
              disabled={executionMode === 'DETERMINISTIC_ONLY'}
              onChange={(e) => setTemperature(Number(e.target.value))}
              className="w-full accent-purple-500 cursor-pointer mt-2 disabled:opacity-40"
            />
            <div className="flex justify-between text-[10px] text-slate-500">
              <span>0.0 (Determinístico)</span>
              <span>1.0 (Variável)</span>
            </div>
          </div>
        </div>

        {/* Run All Controls */}
        <div className="pt-3 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            {batchProgress ? (
              <div className="flex items-center gap-3">
                <span className="text-purple-300 font-semibold">
                  Executando caso {batchProgress.current} de {batchProgress.total}...
                </span>
                <div className="w-40 h-2 bg-slate-950 rounded-full overflow-hidden border border-slate-800">
                  <div
                    className="h-full bg-gradient-to-r from-purple-500 to-indigo-500 transition-all"
                    style={{ width: `${(batchProgress.current / batchProgress.total) * 100}%` }}
                  />
                </div>
              </div>
            ) : (
              <span>
                Dataset atual: <strong className="text-slate-200">{testCases.length} casos</strong> (
                <strong className="text-emerald-400">{summary?.evaluatedCases ?? 0} avaliados</strong>) • Persistido automaticamente no servidor.
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {!confirmReset ? (
              <button
                onClick={() => setConfirmReset(true)}
                disabled={Boolean(batchProgress || runningCaseId)}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-950 hover:bg-slate-800 text-slate-400 hover:text-slate-200 text-xs font-medium border border-slate-800 transition disabled:opacity-50"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Restaurar Padrão</span>
              </button>
            ) : (
              <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-amber-950/40 border border-amber-700/50 text-xs">
                <span className="text-amber-200">Confirmar reset?</span>
                <button
                  onClick={handleResetDataset}
                  className="px-2 py-0.5 rounded bg-amber-600 text-white font-semibold hover:bg-amber-500"
                >
                  Sim
                </button>
                <button
                  onClick={() => setConfirmReset(false)}
                  className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 hover:bg-slate-700"
                >
                  Não
                </button>
              </div>
            )}

            <button
              onClick={runAllCases}
              disabled={Boolean(batchProgress || runningCaseId) || testCases.length === 0}
              className="flex items-center gap-2 px-5 py-2 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white text-xs font-bold shadow-lg shadow-purple-600/25 transition disabled:opacity-50"
            >
              <Play className={`w-3.5 h-3.5 ${batchProgress ? 'animate-pulse' : ''}`} />
              <span>{batchProgress ? 'Executando Bateria...' : 'Executar Bateria Completa'}</span>
            </button>
          </div>
        </div>

        {errorMsg && (
          <div className="p-3 rounded-xl bg-red-950/40 border border-red-800 text-red-200 text-xs flex items-center justify-between">
            <span>{errorMsg}</span>
            <button onClick={() => setErrorMsg('')} className="text-red-400 hover:text-red-200">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      {/* Comparative Summary KPI Cards */}
      {summary && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 shadow-lg space-y-1.5">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Acurácia: Exec. 3 Inst. vs LLM</span>
              <Layers className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="flex items-baseline gap-2 font-mono">
              <span className="text-2xl font-bold text-emerald-400">
                {summary.execMultiStats.totalEvaluated > 0 ? `${summary.execMultiStats.accuracyPercent}%` : '—'}
              </span>
              <span className="text-xs text-slate-500">vs</span>
              <span className="text-xl font-bold text-purple-400">
                {summary.llmStats.totalEvaluated > 0 ? `${summary.llmStats.accuracyPercent}%` : '—'}
              </span>
            </div>
            <div className="text-[11px] text-slate-500">
              Exec. 1 Instância: {summary.execSingleStats.totalEvaluated > 0 ? `${summary.execSingleStats.accuracyPercent}%` : '—'}
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 shadow-lg space-y-1.5">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Falsos Positivos Capturados</span>
              <ShieldAlert className="w-4 h-4 text-amber-400" />
            </div>
            <div className="text-2xl font-bold font-mono text-amber-300">
              {summary.multiInstanceFalsePositivesCaught}
            </div>
            <div className="text-[11px] text-slate-500">
              Aprovados na Inst. 1 e bloqueados nas 3 instâncias
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 shadow-lg space-y-1.5">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Consistência Média do LLM</span>
              <Cpu className="w-4 h-4 text-purple-400" />
            </div>
            <div className="text-2xl font-bold font-mono text-white">
              {summary.llmStats.totalEvaluated > 0 ? `${summary.llmStats.consistencyPercent}%` : '—'}
            </div>
            <div className="text-[11px] text-slate-500">
              {summary.llmInconsistentCases} inconsistente(s) • {summary.llmIndeterminateCases ?? 0} indeterminado(s)
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 shadow-lg space-y-1.5">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Rubrica de Feedback (1–5)</span>
              <Star className="w-4 h-4 text-indigo-400" />
            </div>
            <div className="flex items-baseline gap-2 font-mono">
              <span className="text-2xl font-bold text-indigo-300">
                {summary.rubricAverages.evaluatedCount > 0 ? summary.rubricAverages.deterministic.overall : '—'}
              </span>
              <span className="text-xs text-slate-500">Det vs LLM</span>
              <span className="text-xl font-bold text-purple-300">
                {summary.rubricAverages.evaluatedCount > 0 ? summary.rubricAverages.llm.overall : '—'}
              </span>
            </div>
            <div className="text-[11px] text-slate-500">
              {summary.rubricAverages.evaluatedCount} de {summary.evaluatedCases} casos pontuados
            </div>
          </div>
        </div>
      )}

      {/* Side-by-Side Quantitative Comparison Table (Ready for TCC Chapter 5) */}
      {summary && summary.evaluatedCases > 0 && (
        <div className="bg-slate-900 rounded-2xl border border-slate-800 p-5 shadow-xl space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-sm text-white flex items-center gap-2">
              <Split className="w-4 h-4 text-indigo-400" />
              <span>Quadro Comparativo Quantitativo das 3 Abordagens (n = {summary.evaluatedCases})</span>
            </h3>
            <span className="text-[11px] text-slate-500">Métricas calculadas frente ao Ground Truth anotado</span>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-800">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-950 text-slate-400 font-semibold border-b border-slate-800">
                <tr>
                  <th className="py-2.5 px-3">Abordagem de Avaliação</th>
                  <th className="py-2.5 px-3">Acurácia</th>
                  <th className="py-2.5 px-3">Precisão</th>
                  <th className="py-2.5 px-3">Recall</th>
                  <th className="py-2.5 px-3">F1-Score</th>
                  <th className="py-2.5 px-3">Falsos Positivos (FP / FPR)</th>
                  <th className="py-2.5 px-3">Consistência</th>
                  <th className="py-2.5 px-3">Latência Média</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 font-mono">
                <tr className="hover:bg-slate-800/30">
                  <td className="py-2.5 px-3 font-sans font-semibold text-slate-200">
                    Execução — Instância Única (TPC-H Inst. 1)
                  </td>
                  <td className="py-2.5 px-3 text-slate-200">{summary.execSingleStats.accuracyPercent}%</td>
                  <td className="py-2.5 px-3 text-slate-300">{summary.execSingleStats.precisionPercent}%</td>
                  <td className="py-2.5 px-3 text-slate-300">{summary.execSingleStats.recallPercent}%</td>
                  <td className="py-2.5 px-3 text-slate-300">{summary.execSingleStats.f1Percent}%</td>
                  <td className="py-2.5 px-3 text-amber-300">
                    {summary.execSingleStats.fp} ({summary.execSingleStats.falsePositiveRatePercent}%)
                  </td>
                  <td className="py-2.5 px-3 text-emerald-400">100%</td>
                  <td className="py-2.5 px-3 text-slate-400">{summary.execSingleStats.avgLatencyMs} ms</td>
                </tr>
                <tr className="bg-emerald-950/15 hover:bg-emerald-950/25">
                  <td className="py-2.5 px-3 font-sans font-semibold text-emerald-300">
                    Execução — Múltiplas Instâncias (3 Instâncias TPC-H)
                  </td>
                  <td className="py-2.5 px-3 text-emerald-300 font-bold">{summary.execMultiStats.accuracyPercent}%</td>
                  <td className="py-2.5 px-3 text-emerald-300">{summary.execMultiStats.precisionPercent}%</td>
                  <td className="py-2.5 px-3 text-emerald-300">{summary.execMultiStats.recallPercent}%</td>
                  <td className="py-2.5 px-3 text-emerald-300">{summary.execMultiStats.f1Percent}%</td>
                  <td className="py-2.5 px-3 text-emerald-400">
                    {summary.execMultiStats.fp} ({summary.execMultiStats.falsePositiveRatePercent}%)
                  </td>
                  <td className="py-2.5 px-3 text-emerald-400">100%</td>
                  <td className="py-2.5 px-3 text-slate-400">{summary.execMultiStats.avgLatencyMs} ms</td>
                </tr>
                <tr className="bg-purple-950/15 hover:bg-purple-950/25">
                  <td className="py-2.5 px-3 font-sans font-semibold text-purple-300">
                    LLM-as-a-Judge (Voto Majoritário — {model})
                  </td>
                  <td className="py-2.5 px-3 text-purple-300 font-bold">{summary.llmStats.accuracyPercent}%</td>
                  <td className="py-2.5 px-3 text-purple-300">{summary.llmStats.precisionPercent}%</td>
                  <td className="py-2.5 px-3 text-purple-300">{summary.llmStats.recallPercent}%</td>
                  <td className="py-2.5 px-3 text-purple-300">{summary.llmStats.f1Percent}%</td>
                  <td className="py-2.5 px-3 text-rose-300">
                    {summary.llmStats.fp} ({summary.llmStats.falsePositiveRatePercent}%)
                  </td>
                  <td className="py-2.5 px-3 text-purple-300">{summary.llmStats.consistencyPercent}%</td>
                  <td className="py-2.5 px-3 text-slate-400">{summary.llmStats.avgLatencyMs} ms</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Test Cases Dataset Table */}
      <div className="bg-slate-900 rounded-2xl border border-slate-800 p-5 shadow-xl space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h3 className="font-bold text-base text-white">
            Dataset de Consultas Anotadas ({testCases.length} casos)
          </h3>
          <span className="text-xs text-slate-400">
            Clique em &quot;Inspecionar & Rubrica&quot; para comparar feedbacks lado a lado e avaliar a qualidade pedagógica.
          </span>
        </div>

        <div className="overflow-x-auto rounded-xl border border-slate-800">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-950 text-slate-400 font-semibold border-b border-slate-800">
              <tr>
                <th className="py-3 px-3">Caso de Teste / Exercício</th>
                <th className="py-3 px-3">Ground Truth</th>
                <th className="py-3 px-3">Exec. (1 Inst.)</th>
                <th className="py-3 px-3">Exec. (3 Inst.)</th>
                <th className="py-3 px-3">LLM (k rodadas)</th>
                <th className="py-3 px-3">Rubrica</th>
                <th className="py-3 px-3 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {testCases.map((tc) => {
                const res = results[tc.id];
                const isRunningThis = runningCaseId === tc.id;
                const catStyle = CATEGORY_LABELS[tc.category] || CATEGORY_LABELS.ERRO_SEMANTICO;

                return (
                  <tr key={tc.id} className="hover:bg-slate-800/30 transition-colors">
                    <td className="py-3 px-3 max-w-xs">
                      <div className="font-semibold text-slate-100">{tc.label}</div>
                      <div className="text-[11px] text-slate-400 mt-0.5 truncate">{tc.exerciseTitle}</div>
                      <div className="mt-1.5 flex items-center gap-1.5 flex-wrap">
                        <span className={`text-[10px] font-semibold px-2 py-0.5 rounded border ${catStyle.color}`}>
                          {catStyle.label}
                        </span>
                        <span className="text-[10px] font-mono text-slate-500">{tc.difficulty}</span>
                      </div>
                    </td>

                    <td className="py-3 px-3 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleUpdateGroundTruth(tc.id, !tc.groundTruth)}
                        title="Clique para alternar manualmente o Ground Truth deste caso"
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold border transition hover:brightness-110 ${
                          tc.groundTruth
                            ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30'
                            : 'bg-rose-500/10 text-rose-300 border-rose-500/30'
                        }`}
                      >
                        {tc.groundTruth ? 'Correta' : 'Incorreta'}
                      </button>
                    </td>

                    <td className="py-3 px-3 whitespace-nowrap">
                      {res?.execSingle ? (
                        renderVerdictBadge(res.execSingle.verdict, res.execSingle.matchesGroundTruth)
                      ) : (
                        <span className="text-slate-600 italic">Pendente</span>
                      )}
                    </td>

                    <td className="py-3 px-3 whitespace-nowrap">
                      {res?.execMulti ? (
                        <div className="space-y-1">
                          {renderVerdictBadge(res.execMulti.verdict, res.execMulti.matchesGroundTruth)}
                          {res.execMulti.caughtFalsePositiveFromSingle && (
                            <div className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30 font-semibold w-fit">
                              FP Detectado!
                            </div>
                          )}
                        </div>
                      ) : (
                        <span className="text-slate-600 italic">Pendente</span>
                      )}
                    </td>

                    <td className="py-3 px-3 whitespace-nowrap">
                      {res?.llmEval ? (
                        <div className="space-y-1">
                          {renderVerdictBadge(res.llmEval.majorityVerdict, res.llmEval.matchesGroundTruth)}
                          <div className="flex items-center gap-1.5 text-[10px] font-mono text-slate-400">
                            <span
                              className={
                                res.llmEval.isFullyConsistent
                                  ? 'text-emerald-400'
                                  : 'text-amber-400 font-bold'
                              }
                            >
                              Consist.: {res.llmEval.consistencyPercent}%
                            </span>
                            <span>•</span>
                            <span>{Math.round(res.llmEval.avgLatencyMs)}ms</span>
                          </div>
                        </div>
                      ) : (
                        <span className="text-slate-600 italic">Não executado</span>
                      )}
                    </td>

                    <td className="py-3 px-3 whitespace-nowrap">
                      {res?.rubric ? (
                        <span className="inline-flex items-center gap-1 text-[11px] text-emerald-300 font-semibold">
                          <Check className="w-3.5 h-3.5" /> Pontuada
                        </span>
                      ) : res ? (
                        <span className="text-[11px] text-slate-500">Aguardando</span>
                      ) : (
                        <span className="text-slate-600">—</span>
                      )}
                    </td>

                    <td className="py-3 px-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          onClick={() => runSingleCase(tc.id)}
                          disabled={Boolean(runningCaseId || batchProgress)}
                          title="Executar experimento para este caso"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-purple-600/20 hover:bg-purple-600/40 text-purple-300 border border-purple-500/30 font-semibold transition disabled:opacity-40"
                        >
                          <Play className={`w-3 h-3 ${isRunningThis ? 'animate-spin' : ''}`} />
                          <span>{isRunningThis ? 'Rodando...' : 'Executar'}</span>
                        </button>
                        <button
                          onClick={() => openInspector(tc.id)}
                          title="Inspecionar detalhes e avaliar feedback"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-medium transition"
                        >
                          <Eye className="w-3 h-3 text-indigo-400" />
                          <span>Inspecionar</span>
                        </button>
                        <button
                          onClick={() => handleDeleteCase(tc.id)}
                          title="Remover caso"
                          className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-slate-800 transition"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Detailed Inspector + Side-by-Side Feedback + Rubric Scoring Modal */}
      {inspectedCase && (
        <div className="fixed inset-0 bg-slate-950/85 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-5xl w-full max-h-[92vh] overflow-y-auto p-6 space-y-6 shadow-2xl">
            {/* Modal Header */}
            <div className="flex items-start justify-between gap-4 border-b border-slate-800 pb-4">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300">
                    {inspectedCase.exerciseTitle}
                  </span>
                  <span
                    className={`text-xs font-bold px-2.5 py-0.5 rounded-full border ${
                      inspectedCase.groundTruth
                        ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                        : 'bg-rose-500/15 text-rose-300 border-rose-500/40'
                    }`}
                  >
                    Ground Truth: {inspectedCase.groundTruth ? 'CORRETA' : 'INCORRETA'}
                  </span>
                </div>
                <h3 className="text-lg font-bold text-white mt-2">{inspectedCase.label}</h3>
                <p className="text-xs text-slate-400 mt-1">{inspectedCase.groundTruthJustification}</p>
              </div>
              <button
                onClick={() => setInspectedCaseId(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Statement + SQL Comparison */}
            <div className="space-y-3">
              <div className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800 text-xs text-slate-300 leading-relaxed">
                <span className="font-semibold text-slate-400 uppercase text-[10px] block mb-1">Enunciado:</span>
                {inspectedCase.statement}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <span className="text-[11px] font-semibold text-indigo-300 block mb-1">
                    Consulta SQL Submetida (Estudante):
                  </span>
                  <pre className="p-3 rounded-xl bg-slate-950 border border-indigo-900/50 font-mono text-xs text-slate-200 overflow-x-auto leading-relaxed">
                    {inspectedCase.studentSql}
                  </pre>
                </div>
                <div>
                  <span className="text-[11px] font-semibold text-emerald-300 block mb-1">
                    Consulta-Gabarito (Referência):
                  </span>
                  <pre className="p-3 rounded-xl bg-slate-950 border border-emerald-900/50 font-mono text-xs text-slate-300 overflow-x-auto leading-relaxed">
                    {inspectedCase.canonicalSql}
                  </pre>
                </div>
              </div>
            </div>

            {!inspectedResult ? (
              <div className="p-8 rounded-xl bg-slate-950/60 border border-slate-800 text-center space-y-3">
                <p className="text-sm text-slate-400">Este caso ainda não foi executado no experimento comparativo.</p>
                <button
                  onClick={() => runSingleCase(inspectedCase.id)}
                  disabled={Boolean(runningCaseId)}
                  className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold shadow"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>{runningCaseId === inspectedCase.id ? 'Executando...' : 'Executar Experimento Agora'}</span>
                </button>
              </div>
            ) : (
              <>
                {/* Independent Ground Truth Editor */}
                <div className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800 flex flex-col sm:flex-row sm:items-center gap-3 text-xs">
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-semibold text-slate-400">Ground Truth Manual:</span>
                    <button
                      type="button"
                      onClick={() => handleUpdateGroundTruth(inspectedCase.id, true, editGtJustification)}
                      className={`px-2.5 py-1 rounded-lg font-bold border ${
                        inspectedCase.groundTruth
                          ? 'bg-emerald-600 text-white border-emerald-500'
                          : 'bg-slate-900 text-slate-400 border-slate-800'
                      }`}
                    >
                      Correta
                    </button>
                    <button
                      type="button"
                      onClick={() => handleUpdateGroundTruth(inspectedCase.id, false, editGtJustification)}
                      className={`px-2.5 py-1 rounded-lg font-bold border ${
                        !inspectedCase.groundTruth
                          ? 'bg-rose-600 text-white border-rose-500'
                          : 'bg-slate-900 text-slate-400 border-slate-800'
                      }`}
                    >
                      Incorreta
                    </button>
                  </div>
                  <input
                    type="text"
                    value={editGtJustification}
                    onChange={(e) => setEditGtJustification(e.target.value)}
                    placeholder="Justificativa do Ground Truth..."
                    className="flex-1 bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1 text-slate-200 focus:outline-none focus:border-purple-500"
                  />
                  <button
                    type="button"
                    onClick={() => handleUpdateGroundTruth(inspectedCase.id, inspectedCase.groundTruth, editGtJustification)}
                    className="px-3 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold border border-slate-700 shrink-0"
                  >
                    Salvar GT
                  </button>
                </div>

                {/* 3-Method Verdict Summary */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                  {/* Single Instance */}
                  <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
                    <div className="font-semibold text-slate-300 flex items-center justify-between">
                      <span>1. Execução (1 Instância)</span>
                      <span className="font-mono text-slate-500">
                        {inspectedResult.execSingle ? `${inspectedResult.execSingle.latencyMs}ms` : '—'}
                      </span>
                    </div>
                    {inspectedResult.execSingle ? (
                      <>
                        {renderVerdictBadge(
                          inspectedResult.execSingle.verdict,
                          inspectedResult.execSingle.matchesGroundTruth
                        )}
                        <div className="text-[11px] font-mono text-slate-400 pt-1">
                          Status: {inspectedResult.execSingle.status}
                        </div>
                      </>
                    ) : (
                      <div className="text-slate-500 italic">Não executado neste modo.</div>
                    )}
                  </div>

                  {/* Multi Instance */}
                  <div className="p-4 rounded-xl bg-slate-950 border border-emerald-900/50 space-y-2">
                    <div className="font-semibold text-emerald-300 flex items-center justify-between">
                      <span>2. Execução (3 Instâncias)</span>
                      <span className="font-mono text-slate-500">
                        {inspectedResult.execMulti ? `${inspectedResult.execMulti.latencyMs}ms` : '—'}
                      </span>
                    </div>
                    {inspectedResult.execMulti ? (
                      <>
                        {renderVerdictBadge(
                          inspectedResult.execMulti.verdict,
                          inspectedResult.execMulti.matchesGroundTruth
                        )}
                        <div className="space-y-1 pt-1">
                          {inspectedResult.execMulti.instanceBreakdown.map((ib) => (
                            <div key={ib.instanceId} className="flex items-center justify-between text-[11px] text-slate-400">
                              <span className="truncate">{ib.instanceName.replace('TPC-H ', '')}</span>
                              <span className={ib.passed ? 'text-emerald-400 font-bold' : 'text-rose-400 font-bold'}>
                                {ib.passed ? 'PASS' : ib.status || 'FAIL'}
                              </span>
                            </div>
                          ))}
                        </div>
                      </>
                    ) : (
                      <div className="text-slate-500 italic">Não executado neste modo.</div>
                    )}
                  </div>

                  {/* LLM */}
                  <div className="p-4 rounded-xl bg-slate-950 border border-purple-900/50 space-y-2">
                    <div className="font-semibold text-purple-300 flex items-center justify-between">
                      <span>3. LLM ({inspectedResult.config.model})</span>
                      <span className="font-mono text-slate-500">
                        {inspectedResult.llmEval ? `${inspectedResult.llmEval.avgLatencyMs}ms` : '—'}
                      </span>
                    </div>
                    {inspectedResult.llmEval ? (
                      <>
                        {renderVerdictBadge(
                          inspectedResult.llmEval.majorityVerdict,
                          inspectedResult.llmEval.matchesGroundTruth
                        )}
                        <div className="text-[11px] text-slate-400 pt-1 space-y-0.5">
                          <div>
                            Votos: <strong className="text-emerald-400">{inspectedResult.llmEval.verdictTrueCount} Correta</strong> /{' '}
                            <strong className="text-rose-400">{inspectedResult.llmEval.verdictFalseCount} Incorreta</strong>
                            {inspectedResult.llmEval.verdictIndeterminateCount > 0 && (
                              <>
                                {' / '}
                                <strong className="text-amber-400">{inspectedResult.llmEval.verdictIndeterminateCount} Indet.</strong>
                              </>
                            )}
                          </div>
                          <div>
                            Consistência:{' '}
                            <strong className={inspectedResult.llmEval.isFullyConsistent ? 'text-emerald-400' : 'text-amber-400'}>
                              {inspectedResult.llmEval.consistencyPercent}%
                            </strong>{' '}
                            (T={inspectedResult.config.temperature}, {inspectedResult.config.promptStrategy === 'WITH_REFERENCE_SQL' ? 'c/ Gabarito' : 'Zero-Shot'})
                          </div>
                          {inspectedResult.llmEval.totalTokenUsage?.totalTokens !== undefined && (
                            <div className="font-mono text-[10px] text-slate-500">
                              Tokens totais: {inspectedResult.llmEval.totalTokenUsage.totalTokens}
                            </div>
                          )}
                        </div>
                      </>
                    ) : (
                      <div className="text-slate-500 italic">Não executado (modo somente determinístico).</div>
                    )}
                  </div>
                </div>

                {/* Exact Prompt Record & Individual k LLM Runs */}
                {inspectedResult.llmEval && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-semibold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-purple-400" />
                        <span>Rodadas Individuais do LLM (Consistência & Respostas Indeterminadas)</span>
                      </h4>
                      {inspectedResult.llmEval.promptRecord && (
                        <button
                          type="button"
                          onClick={() => setShowPromptDetails((v) => !v)}
                          className="text-[11px] text-indigo-400 hover:text-indigo-300 underline"
                        >
                          {showPromptDetails ? 'Ocultar Prompt Exato' : 'Ver Prompt Exato Registrado'}
                        </button>
                      )}
                    </div>

                    {showPromptDetails && inspectedResult.llmEval.promptRecord && (
                      <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-2 text-[11px]">
                        <div className="font-mono text-slate-400">
                          Versão: {inspectedResult.llmEval.promptRecord.promptVersion}
                        </div>
                        <pre className="p-2 rounded bg-slate-900 text-slate-300 whitespace-pre-wrap max-h-40 overflow-y-auto font-mono">
                          {inspectedResult.llmEval.promptRecord.systemInstruction}
                        </pre>
                        <pre className="p-2 rounded bg-slate-900 text-slate-300 whitespace-pre-wrap max-h-48 overflow-y-auto font-mono">
                          {inspectedResult.llmEval.promptRecord.userPrompt}
                        </pre>
                      </div>
                    )}

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                      {inspectedResult.llmEval.runs.map((run) => (
                        <div key={run.runIndex} className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-1.5">
                          <div className="flex items-center justify-between font-mono">
                            <span className="text-slate-400 font-bold">Rodada #{run.runIndex}</span>
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                run.verdictLabel === 'CORRECT'
                                  ? 'bg-emerald-500/20 text-emerald-300'
                                  : run.verdictLabel === 'INCORRECT'
                                    ? 'bg-rose-500/20 text-rose-300'
                                    : 'bg-amber-500/20 text-amber-300'
                              }`}
                            >
                              {run.verdictLabel === 'CORRECT'
                                ? 'CORRETA'
                                : run.verdictLabel === 'INCORRECT'
                                  ? 'INCORRETA'
                                  : 'INDETERMINADA'}{' '}
                              ({run.confidence}%)
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-400">
                            <span className="text-purple-300 font-mono">{run.errorCategory}</span> • {run.latencyMs}ms
                            {run.tokenUsage?.totalTokens ? ` • ${run.tokenUsage.totalTokens} tok` : ''}
                          </div>
                          <p className="text-[11px] text-slate-300 leading-relaxed">{run.reasoning}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Side-by-Side Feedback Quality Comparison + Rubric Form */}
                <div className="pt-4 border-t border-slate-800 space-y-4">
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-bold text-white flex items-center gap-2">
                      <Star className="w-4 h-4 text-amber-400" />
                      <span>Comparação e Rubrica de Qualidade do Feedback Formativo (Escala 1–5)</span>
                    </h4>
                    {rubricSavedToast && (
                      <span className="text-xs font-semibold text-emerald-400 flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Avaliação salva no dataset!
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Deterministic Feedback + Rubric */}
                    <div className="p-4 rounded-xl bg-slate-950 border border-emerald-900/40 space-y-4">
                      <div>
                        <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-400 block mb-1">
                          Feedback Determinístico (Execução Multi-Instância):
                        </span>
                        <div className="text-xs font-semibold text-white mb-1">
                          {inspectedResult.execMulti?.feedbackTitle || 'Não executado'}
                        </div>
                        <p className="text-xs text-slate-300 leading-relaxed bg-slate-900/80 p-3 rounded-lg border border-slate-800">
                          {inspectedResult.execMulti?.feedbackMessage || 'Execute no modo Determinístico ou Ambos para visualizar.'}
                        </p>
                      </div>

                      <div className="space-y-2.5 text-xs pt-2 border-t border-slate-800/80">
                        {(
                          [
                            ['technicalAccuracy', 'Correção Técnica (Sem Alucinação)'],
                            ['clarity', 'Clareza e Objetividade'],
                            ['pedagogicalUtility', 'Utilidade Pedagógica'],
                          ] as const
                        ).map(([field, label]) => (
                          <div key={field} className="flex items-center justify-between gap-2">
                            <span className="text-slate-300">{label}</span>
                            <div className="flex items-center gap-1">
                              {[1, 2, 3, 4, 5].map((n) => (
                                <button
                                  key={n}
                                  type="button"
                                  onClick={() => setDetScore({ ...detScore, [field]: n })}
                                  className={`w-6 h-6 rounded text-xs font-mono font-bold transition ${
                                    detScore[field] === n
                                      ? 'bg-emerald-600 text-white'
                                      : 'bg-slate-900 text-slate-400 hover:bg-slate-800'
                                  }`}
                                >
                                  {n}
                                </button>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* LLM Feedback + Rubric */}
                    <div className="p-4 rounded-xl bg-slate-950 border border-purple-900/40 space-y-4">
                      <div>
                        <span className="text-[11px] font-bold uppercase tracking-wider text-purple-400 block mb-1">
                          Feedback Formativo Gerado pelo LLM ({inspectedResult.config.model}):
                        </span>
                        <p className="text-xs text-slate-300 leading-relaxed bg-slate-900/80 p-3 rounded-lg border border-slate-800 min-h-[76px]">
                          {inspectedResult.llmEval?.primaryFeedback || 'Execute no modo LLM ou Ambos para gerar feedback formativo.'}
                        </p>
                      </div>

                      <div className="space-y-2.5 text-xs pt-2 border-t border-slate-800/80">
                        {(
                          [
                            ['technicalAccuracy', 'Correção Técnica (Sem Alucinação)'],
                            ['clarity', 'Clareza e Objetividade'],
                            ['pedagogicalUtility', 'Utilidade Pedagógica'],
                          ] as const
                        ).map(([field, label]) => (
                          <div key={field} className="flex items-center justify-between gap-2">
                            <span className="text-slate-300">{label}</span>
                            <div className="flex items-center gap-1">
                              {[1, 2, 3, 4, 5].map((n) => (
                                <button
                                  key={n}
                                  type="button"
                                  onClick={() => setLlmScore({ ...llmScore, [field]: n })}
                                  className={`w-6 h-6 rounded text-xs font-mono font-bold transition ${
                                    llmScore[field] === n
                                      ? 'bg-purple-600 text-white'
                                      : 'bg-slate-900 text-slate-400 hover:bg-slate-800'
                                  }`}
                                >
                                  {n}
                                </button>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Qualitative Notes & Save */}
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-3">
                    <div className="flex-1">
                      <label className="text-xs font-semibold text-slate-400 block mb-1">
                        Observações Qualitativas do Pesquisador (para discussão no TCC):
                      </label>
                      <input
                        type="text"
                        value={rubricNotes}
                        onChange={(e) => setRubricNotes(e.target.value)}
                        placeholder="Ex: O LLM explicou bem o erro do desconto, mas alucinou que faltava GROUP BY..."
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-purple-500"
                      />
                    </div>
                    <button
                      onClick={handleSaveRubric}
                      disabled={savingRubric}
                      className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold shadow-md transition disabled:opacity-50 shrink-0"
                    >
                      {savingRubric ? 'Salvando...' : 'Salvar Avaliação de Feedback'}
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Create New Annotated Test Case Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-slate-950/85 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="font-bold text-base text-white">Adicionar Caso de Teste Anotado (Ground Truth)</h3>
              <button
                onClick={() => setShowCreateModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {studentSubmissions.length > 0 && (
              <div className="p-3 rounded-xl bg-indigo-950/30 border border-indigo-800/40 text-xs space-y-1.5">
                <label className="font-semibold text-indigo-300 block">
                  Opcional — Importar de uma Submissão Real de Estudante:
                </label>
                <select
                  defaultValue=""
                  onChange={(e) => handleImportSubmission(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-slate-200 focus:outline-none"
                >
                  <option value="">Selecionar submissão registrada...</option>
                  {studentSubmissions.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.exerciseTitle} — {s.passed ? 'CORRETO' : s.status} ({new Date(s.submittedAt).toLocaleTimeString('pt-BR')})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <form onSubmit={handleCreateCase} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-300 block mb-1">Exercício Base (TPC-H):</label>
                  <select
                    value={newExerciseId}
                    onChange={(e) => setNewExerciseId(e.target.value)}
                    required
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-200 focus:outline-none focus:border-purple-500"
                  >
                    {exercises.map((ex) => (
                      <option key={ex.id} value={ex.id}>
                        {ex.title} ({ex.difficulty})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="font-semibold text-slate-300 block mb-1">Categoria do Caso:</label>
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value as TestCaseCategory)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-200 focus:outline-none focus:border-purple-500"
                  >
                    {Object.entries(CATEGORY_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="font-semibold text-slate-300 block mb-1">Rótulo Descritivo do Caso:</label>
                <input
                  type="text"
                  required
                  placeholder="Ex: Erro no JOIN entre ORDERS e LINEITEM"
                  value={newLabel}
                  onChange={(e) => setNewLabel(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-200 focus:outline-none focus:border-purple-500"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-300 block mb-1">Consulta SQL do Estudante a Avaliar:</label>
                <textarea
                  required
                  rows={5}
                  placeholder="SELECT ..."
                  value={newStudentSql}
                  onChange={(e) => setNewStudentSql(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 font-mono text-slate-200 focus:outline-none focus:border-purple-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-300 block mb-1">
                    Rótulo Real (Ground Truth Humano):
                  </label>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setNewGroundTruth(true)}
                      className={`flex-1 py-2 rounded-xl font-bold border transition ${
                        newGroundTruth
                          ? 'bg-emerald-600 text-white border-emerald-500'
                          : 'bg-slate-950 text-slate-400 border-slate-800'
                      }`}
                    >
                      Correta
                    </button>
                    <button
                      type="button"
                      onClick={() => setNewGroundTruth(false)}
                      className={`flex-1 py-2 rounded-xl font-bold border transition ${
                        !newGroundTruth
                          ? 'bg-rose-600 text-white border-rose-500'
                          : 'bg-slate-950 text-slate-400 border-slate-800'
                      }`}
                    >
                      Incorreta
                    </button>
                  </div>
                </div>

                <div>
                  <label className="font-semibold text-slate-300 block mb-1">Justificativa do Ground Truth:</label>
                  <input
                    type="text"
                    placeholder="Por que esta consulta é correta ou incorreta?"
                    value={newJustification}
                    onChange={(e) => setNewJustification(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-200 focus:outline-none focus:border-purple-500"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 hover:bg-slate-700"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 font-bold text-white shadow-md"
                >
                  Adicionar ao Dataset
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Batch JSON Import Modal */}
      {showImportModal && (
        <div className="fixed inset-0 bg-slate-950/85 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="font-bold text-base text-white flex items-center gap-2">
                <Upload className="w-4 h-4 text-indigo-400" />
                <span>Importação em Lote de Casos de Teste (JSON)</span>
              </h3>
              <button
                onClick={() => setShowImportModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-slate-400 leading-relaxed">
              Envie um arquivo <code className="text-slate-200">.json</code> ou cole um array de casos contendo{' '}
              <code className="text-indigo-300">studentSql</code>, <code className="text-indigo-300">groundTruth</code> (booleano) e{' '}
              <code className="text-indigo-300">exerciseId</code> (ou <code className="text-indigo-300">statement</code> +{' '}
              <code className="text-indigo-300">canonicalSql</code>).
            </p>

            <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
              <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 cursor-pointer">
                <Upload className="w-3.5 h-3.5 text-indigo-400" />
                <span>Carregar arquivo .json</span>
                <input type="file" accept=".json,application/json" onChange={handleImportFileChange} className="hidden" />
              </label>

              <div className="flex items-center gap-3">
                <select
                  value={importMode}
                  onChange={(e) => setImportMode(e.target.value as 'append' | 'replace')}
                  className="bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-slate-200 focus:outline-none"
                >
                  <option value="append">Adicionar aos casos atuais</option>
                  <option value="replace">Substituir dataset atual</option>
                </select>
                <button
                  type="button"
                  onClick={downloadImportTemplate}
                  className="text-indigo-400 hover:text-indigo-300 underline font-medium"
                >
                  Baixar modelo JSON
                </button>
              </div>
            </div>

            <textarea
              rows={10}
              value={importJsonText}
              onChange={(e) => setImportJsonText(e.target.value)}
              placeholder='[{"exerciseId": "ex-seed-1", "label": "Caso #1", "studentSql": "SELECT ...", "groundTruth": true, "groundTruthJustification": "..."}]'
              className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 font-mono text-xs text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-purple-500"
            />

            {importFeedback && (
              <div className="p-3 rounded-xl bg-emerald-950/40 border border-emerald-800 text-emerald-200 text-xs">
                {importFeedback}
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setShowImportModal(false)}
                className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 hover:bg-slate-700 text-xs font-semibold"
              >
                Fechar
              </button>
              <button
                type="button"
                onClick={handleImportJsonSubmit}
                disabled={importing || !importJsonText.trim()}
                className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 font-bold text-white text-xs shadow-md disabled:opacity-50"
              >
                {importing ? 'Importando...' : 'Confirmar Importação'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
