import React, { useState } from 'react';
import { TableMeta, QueryExecutionResult } from '../types';
import { Database, Key, Link2, Eye, Table2, Layers, Search, Sparkles } from 'lucide-react';
import { ResultTable } from './ResultTable';

interface TpchSchemaViewerProps {
  schema: TableMeta[];
  selectedInstance: string;
}

export const TpchSchemaViewer: React.FC<TpchSchemaViewerProps> = ({ schema, selectedInstance }) => {
  const [selectedTable, setSelectedTable] = useState<TableMeta>(schema[0] || null);
  const [sampleData, setSampleData] = useState<QueryExecutionResult | null>(null);
  const [loadingSample, setLoadingSample] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  const loadSample = async (tableName: string) => {
    setLoadingSample(true);
    try {
      const res = await fetch(`/api/tpch/sample/${tableName}?instanceId=${selectedInstance}`);
      const data = await res.json();
      setSampleData(data);
    } catch (err) {
      console.error('Falha ao carregar amostra:', err);
    } finally {
      setLoadingSample(false);
    }
  };

  const handleSelectTable = (tbl: TableMeta) => {
    setSelectedTable(tbl);
    setSampleData(null);
  };

  const filteredTables = schema.filter(t =>
    t.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    t.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
    t.columns.some(c => c.name.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  return (
    <div className="space-y-6">
      {/* Title & Introduction Banner */}
      <div className="p-6 rounded-2xl bg-gradient-to-r from-slate-900 via-slate-900 to-indigo-950/40 border border-slate-800 shadow-xl">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-indigo-400 font-semibold text-xs tracking-wider uppercase mb-1">
              <Database className="w-4 h-4" />
              <span>Esquema Relacional do Benchmark TPC-H</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
              Dicionário de Dados e Diagrama Relacional
            </h2>
            <p className="text-sm text-slate-400 max-w-3xl mt-1">
              O TPC-H modela um sistema de apoio à decisão (OLAP) de comércio global composto por 8 tabelas centrais,
              conectadas por relacionamentos em estrela e floco de neve.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-xs font-mono text-slate-300">
              8 Tabelas • 61 Colunas
            </span>
          </div>
        </div>

        {/* Visual ER Relational Map Summary */}
        <div className="mt-6 pt-6 border-t border-slate-800/80">
          <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3 flex items-center gap-2">
            <Layers className="w-3.5 h-3.5 text-indigo-400" />
            Topologia Relacional (Chaves Estrangeiras & Cardinalidade)
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2 text-center text-xs">
            {schema.map((t) => (
              <button
                key={t.name}
                onClick={() => handleSelectTable(t)}
                className={`p-2.5 rounded-xl border transition-all text-left flex flex-col justify-between ${
                  selectedTable?.name === t.name
                    ? 'bg-indigo-600/20 border-indigo-500 text-white shadow-md shadow-indigo-500/10'
                    : 'bg-slate-950/60 border-slate-800 text-slate-300 hover:border-slate-700 hover:bg-slate-900'
                }`}
              >
                <div>
                  <div className="font-bold text-xs flex items-center justify-between">
                    <span>{t.name}</span>
                    <Table2 className="w-3 h-3 text-slate-500" />
                  </div>
                  <div className="text-[10px] text-slate-400 mt-1 font-mono">
                    {t.columns.length} colunas
                  </div>
                </div>
                <div className="text-[10px] text-emerald-400 font-mono mt-2 pt-1 border-t border-slate-800/80">
                  {t.rowCount !== undefined ? `${t.rowCount} linhas` : 'ativo'}
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main Split: Left Table List + Right Table Details */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Table Selector & Search */}
        <div className="lg:col-span-4 space-y-3">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              placeholder="Filtrar tabelas ou colunas..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-2 bg-slate-900 border border-slate-800 rounded-xl text-xs text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-indigo-500 transition"
            />
          </div>

          <div className="space-y-2">
            {filteredTables.map((tbl) => (
              <div
                key={tbl.name}
                onClick={() => handleSelectTable(tbl)}
                className={`p-3.5 rounded-xl border cursor-pointer transition-all ${
                  selectedTable?.name === tbl.name
                    ? 'bg-slate-900 border-indigo-500/80 shadow-md shadow-indigo-500/10'
                    : 'bg-slate-950/50 border-slate-800/80 hover:bg-slate-900/60 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Database className={`w-4 h-4 ${selectedTable?.name === tbl.name ? 'text-indigo-400' : 'text-slate-500'}`} />
                    <span className="font-bold text-sm text-slate-100">{tbl.name}</span>
                  </div>
                  <span className="text-[11px] px-2 py-0.5 rounded bg-slate-800 text-slate-300 font-mono">
                    {tbl.rowCount} linhas
                  </span>
                </div>
                <p className="text-xs text-slate-400 mt-1 line-clamp-2">{tbl.description}</p>
                <div className="flex items-center gap-2 mt-2 pt-2 border-t border-slate-800/60 text-[11px] text-slate-500">
                  <span>PK: {tbl.primaryKey.join(', ')}</span>
                  {tbl.foreignKeys.length > 0 && (
                    <>
                      <span>•</span>
                      <span>{tbl.foreignKeys.length} FK(s)</span>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right Column: Selected Table Detailed Inspector & Live Data */}
        <div className="lg:col-span-8 space-y-4">
          {selectedTable ? (
            <div className="bg-slate-900 rounded-2xl border border-slate-800 p-5 sm:p-6 shadow-xl space-y-6">
              {/* Table Header Info */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-4">
                <div>
                  <div className="flex items-center gap-2.5">
                    <h3 className="text-xl font-bold text-white tracking-tight">{selectedTable.name}</h3>
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                      Tabela TPC-H
                    </span>
                  </div>
                  <p className="text-sm text-slate-400 mt-1">{selectedTable.description}</p>
                </div>

                <button
                  onClick={() => loadSample(selectedTable.name)}
                  disabled={loadingSample}
                  className="flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-md shadow-indigo-600/20 transition disabled:opacity-50"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>{loadingSample ? 'Consultando...' : 'Ver Dados de Amostra (10 Linhas)'}</span>
                </button>
              </div>

              {/* Foreign Keys / Relational Connections */}
              {selectedTable.foreignKeys.length > 0 && (
                <div className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800/80 space-y-2">
                  <span className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                    <Link2 className="w-3.5 h-3.5 text-indigo-400" />
                    Relacionamentos de Chave Estrangeira (FKs):
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    {selectedTable.foreignKeys.map((fk, i) => (
                      <div key={i} className="p-2 rounded bg-slate-900 border border-slate-800 text-slate-300 flex items-center justify-between font-mono">
                        <span className="text-amber-400">{fk.column}</span>
                        <span className="text-slate-500 font-sans">referencia →</span>
                        <span className="text-indigo-400 font-semibold">{fk.refTable}.{fk.refColumn}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Columns Table */}
              <div>
                <h4 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2.5">
                  Atributos e Tipos de Dados
                </h4>
                <div className="overflow-x-auto rounded-xl border border-slate-800">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead className="bg-slate-950 text-slate-400 font-semibold border-b border-slate-800">
                      <tr>
                        <th className="py-2.5 px-3">Atributo</th>
                        <th className="py-2.5 px-3">Tipo de Dado</th>
                        <th className="py-2.5 px-3">Chave</th>
                        <th className="py-2.5 px-3">Descrição Pedagógica</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60 font-mono">
                      {selectedTable.columns.map((col) => (
                        <tr key={col.name} className="hover:bg-slate-800/30 transition-colors">
                          <td className="py-2.5 px-3 font-semibold text-slate-200">
                            {col.name}
                          </td>
                          <td className="py-2.5 px-3 text-indigo-400">
                            {col.type}
                          </td>
                          <td className="py-2.5 px-3 font-sans">
                            {col.isPk && (
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-amber-500/20 text-amber-300 border border-amber-500/30 mr-1">
                                <Key className="w-2.5 h-2.5" /> PK
                              </span>
                            )}
                            {col.isFk && (
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                                <Link2 className="w-2.5 h-2.5" /> FK
                              </span>
                            )}
                            {!col.isPk && !col.isFk && (
                              <span className="text-slate-600 text-[11px]">-</span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 font-sans text-slate-400 text-xs">
                            {col.description || 'Atributo de dados'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Sample Data Viewer when requested */}
              {sampleData && (
                <div className="pt-4 border-t border-slate-800 space-y-2">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
                      Amostra de Dados Reais do TPC-H ({selectedTable.name})
                    </h4>
                    <span className="text-[11px] text-slate-500">
                      Executado na {selectedInstance}
                    </span>
                  </div>
                  <ResultTable
                    columns={sampleData.columns}
                    values={sampleData.values}
                    rowCount={sampleData.rowCount}
                    executionTimeMs={sampleData.executionTimeMs}
                    error={sampleData.error}
                    pageSize={5}
                  />
                </div>
              )}
            </div>
          ) : (
            <div className="h-64 flex items-center justify-center text-slate-500">
              Selecione uma tabela para inspecionar seus atributos.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
