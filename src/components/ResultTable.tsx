import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, Clock, Hash, AlertTriangle } from 'lucide-react';

interface ResultTableProps {
  columns: string[];
  values: any[][];
  rowCount: number;
  executionTimeMs?: number;
  error?: string;
  pageSize?: number;
}

export const ResultTable: React.FC<ResultTableProps> = ({
  columns,
  values,
  rowCount,
  executionTimeMs,
  error,
  pageSize = 10
}) => {
  const [currentPage, setCurrentPage] = useState(1);

  if (error) {
    return (
      <div className="p-4 rounded-xl bg-red-950/40 border border-red-800/80 text-red-200">
        <div className="flex items-center gap-2 font-semibold text-sm mb-1 text-red-300">
          <AlertTriangle className="w-4 h-4 text-red-400" />
          <span>Erro na Execução da Consulta SQL</span>
        </div>
        <pre className="font-mono text-xs whitespace-pre-wrap bg-slate-950/60 p-3 rounded-lg border border-red-900/50 text-red-300 mt-2">
          {error}
        </pre>
      </div>
    );
  }

  if (columns.length === 0 && rowCount === 0) {
    return (
      <div className="h-44 flex flex-col items-center justify-center text-center p-6 bg-slate-950/50 rounded-xl border border-slate-800/80 text-slate-500">
        <Hash className="w-8 h-8 mb-2 text-slate-600" />
        <p className="text-sm">Nenhum resultado para exibir ainda.</p>
        <p className="text-xs text-slate-600 mt-1">Execute uma consulta SQL para visualizar as linhas retornadas.</p>
      </div>
    );
  }

  const totalPages = Math.ceil(values.length / pageSize) || 1;
  const startIdx = (currentPage - 1) * pageSize;
  const currentRows = values.slice(startIdx, startIdx + pageSize);

  return (
    <div className="flex flex-col bg-slate-900 rounded-xl border border-slate-800 overflow-hidden shadow-lg">
      {/* Table Header Summary Bar */}
      <div className="flex flex-wrap items-center justify-between px-4 py-2 bg-slate-950 border-b border-slate-800 text-xs">
        <div className="flex items-center gap-4 text-slate-400">
          <span className="flex items-center gap-1 font-medium text-slate-300">
            <Hash className="w-3.5 h-3.5 text-indigo-400" />
            <span>{rowCount} {rowCount === 1 ? 'linha retornada' : 'linhas retornadas'}</span>
          </span>
          <span className="text-slate-500">•</span>
          <span>{columns.length} {columns.length === 1 ? 'coluna' : 'colunas'}</span>
        </div>

        {executionTimeMs !== undefined && (
          <div className="flex items-center gap-1.5 text-slate-400">
            <Clock className="w-3.5 h-3.5 text-blue-400" />
            <span>{executionTimeMs} ms</span>
          </div>
        )}
      </div>

      {/* Data Grid with Horizontal Scrolling */}
      <div className="overflow-x-auto max-h-[360px] scrollbar-thin">
        <table className="w-full text-left border-collapse text-xs">
          <thead className="bg-slate-950/90 text-slate-400 font-semibold uppercase tracking-wider sticky top-0 z-10 border-b border-slate-800">
            <tr>
              <th className="py-2.5 px-3 w-10 text-center text-slate-600 border-r border-slate-800/60 font-mono">
                #
              </th>
              {columns.map((col, idx) => (
                <th key={idx} className="py-2.5 px-3 border-r border-slate-800/60 last:border-r-0 whitespace-nowrap text-indigo-300">
                  {col}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60 font-mono">
            {currentRows.length === 0 ? (
              <tr>
                <td colSpan={columns.length + 1} className="py-8 text-center text-slate-500 italic">
                  Conjunto de resultados vazio (0 linhas retornadas).
                </td>
              </tr>
            ) : (
              currentRows.map((row, rIdx) => (
                <tr key={rIdx} className="hover:bg-slate-800/40 transition-colors">
                  <td className="py-2 px-3 text-center text-slate-600 bg-slate-950/40 border-r border-slate-800/60 select-none">
                    {startIdx + rIdx + 1}
                  </td>
                  {row.map((cell, cIdx) => (
                    <td key={cIdx} className="py-2 px-3 border-r border-slate-800/60 last:border-r-0 whitespace-nowrap text-slate-200">
                      {cell === null || cell === undefined ? (
                        <span className="inline-block px-1.5 py-0.5 rounded text-[10px] font-sans font-semibold bg-slate-800 text-slate-400">
                          NULL
                        </span>
                      ) : typeof cell === 'number' ? (
                        <span className="text-emerald-400 font-medium">
                          {Number.isInteger(cell) ? cell : cell.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                        </span>
                      ) : (
                        <span>{String(cell)}</span>
                      )}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between px-4 py-2 bg-slate-950 border-t border-slate-800 text-xs text-slate-400">
          <span>
            Mostrando {startIdx + 1} a {Math.min(startIdx + pageSize, values.length)} de {values.length} linhas
          </span>
          <div className="flex items-center gap-1">
            <button
              onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
              disabled={currentPage === 1}
              className="p-1 rounded hover:bg-slate-800 text-slate-300 disabled:opacity-40 disabled:hover:bg-transparent"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-2 font-medium text-slate-200">
              {currentPage} / {totalPages}
            </span>
            <button
              onClick={() => setCurrentPage((p) => Math.min(p + 1, totalPages))}
              disabled={currentPage === totalPages}
              className="p-1 rounded hover:bg-slate-800 text-slate-300 disabled:opacity-40 disabled:hover:bg-transparent"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
