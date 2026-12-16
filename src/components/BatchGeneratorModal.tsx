import React, { useState } from 'react';
import { ExerciseItem, GenerationExperimentLog } from '../types';
import { Sparkles, Sliders, CheckCircle2, AlertTriangle, XCircle, ArrowRight, Check, RefreshCw, Cpu } from 'lucide-react';

interface BatchGeneratorModalProps {
  onBatchComplete: () => void;
}

const AVAILABLE_CONCEPTS = [
  'SELECT',
  'WHERE',
  'ORDER BY',
  'GROUP BY',
  'HAVING',
  'JOIN',
  'Múltiplos JOINs',
  'Funções de Agregação (SUM, AVG, COUNT)',
  'CASE Condicional',
  'Subconsultas',
  'Subconsultas Correlacionadas',
  'WITH (CTE)',
  'Funções de Janela (Window)',
  'Operações com Datas',
  'Operações com Strings (SUBSTR, LIKE)',
  'EXISTS / NOT EXISTS',
  'IN / NOT IN'
];

export const BatchGeneratorModal: React.FC<BatchGeneratorModalProps> = ({ onBatchComplete }) => {
  const [model, setModel] = useState<'gemini-4-hydrogen' | 'gemini-4-neon' | 'gemini-3.1-flash-lite'>('gemini-4-hydrogen');
  const [quantity, setQuantity] = useState(3);
  const [difficulty, setDifficulty] = useState<'Básico' | 'Intermediário' | 'Avançado' | 'Especialista' | 'Misto'>('Misto');
  const [selectedConcepts, setSelectedConcepts] = useState<string[]>(['JOIN', 'GROUP BY', 'SUM', 'ORDER BY']);
  const [tableTarget, setTableTarget] = useState('Qualquer');
  const [temperature, setTemperature] = useState(0.7);
  const [customDirective, setCustomDirective] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Results
  const [generatedItems, setGeneratedItems] = useState<ExerciseItem[]>([]);
  const [experimentLog, setExperimentLog] = useState<GenerationExperimentLog | null>(null);

  const toggleConcept = (concept: string) => {
    if (selectedConcepts.includes(concept)) {
      setSelectedConcepts(selectedConcepts.filter(c => c !== concept));
    } else {
      setSelectedConcepts([...selectedConcepts, concept]);
    }
  };

  const handleStartGeneration = async () => {
    setIsGenerating(true);
    setErrorMsg('');
    setGeneratedItems([]);
    setExperimentLog(null);

    try {
      const res = await fetch('/api/exercises/generate-batch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model,
          quantity,
          difficulty,
          concepts: selectedConcepts,
          tableCountTarget: tableTarget,
          temperature,
          customDirective: customDirective.trim() || undefined
        })
      });

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.error || 'Erro na resposta do servidor.');
      }

      const data = await res.json();
      setGeneratedItems(data.exercises || []);
      setExperimentLog(data.experimentLog || null);
      onBatchComplete();
    } catch (err: any) {
      console.error('Falha na geração:', err);
      setErrorMsg(err.message || 'Falha ao comunicar com o gerador LLM.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleApproveAll = async () => {
    for (const ex of generatedItems) {
      if (ex.validationStatus !== 'APROVADO') {
        await fetch(`/api/exercises/${ex.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ validationStatus: 'APROVADO', isPublished: true })
        });
      }
    }
    // Update local state
    setGeneratedItems(prev => prev.map(e => ({ ...e, validationStatus: 'APROVADO', isPublished: true })));
    onBatchComplete();
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="p-6 rounded-2xl bg-gradient-to-r from-purple-950/40 via-slate-900 to-indigo-950/40 border border-purple-800/40 shadow-xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-purple-400 font-semibold text-xs tracking-wider uppercase mb-1">
              <Cpu className="w-4 h-4" />
              <span>Pipeline de Geração Offline & Validação Automática</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
              Geração em Lote de Exercícios SQL via LLM
            </h2>
            <p className="text-sm text-slate-400 max-w-3xl mt-1">
              Configure os parâmetros pedagógicos (dificuldade, conceitos e cardinalidade).
              O LLM gera os enunciados e consultas-gabarito, que são <strong className="text-purple-300">automaticamente testados nas 3 instâncias TPC-H</strong> e permanecem <strong className="text-amber-300">pendentes de aprovação humana</strong> na fila de curadoria antes da publicação.
            </p>
          </div>
          <div className="self-start sm:self-auto">
            <select
              value={model}
              onChange={(e) => setModel(e.target.value as any)}
              className="px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-xs font-mono text-slate-200 focus:outline-none focus:border-purple-500"
            >
              <option value="gemini-4-hydrogen">Modelo: gemini-4-hydrogen</option>
              <option value="gemini-4-neon">Modelo: gemini-4-neon</option>
              <option value="gemini-3.1-flash-lite">Modelo: gemini-3.1-flash-lite</option>
            </select>
          </div>
        </div>
      </div>

      {/* Generation Configuration Card */}
      <div className="bg-slate-900 rounded-2xl border border-slate-800 p-6 shadow-xl space-y-6">
        <div className="flex items-center gap-2 text-slate-200 font-bold text-base border-b border-slate-800 pb-3">
          <Sliders className="w-5 h-5 text-purple-400" />
          <span>Parâmetros da Geração em Lote</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {/* Quantity */}
          <div className="space-y-2">
            <label className="text-xs font-semibold text-slate-300 flex items-center justify-between">
              <span>Quantidade de Exercícios:</span>
              <span className="font-mono text-purple-400 font-bold text-sm">{quantity} questões</span>
            </label>
            <input
              type="range"
              min="1"
              max="15"
              step="1"
              value={quantity}
              onChange={(e) => setQuantity(Number(e.target.value))}
              className="w-full accent-purple-500 cursor-pointer"
            />
            <div className="flex justify-between text-[10px] text-slate-500 font-mono">
              <span>1</span>
              <span>5</span>
              <span>10</span>
              <span>15</span>
            </div>
          </div>

          {/* Difficulty */}
          <div className="space-y-2">
            <label className="text-xs font-semibold text-slate-300">
              Nível de Dificuldade Alvo:
            </label>
            <select
              value={difficulty}
              onChange={(e) => setDifficulty(e.target.value as any)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-purple-500"
            >
              <option value="Misto">Misto (Progressão Balanceada)</option>
              <option value="Básico">Básico (Filtros e Projeções)</option>
              <option value="Intermediário">Intermediário (JOINs e Agregações)</option>
              <option value="Avançado">Avançado (Subconsultas e HAVING)</option>
              <option value="Especialista">Especialista (CTEs e Window Functions)</option>
            </select>
          </div>

          {/* Table Count */}
          <div className="space-y-2">
            <label className="text-xs font-semibold text-slate-300">
              Orientação de Tabelas:
            </label>
            <select
              value={tableTarget}
              onChange={(e) => setTableTarget(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-purple-500"
            >
              <option value="Qualquer">Qualquer Cardinalidade</option>
              <option value="1 tabela">Apenas 1 Tabela</option>
              <option value="2 tabelas">Exatamente 2 Tabelas</option>
              <option value="3+ tabelas">3 ou mais Tabelas (Múltiplos JOINs)</option>
            </select>
          </div>

          {/* Temperature */}
          <div className="space-y-2">
            <label className="text-xs font-semibold text-slate-300 flex items-center justify-between">
              <span>Temperatura do LLM (Criatividade):</span>
              <span className="font-mono text-purple-400">{temperature.toFixed(2)}</span>
            </label>
            <input
              type="range"
              min="0.2"
              max="1.0"
              step="0.05"
              value={temperature}
              onChange={(e) => setTemperature(Number(e.target.value))}
              className="w-full accent-purple-500 cursor-pointer"
            />
            <div className="flex justify-between text-[10px] text-slate-500">
              <span>0.2 (Mais Determinístico)</span>
              <span>1.0 (Mais Diverso)</span>
            </div>
          </div>

          {/* Custom Directive */}
          <div className="md:col-span-2 space-y-2">
            <label className="text-xs font-semibold text-slate-300">
              Diretriz Específica do Professor (Opcional):
            </label>
            <input
              type="text"
              placeholder="Ex: Focar em devoluções com returnflag = 'R' e fornecedores europeus..."
              value={customDirective}
              onChange={(e) => setCustomDirective(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-purple-500"
            />
          </div>
        </div>

        {/* SQL Concepts Multi-select */}
        <div className="space-y-2 pt-2">
          <label className="text-xs font-semibold text-slate-300 block">
            Conceitos SQL a Exercitar ({selectedConcepts.length} selecionados):
          </label>
          <div className="flex flex-wrap gap-1.5">
            {AVAILABLE_CONCEPTS.map((c) => {
              const active = selectedConcepts.includes(c);
              return (
                <button
                  key={c}
                  type="button"
                  onClick={() => toggleConcept(c)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium transition ${
                    active
                      ? 'bg-purple-600 text-white shadow-sm'
                      : 'bg-slate-950 border border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700'
                  }`}
                >
                  {c}
                </button>
              );
            })}
          </div>
        </div>

        {/* Start Generation Button */}
        <div className="pt-4 border-t border-slate-800 flex items-center justify-between">
          <div className="text-xs text-slate-500">
            A geração executa em lote e armazena metadados para replicação experimental.
          </div>
          <button
            onClick={handleStartGeneration}
            disabled={isGenerating || selectedConcepts.length === 0}
            className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white text-xs font-bold shadow-lg shadow-purple-600/25 transition disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Sparkles className={`w-4 h-4 ${isGenerating ? 'animate-spin' : ''}`} />
            <span>{isGenerating ? 'Gerando e Validando no TPC-H...' : 'Iniciar Geração em Lote'}</span>
          </button>
        </div>

        {errorMsg && (
          <div className="p-3.5 rounded-xl bg-red-950/40 border border-red-800/80 text-red-200 text-xs">
            {errorMsg}
          </div>
        )}
      </div>

      {/* Batch Results & Automated Validation Summary */}
      {experimentLog && generatedItems.length > 0 && (
        <div className="bg-slate-900 rounded-2xl border border-slate-800 p-6 shadow-xl space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-4">
            <div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                <h3 className="font-bold text-lg text-white">
                  Resultado da Geração e Validação Automática
                </h3>
              </div>
              <p className="text-xs text-slate-400 mt-1">
                Lote concluído em {experimentLog.durationMs} ms • Executáveis com dados nas 3 instâncias: {experimentLog.approvalRatePercent}%
                {experimentLog.tokenUsage?.totalTokens ? ` • Tokens: ${experimentLog.tokenUsage.totalTokens}` : ''}
                {' • '}Todos os itens aguardam revisão semântica na aba Curadoria.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={handleApproveAll}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold shadow transition"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Aprovar Todos Manualmente</span>
              </button>
            </div>
          </div>

          {/* Validation Metrics Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-center">
              <div className="text-slate-400">Total Produzido</div>
              <div className="text-lg font-bold text-white mt-1 font-mono">{experimentLog.producedCount}</div>
            </div>
            <div className="p-3 rounded-xl bg-emerald-950/30 border border-emerald-800/40 text-center">
              <div className="text-emerald-400">Executáveis (3 Inst. c/ Dados)</div>
              <div className="text-lg font-bold text-emerald-300 mt-1 font-mono">{experimentLog.validCount}</div>
            </div>
            <div className="p-3 rounded-xl bg-amber-950/30 border border-amber-800/40 text-center">
              <div className="text-amber-400">Vazio em ≥1 Instância</div>
              <div className="text-lg font-bold text-amber-300 mt-1 font-mono">{experimentLog.emptyResultCount ?? 0}</div>
            </div>
            <div className="p-3 rounded-xl bg-rose-950/30 border border-rose-800/40 text-center">
              <div className="text-rose-400">Erro de Execução</div>
              <div className="text-lg font-bold text-rose-300 mt-1 font-mono">{experimentLog.invalidCount}</div>
            </div>
          </div>

          {/* Generated Items List */}
          <div className="space-y-3">
            <h4 className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
              Exercícios Gerados neste Lote:
            </h4>

            {generatedItems.map((ex, idx) => (
              <div
                key={ex.id}
                className="p-4 rounded-xl bg-slate-950 border border-slate-800 hover:border-slate-700 transition space-y-3"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs px-2 py-0.5 rounded bg-slate-800 text-slate-400 font-bold">
                      #{idx + 1}
                    </span>
                    <h5 className="font-bold text-sm text-slate-100">{ex.title}</h5>
                    <span className="text-[10px] px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300 font-semibold">
                      {ex.difficulty}
                    </span>
                  </div>

                  {/* Validation Status Badge */}
                  <div className="flex items-center gap-1.5">
                    {ex.validationStatus === 'APROVADO' && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                        <CheckCircle2 className="w-3 h-3" /> APROVADO
                      </span>
                    )}
                    {ex.validationStatus === 'NECESSITA_REVISAO' && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40">
                        <AlertTriangle className="w-3 h-3" /> NECESSITA REVISÃO
                      </span>
                    )}
                    {ex.validationStatus === 'INVALIDO' && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300 border border-rose-500/40">
                        <XCircle className="w-3 h-3" /> INVÁLIDO
                      </span>
                    )}
                  </div>
                </div>

                <p className="text-xs text-slate-300 leading-relaxed">{ex.statement}</p>

                {/* SQL Gabarito Box */}
                <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800 font-mono text-[11px] text-slate-300 overflow-x-auto">
                  {ex.canonicalSql}
                </div>

                {ex.instanceValidations && ex.instanceValidations.length > 0 && (
                  <div className="flex flex-wrap gap-2 text-[11px] font-mono">
                    {ex.instanceValidations.map((iv) => (
                      <span
                        key={iv.instanceId}
                        className={`px-2 py-0.5 rounded border ${
                          !iv.executable
                            ? 'bg-rose-950/40 text-rose-300 border-rose-800/50'
                            : iv.isEmpty
                              ? 'bg-amber-950/40 text-amber-300 border-amber-800/50'
                              : 'bg-emerald-950/30 text-emerald-300 border-emerald-800/40'
                        }`}
                      >
                        {iv.instanceId}: {!iv.executable ? 'ERRO' : `${iv.rowCount} linhas`}
                      </span>
                    ))}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 pt-1">
                  <div className="flex items-center gap-2">
                    <span>Tabelas: {ex.tables.join(', ')}</span>
                    <span>•</span>
                    <span>Conceitos: {ex.concepts.join(', ')}</span>
                  </div>
                  {ex.validationMessage && (
                    <span className="italic text-slate-400">{ex.validationMessage}</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
