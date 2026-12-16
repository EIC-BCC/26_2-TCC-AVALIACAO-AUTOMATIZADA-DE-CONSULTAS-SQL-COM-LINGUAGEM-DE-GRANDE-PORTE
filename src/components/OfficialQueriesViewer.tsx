import React, { useState, useEffect } from 'react';
import { OfficialTpchQuery, QueryExecutionResult } from '../types';
import { Database, Play, Clock, Info, ShieldAlert, Sparkles, Filter, ChevronRight } from 'lucide-react';
import { ResultTable } from './ResultTable';

interface OfficialQueriesViewerProps {
  selectedInstance: string;
}

export const OfficialQueriesViewer: React.FC<OfficialQueriesViewerProps> = ({ selectedInstance }) => {
  const [queries, setQueries] = useState<OfficialTpchQuery[]>([]);
  const [selectedQuery, setSelectedQuery] = useState<OfficialTpchQuery | null>(null);
  const [executing, setExecuting] = useState(false);
  const [result, setResult] = useState<QueryExecutionResult | null>(null);
  const [filterComplexity, setFilterComplexity] = useState('TODOS');

  useEffect(() => {
    fetch('/api/tpch/official-queries')
      .then((res) => res.json())
      .then((data) => {
        if (data.queries?.length) {
          setQueries(data.queries);
          setSelectedQuery(data.queries[0]);
        }
      })
      .catch((err) => console.error('Erro ao buscar consultas oficiais:', err));
  }, []);

  const handleExecuteQuery = async (query: OfficialTpchQuery) => {
    setExecuting(true);
    setResult(null);
    try {
      const res = await fetch('/api/tpch/execute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sql: query.sql, instanceId: selectedInstance })
      });
      const data = await res.json();
      setResult(data);
    } catch (err) {
      console.error('Falha na execução:', err);
    } finally {
      setExecuting(false);
    }
  };

  const filteredQueries = queries.filter((q) => {
    if (filterComplexity === 'TODOS') return true;
    return q.complexity === filterComplexity;
  });

  return (
    <div className="space-y-6">
      {/* Notice Banner Differentiating Official vs Generated (Section 28) */}
      <div className="p-5 rounded-2xl bg-gradient-to-r from-blue-950/40 via-slate-900 to-indigo-950/40 border border-blue-800/40 shadow-lg">
        <div className="flex items-start gap-3">
          <div className="p-2 rounded-lg bg-blue-500/20 text-blue-400 shrink-0 mt-0.5">
            <Info className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-bold text-base text-white">
              Consultas Oficiais do Benchmark TPC-H (Q1 até Q22)
            </h3>
            <p className="text-xs sm:text-sm text-slate-300 mt-1 leading-relaxed">
              Estas 22 consultas fazem parte da especificação internacional do Transaction Processing Performance Council (TPC).
              Elas servem como <strong className="text-blue-300">referência analítica e padrão de comparação</strong>,
              sendo categoricamente diferentes dos exercícios educacionais gerados por LLM.
            </p>
          </div>
        </div>
      </div>

      {/* Main Container */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: 22 Queries List */}
        <div className="lg:col-span-5 space-y-3">
          {/* Filter */}
          <div className="flex items-center justify-between p-3 rounded-xl bg-slate-900 border border-slate-800 text-xs">
            <div className="flex items-center gap-1.5 text-slate-400">
              <Filter className="w-3.5 h-3.5 text-indigo-400" />
              <span>Complexidade:</span>
            </div>
            <select
              value={filterComplexity}
              onChange={(e) => setFilterComplexity(e.target.value)}
              className="bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1 text-slate-200 focus:outline-none focus:border-indigo-500"
            >
              <option value="TODOS">Todas (22 consultas)</option>
              <option value="Básico">Básico</option>
              <option value="Intermediário">Intermediário</option>
              <option value="Avançado">Avançado</option>
              <option value="Especialista">Especialista</option>
            </select>
          </div>

          <div className="max-h-[620px] overflow-y-auto space-y-2 pr-1 scrollbar-thin">
            {filteredQueries.map((q) => (
              <button
                key={q.id}
                onClick={() => {
                  setSelectedQuery(q);
                  setResult(null);
                }}
                className={`w-full text-left p-3.5 rounded-xl border transition-all flex items-start justify-between gap-2 ${
                  selectedQuery?.id === q.id
                    ? 'bg-slate-900 border-indigo-500 shadow-md shadow-indigo-500/10'
                    : 'bg-slate-950/60 border-slate-800/80 hover:bg-slate-900/60 hover:border-slate-700'
                }`}
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-xs px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                      {q.id}
                    </span>
                    <span className="font-semibold text-xs sm:text-sm text-slate-100">{q.name}</span>
                  </div>
                  <p className="text-xs text-slate-400 mt-1 line-clamp-2">{q.businessQuestion}</p>
                  <div className="flex flex-wrap items-center gap-1.5 mt-2">
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-400 font-mono">
                      {q.complexity}
                    </span>
                    <span className="text-[10px] text-slate-500">
                      • {q.tables.join(', ')}
                    </span>
                  </div>
                </div>
                <ChevronRight className={`w-4 h-4 shrink-0 mt-1 ${selectedQuery?.id === q.id ? 'text-indigo-400' : 'text-slate-600'}`} />
              </button>
            ))}
          </div>
        </div>

        {/* Right Column: Selected Query Details, Code & Live Execution */}
        <div className="lg:col-span-7 space-y-4">
          {selectedQuery ? (
            <div className="bg-slate-900 rounded-2xl border border-slate-800 p-5 sm:p-6 shadow-xl space-y-5">
              {/* Query Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-mono font-bold px-2.5 py-0.5 rounded-lg bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                      {selectedQuery.id}
                    </span>
                    <h3 className="text-lg font-bold text-white">{selectedQuery.name}</h3>
                  </div>
                  <div className="flex items-center gap-2 mt-1.5">
                    <span className="text-xs font-semibold px-2 py-0.5 rounded bg-purple-500/20 text-purple-300 border border-purple-500/30">
                      {selectedQuery.complexity}
                    </span>
                    <span className="text-xs text-slate-400 font-mono">
                      Tabelas: {selectedQuery.tables.join(', ')}
                    </span>
                  </div>
                </div>

                <button
                  onClick={() => handleExecuteQuery(selectedQuery)}
                  disabled={executing}
                  className="flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-xs font-semibold shadow-md shadow-indigo-600/20 transition disabled:opacity-50"
                >
                  <Play className={`w-3.5 h-3.5 ${executing ? 'animate-spin' : ''}`} />
                  <span>{executing ? 'Executando Benchmark...' : 'Executar no TPC-H'}</span>
                </button>
              </div>

              {/* Business Description */}
              <div className="space-y-1.5">
                <h4 className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                  Questão de Negócio do Benchmark:
                </h4>
                <p className="text-sm text-slate-200 leading-relaxed bg-slate-950/60 p-3.5 rounded-xl border border-slate-800">
                  {selectedQuery.businessQuestion}
                </p>
              </div>

              {/* Significance */}
              <div className="p-3 rounded-xl bg-indigo-950/30 border border-indigo-900/40 text-xs text-indigo-200">
                <span className="font-semibold text-indigo-300">Significado Acadêmico no TPC-H: </span>
                {selectedQuery.benchmarkSignificance}
              </div>

              {/* SQL Code Block */}
              <div>
                <h4 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
                  Consulta SQL Padrão TPC-H:
                </h4>
                <div className="relative rounded-xl overflow-hidden border border-slate-800 bg-slate-950">
                  <pre className="p-4 font-mono text-xs text-slate-200 overflow-x-auto leading-relaxed max-h-56 scrollbar-thin">
                    {selectedQuery.sql}
                  </pre>
                </div>
              </div>

              {/* Execution Result */}
              {result && (
                <div className="pt-3 border-t border-slate-800 space-y-2">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-blue-400" />
                      Resultado da Execução do Benchmark ({selectedInstance})
                    </h4>
                  </div>
                  <ResultTable
                    columns={result.columns}
                    values={result.values}
                    rowCount={result.rowCount}
                    executionTimeMs={result.executionTimeMs}
                    error={result.error}
                    pageSize={5}
                  />
                </div>
              )}
            </div>
          ) : (
            <div className="h-64 flex items-center justify-center text-slate-500">
              Selecione uma consulta oficial para inspecionar.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
