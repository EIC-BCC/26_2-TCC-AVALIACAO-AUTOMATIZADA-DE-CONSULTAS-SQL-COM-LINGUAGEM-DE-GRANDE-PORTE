import React, { useState, useEffect } from 'react';
import { ExerciseItem } from '../types';
import { Database, Plus, Search, Filter, Trash2, Edit3, CheckCircle2, AlertTriangle, XCircle, RefreshCw, X } from 'lucide-react';

interface ExerciseBankViewProps {
  onSelectToCurate?: (ex: ExerciseItem) => void;
}

export const ExerciseBankView: React.FC<ExerciseBankViewProps> = () => {
  const [exercises, setExercises] = useState<ExerciseItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [difficultyFilter, setDifficultyFilter] = useState('TODOS');
  const [statusFilter, setStatusFilter] = useState('TODOS');

  // Manual modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newStatement, setNewStatement] = useState('');
  const [newSql, setNewSql] = useState('');
  const [newDiff, setNewDiff] = useState<'Básico' | 'Intermediário' | 'Avançado' | 'Especialista'>('Básico');
  const [newConcepts, setNewConcepts] = useState('SELECT, WHERE');
  const [newTables, setNewTables] = useState('CUSTOMER');

  const fetchExercises = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/exercises');
      const data = await res.json();
      setExercises(data.exercises || []);
    } catch (err) {
      console.error('Falha ao carregar catálogo:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchExercises();
  }, []);

  const handleCreateManual = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newStatement.trim() || !newSql.trim()) return;

    try {
      await fetch('/api/exercises', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: newTitle,
          statement: newStatement,
          canonicalSql: newSql,
          difficulty: newDiff,
          concepts: newConcepts.split(',').map(s => s.trim()).filter(Boolean),
          tables: newTables.split(',').map(s => s.trim().toUpperCase()).filter(Boolean)
        })
      });
      setShowCreateModal(false);
      setNewTitle('');
      setNewStatement('');
      setNewSql('');
      fetchExercises();
    } catch (err) {
      console.error('Erro ao cadastrar exercício:', err);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Deseja excluir este exercício?')) return;
    try {
      await fetch(`/api/exercises/${id}`, { method: 'DELETE' });
      fetchExercises();
    } catch (err) {
      console.error('Erro ao excluir:', err);
    }
  };

  const filtered = exercises.filter(e => {
    if (difficultyFilter !== 'TODOS' && e.difficulty !== difficultyFilter) return false;
    if (statusFilter !== 'TODOS' && e.validationStatus !== statusFilter) return false;
    if (searchTerm.trim()) {
      const term = searchTerm.toLowerCase();
      const match = e.title.toLowerCase().includes(term) ||
        e.statement.toLowerCase().includes(term) ||
        e.concepts.some(c => c.toLowerCase().includes(term)) ||
        e.tables.some(t => t.toLowerCase().includes(term));
      if (!match) return false;
    }
    return true;
  });

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="p-6 rounded-2xl bg-gradient-to-r from-purple-950/40 via-slate-900 to-indigo-950/40 border border-purple-800/40 shadow-xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-purple-400 font-semibold text-xs tracking-wider uppercase mb-1">
              <Database className="w-4 h-4" />
              <span>Repositório Institucional de Questões SQL</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
              Catálogo e Banco de Exercícios TPC-H
            </h2>
            <p className="text-sm text-slate-400 max-w-3xl mt-1">
              Consulte, gerencie e cadastre exercícios para a plataforma. Todos os itens contam com consulta-gabarito testada.
            </p>
          </div>

          <button
            onClick={() => setShowCreateModal(true)}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold shadow-md shadow-purple-600/20 transition self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" />
            <span>Cadastrar Manualmente</span>
          </button>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="relative flex-1 min-w-[240px]">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
          <input
            type="text"
            placeholder="Pesquisar por título, enunciado, conceitos..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-purple-500"
          />
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5">
            <span className="text-slate-400">Dificuldade:</span>
            <select
              value={difficultyFilter}
              onChange={(e) => setDifficultyFilter(e.target.value)}
              className="bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1 text-slate-200 focus:outline-none"
            >
              <option value="TODOS">Todas</option>
              <option value="Básico">Básico</option>
              <option value="Intermediário">Intermediário</option>
              <option value="Avançado">Avançado</option>
              <option value="Especialista">Especialista</option>
            </select>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-slate-400">Status:</span>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1 text-slate-200 focus:outline-none"
            >
              <option value="TODOS">Todos</option>
              <option value="APROVADO">Aprovados</option>
              <option value="NECESSITA_REVISAO">Necessitam Revisão</option>
              <option value="INVALIDO">Inválidos</option>
              <option value="REJEITADO">Rejeitados</option>
            </select>
          </div>
        </div>
      </div>

      {/* Grid of Exercises */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {loading ? (
          <div className="col-span-2 p-12 text-center text-slate-500">Carregando catálogo...</div>
        ) : filtered.length === 0 ? (
          <div className="col-span-2 p-12 text-center text-slate-500 bg-slate-900 rounded-2xl border border-slate-800">
            Nenhum exercício encontrado.
          </div>
        ) : (
          filtered.map((ex) => (
            <div
              key={ex.id}
              className="bg-slate-900 rounded-2xl border border-slate-800 p-5 shadow-lg flex flex-col justify-between space-y-3 hover:border-slate-700 transition"
            >
              <div>
                <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-2 mb-2">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded bg-purple-500/20 text-purple-300">
                      {ex.difficulty}
                    </span>
                    <span className="text-[10px] text-slate-500 font-mono">
                      {ex.source === 'LLM_BATCH' ? 'LLM' : 'Manual'}
                    </span>
                  </div>

                  <div>
                    {ex.validationStatus === 'APROVADO' && (
                      <span className="text-[10px] font-bold text-emerald-400 flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" /> APROVADO
                      </span>
                    )}
                    {ex.validationStatus === 'NECESSITA_REVISAO' && (
                      <span className="text-[10px] font-bold text-amber-400 flex items-center gap-1">
                        <AlertTriangle className="w-3 h-3" /> REVISÃO
                      </span>
                    )}
                    {ex.validationStatus === 'INVALIDO' && (
                      <span className="text-[10px] font-bold text-rose-400 flex items-center gap-1">
                        <XCircle className="w-3 h-3" /> INVÁLIDO
                      </span>
                    )}
                  </div>
                </div>

                <h3 className="font-bold text-sm text-slate-100">{ex.title}</h3>
                <p className="text-xs text-slate-400 mt-1 line-clamp-2">{ex.statement}</p>

                <div className="mt-3 p-2 bg-slate-950 rounded-lg border border-slate-800/80 font-mono text-[11px] text-slate-300 line-clamp-2">
                  {ex.canonicalSql}
                </div>
              </div>

              <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between text-xs text-slate-400">
                <span className="truncate max-w-[200px]">
                  Tabelas: {ex.tables.join(', ')}
                </span>
                <button
                  onClick={() => handleDelete(ex.id)}
                  className="p-1 rounded text-slate-500 hover:text-rose-400 transition"
                  title="Excluir exercício"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Manual Exercise Creation Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-2xl w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="font-bold text-base text-white">Cadastrar Exercício Manualmente</h3>
              <button
                onClick={() => setShowCreateModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateManual} className="space-y-4 text-xs">
              <div>
                <label className="font-semibold text-slate-300 block mb-1">Título:</label>
                <input
                  type="text"
                  required
                  placeholder="Ex: Fornecedores com Maior Volume de Peças"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-200 focus:outline-none focus:border-purple-500"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-300 block mb-1">Enunciado da Questão:</label>
                <textarea
                  required
                  rows={3}
                  placeholder="Descreva o problema e as colunas esperadas..."
                  value={newStatement}
                  onChange={(e) => setNewStatement(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-slate-200 focus:outline-none focus:border-purple-500"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-300 block mb-1">Consulta-Gabarito SQL:</label>
                <textarea
                  required
                  rows={4}
                  placeholder="SELECT ... FROM ... WHERE ...;"
                  value={newSql}
                  onChange={(e) => setNewSql(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 font-mono text-slate-200 focus:outline-none focus:border-purple-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="font-semibold text-slate-300 block mb-1">Dificuldade:</label>
                  <select
                    value={newDiff}
                    onChange={(e) => setNewDiff(e.target.value as any)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-200 focus:outline-none"
                  >
                    <option value="Básico">Básico</option>
                    <option value="Intermediário">Intermediário</option>
                    <option value="Avançado">Avançado</option>
                    <option value="Especialista">Especialista</option>
                  </select>
                </div>

                <div>
                  <label className="font-semibold text-slate-300 block mb-1">Conceitos (separados por vírgula):</label>
                  <input
                    type="text"
                    value={newConcepts}
                    onChange={(e) => setNewConcepts(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-200 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="font-semibold text-slate-300 block mb-1">Tabelas (separadas por vírgula):</label>
                  <input
                    type="text"
                    value={newTables}
                    onChange={(e) => setNewTables(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-200 focus:outline-none"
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
                  Salvar Exercício
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
