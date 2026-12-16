import React, { useRef, useState } from 'react';
import { Play, Send, Copy, Check, RotateCcw, Sparkles } from 'lucide-react';

interface SqlEditorProps {
  value: string;
  onChange: (value: string) => void;
  onExecute: () => void;
  onSubmitEvaluation: () => void;
  isExecuting?: boolean;
  isEvaluating?: boolean;
}

export const SqlEditor: React.FC<SqlEditorProps> = ({
  value,
  onChange,
  onExecute,
  onSubmitEvaluation,
  isExecuting = false,
  isEvaluating = false
}) => {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [copied, setCopied] = useState(false);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    // Tab key indent
    if (e.key === 'Tab') {
      e.preventDefault();
      const start = e.currentTarget.selectionStart;
      const end = e.currentTarget.selectionEnd;
      const newValue = value.substring(0, start) + '    ' + value.substring(end);
      onChange(newValue);
      setTimeout(() => {
        if (textareaRef.current) {
          textareaRef.current.selectionStart = textareaRef.current.selectionEnd = start + 4;
        }
      }, 0);
    }

    // Ctrl+Enter or Cmd+Enter to execute test
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      onExecute();
    }
  };

  const insertSnippet = (snippet: string) => {
    if (!textareaRef.current) return;
    const start = textareaRef.current.selectionStart;
    const end = textareaRef.current.selectionEnd;
    const newValue = value.substring(0, start) + snippet + value.substring(end);
    onChange(newValue);
    setTimeout(() => {
      if (textareaRef.current) {
        textareaRef.current.focus();
        textareaRef.current.selectionStart = textareaRef.current.selectionEnd = start + snippet.length;
      }
    }, 0);
  };

  const copyToClipboard = () => {
    navigator.clipboard.writeText(value);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const formatSql = () => {
    // Simple basic beautifier: capitalize main keywords and trim lines
    const keywords = [
      'SELECT', 'FROM', 'WHERE', 'JOIN', 'LEFT JOIN', 'RIGHT JOIN', 'INNER JOIN',
      'GROUP BY', 'HAVING', 'ORDER BY', 'LIMIT', 'WITH', 'UNION', 'AND', 'OR', 'AS', 'ON', 'IN', 'EXISTS'
    ];
    let formatted = value;
    for (const kw of keywords) {
      const reg = new RegExp(`\\b${kw}\\b`, 'gi');
      formatted = formatted.replace(reg, kw);
    }
    onChange(formatted);
  };

  const lines = value.split('\n');

  return (
    <div className="flex flex-col h-full bg-slate-900 rounded-xl border border-slate-800 overflow-hidden shadow-lg">
      {/* Editor Toolbar */}
      <div className="flex flex-wrap items-center justify-between px-4 py-2.5 bg-slate-950 border-b border-slate-800 text-xs">
        <div className="flex items-center gap-2">
          <span className="font-semibold text-slate-300">Editor SQL</span>
          <span className="text-[11px] text-slate-500 hidden sm:inline">
            (Pressione <kbd className="px-1 py-0.5 bg-slate-800 rounded text-slate-400">Ctrl+Enter</kbd> para testar)
          </span>
        </div>

        {/* Quick Keywords & Helpers */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            onClick={() => insertSnippet('SELECT ')}
            className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-[11px]"
          >
            SELECT
          </button>
          <button
            onClick={() => insertSnippet('JOIN ')}
            className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-[11px]"
          >
            JOIN
          </button>
          <button
            onClick={() => insertSnippet('WHERE ')}
            className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-[11px]"
          >
            WHERE
          </button>
          <button
            onClick={() => insertSnippet('GROUP BY ')}
            className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-[11px]"
          >
            GROUP BY
          </button>
          <button
            onClick={() => insertSnippet('ORDER BY ')}
            className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-[11px]"
          >
            ORDER BY
          </button>

          <div className="h-3.5 w-px bg-slate-800 mx-1" />

          <button
            onClick={formatSql}
            title="Formatar palavras-chave"
            className="p-1 rounded text-slate-400 hover:text-slate-200 hover:bg-slate-800"
          >
            <Sparkles className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={copyToClipboard}
            title="Copiar código SQL"
            className="p-1 rounded text-slate-400 hover:text-slate-200 hover:bg-slate-800"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
          </button>
          <button
            onClick={() => onChange('')}
            title="Limpar editor"
            className="p-1 rounded text-slate-400 hover:text-slate-200 hover:bg-slate-800"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Editor Body with Line Numbers */}
      <div className="relative flex-1 flex min-h-[220px] bg-slate-950 font-mono text-sm leading-relaxed overflow-hidden">
        {/* Line Numbers column */}
        <div className="w-10 select-none py-3 text-right pr-3 text-slate-600 bg-slate-950 border-r border-slate-800/80 font-mono text-xs">
          {lines.map((_, i) => (
            <div key={i} className="leading-6">
              {i + 1}
            </div>
          ))}
        </div>

        {/* Textarea */}
        <textarea
          ref={textareaRef}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="-- Escreva sua consulta SQL aqui...&#10;SELECT * FROM CUSTOMER LIMIT 10;"
          spellCheck={false}
          className="flex-1 w-full h-full p-3 bg-transparent text-slate-100 resize-none focus:outline-none font-mono text-xs sm:text-sm leading-6 placeholder:text-slate-700 selection:bg-indigo-600 selection:text-white"
        />
      </div>

      {/* Action Footer: Clear Separation Between Testing & Evaluation (Section 22) */}
      <div className="p-3 bg-slate-900 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="text-[11px] text-slate-400 flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
          <span>Ambiente TPC-H seguro (somente leitura ativa: SELECT / WITH).</span>
        </div>

        <div className="flex items-center gap-2.5 w-full sm:w-auto">
          {/* Button 1: Test run */}
          <button
            onClick={onExecute}
            disabled={isExecuting || !value.trim()}
            className="flex-1 sm:flex-initial flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700 transition disabled:opacity-50 disabled:cursor-not-allowed shadow-sm"
          >
            <Play className={`w-3.5 h-3.5 text-blue-400 ${isExecuting ? 'animate-spin' : ''}`} />
            <span>{isExecuting ? 'Executando...' : 'Executar (Teste)'}</span>
          </button>

          {/* Button 2: Formal submission */}
          <button
            onClick={onSubmitEvaluation}
            disabled={isEvaluating || !value.trim()}
            className="flex-1 sm:flex-initial flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-gradient-to-r from-indigo-600 to-indigo-500 hover:from-indigo-500 hover:to-indigo-400 text-white text-xs font-semibold shadow-md shadow-indigo-600/20 transition disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Send className={`w-3.5 h-3.5 ${isEvaluating ? 'animate-pulse' : ''}`} />
            <span>{isEvaluating ? 'Avaliando Gabarito...' : 'Submeter Resposta'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
