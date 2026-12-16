import React from 'react';
import { UserRole } from '../types';
import { Database, GraduationCap, ShieldCheck, Terminal, BookOpen, Layers, BarChart3, Wrench, Sparkles, CheckSquare, ListOrdered, FlaskConical } from 'lucide-react';

interface HeaderProps {
  userRole: UserRole;
  setUserRole: (role: UserRole) => void;
  activeTab: string;
  setActiveTab: (tab: string) => void;
  selectedInstance: string;
  setSelectedInstance: (inst: string) => void;
  instances: { id: string; name: string }[];
}

export const Header: React.FC<HeaderProps> = ({
  userRole,
  setUserRole,
  activeTab,
  setActiveTab,
  selectedInstance,
  setSelectedInstance,
  instances
}) => {
  return (
    <header className="border-b border-slate-800 bg-slate-900/90 backdrop-blur sticky top-0 z-50">
      {/* Top Banner with App Brand & Role Switcher */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo & Platform Title */}
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white shadow-md shadow-indigo-500/20">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-lg text-white tracking-tight">TPC-H SQL EduLab</span>
                <span className="text-[10px] uppercase font-semibold px-2 py-0.5 rounded bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                  Acadêmico
                </span>
              </div>
              <p className="text-xs text-slate-400 hidden sm:block">
                Geração em Lote via LLM & Avaliação Determinística de Consultas
              </p>
            </div>
          </div>

          {/* Right Header Controls: Instance Selector & Profile Switcher */}
          <div className="flex items-center gap-3">
            {/* Instance Indicator */}
            <div className="hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-800/80 border border-slate-700/80 text-xs">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
              <span className="text-slate-400">Banco:</span>
              <select
                value={selectedInstance}
                onChange={(e) => setSelectedInstance(e.target.value)}
                className="bg-transparent text-slate-200 font-medium focus:outline-none cursor-pointer"
              >
                {instances.map((inst) => (
                  <option key={inst.id} value={inst.id} className="bg-slate-900 text-slate-200">
                    {inst.name.replace('TPC-H ', '')}
                  </option>
                ))}
              </select>
            </div>

            {/* Profile Switcher */}
            <div className="flex items-center bg-slate-950 p-1 rounded-lg border border-slate-800">
              <button
                onClick={() => {
                  setUserRole('STUDENT');
                  setActiveTab('WORKSPACE');
                }}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-all ${
                  userRole === 'STUDENT'
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <GraduationCap className="w-3.5 h-3.5" />
                <span>Estudante</span>
              </button>
              <button
                onClick={() => {
                  setUserRole('PROFESSOR');
                  setActiveTab('BATCH_GEN');
                }}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-all ${
                  userRole === 'PROFESSOR'
                    ? 'bg-purple-600 text-white shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Professor</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Navigation Sub-bar */}
      <div className="border-t border-slate-800/60 bg-slate-950/40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <nav className="flex space-x-1 sm:space-x-2 overflow-x-auto py-2 scrollbar-none">
            {userRole === 'STUDENT' ? (
              <>
                <button
                  onClick={() => setActiveTab('WORKSPACE')}
                  className={`flex items-center gap-2 px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap transition-colors ${
                    activeTab === 'WORKSPACE'
                      ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/30'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
                  }`}
                >
                  <Terminal className="w-3.5 h-3.5" />
                  Resolver Exercícios
                </button>
                <button
                  onClick={() => setActiveTab('ACTIVITIES')}
                  className={`flex items-center gap-2 px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap transition-colors ${
                    activeTab === 'ACTIVITIES'
                      ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/30'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
                  }`}
                >
                  <ListOrdered className="w-3.5 h-3.5" />
                  Listas de Atividades
                </button>
                <button
                  onClick={() => setActiveTab('SCHEMA')}
                  className={`flex items-center gap-2 px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap transition-colors ${
                    activeTab === 'SCHEMA'
                      ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/30'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  Esquema TPC-H Interativo
                </button>
                <button
                  onClick={() => setActiveTab('OFFICIAL_QUERIES')}
                  className={`flex items-center gap-2 px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap transition-colors ${
                    activeTab === 'OFFICIAL_QUERIES'
                      ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/30'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
                  }`}
                >
                  <Database className="w-3.5 h-3.5" />
                  Consultas Oficiais (Q1 - Q22)
                </button>
                <button
                  onClick={() => setActiveTab('STUDENT_PROGRESS')}
                  className={`flex items-center gap-2 px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap transition-colors ${
                    activeTab === 'STUDENT_PROGRESS'
                      ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/30'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
                  }`}
                >
                  <BarChart3 className="w-3.5 h-3.5" />
                  Meu Progresso
                </button>
                <button
                  onClick={() => setActiveTab('BENCHMARK_DOC')}
                  className={`flex items-center gap-2 px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap transition-colors ${
                    activeTab === 'BENCHMARK_DOC'
                      ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/30'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
                  }`}
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  Conceito de Benchmark
                </button>
              </>
            ) : (
              <>
                <button
                  onClick={() => setActiveTab('BATCH_GEN')}
                  className={`flex items-center gap-2 px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap transition-colors ${
                    activeTab === 'BATCH_GEN'
                      ? 'bg-purple-500/20 text-purple-300 border border-purple-500/30'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Geração em Lote (LLM)
                </button>
                <button
                  onClick={() => setActiveTab('CURATION')}
                  className={`flex items-center gap-2 px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap transition-colors ${
                    activeTab === 'CURATION'
                      ? 'bg-purple-500/20 text-purple-300 border border-purple-500/30'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
                  }`}
                >
                  <CheckSquare className="w-3.5 h-3.5" />
                  Revisão & Curadoria
                </button>
                <button
                  onClick={() => setActiveTab('BANK')}
                  className={`flex items-center gap-2 px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap transition-colors ${
                    activeTab === 'BANK'
                      ? 'bg-purple-500/20 text-purple-300 border border-purple-500/30'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
                  }`}
                >
                  <Database className="w-3.5 h-3.5" />
                  Banco de Exercícios
                </button>
                <button
                  onClick={() => setActiveTab('EXPERIMENT_COMPARE')}
                  className={`flex items-center gap-2 px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap transition-colors ${
                    activeTab === 'EXPERIMENT_COMPARE'
                      ? 'bg-purple-500/20 text-purple-300 border border-purple-500/30'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
                  }`}
                >
                  <FlaskConical className="w-3.5 h-3.5" />
                  Experimento: LLM vs Execução
                </button>
                <button
                  onClick={() => setActiveTab('RESEARCH_METRICS')}
                  className={`flex items-center gap-2 px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap transition-colors ${
                    activeTab === 'RESEARCH_METRICS'
                      ? 'bg-purple-500/20 text-purple-300 border border-purple-500/30'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
                  }`}
                >
                  <BarChart3 className="w-3.5 h-3.5" />
                  Métricas Experimentais & Pesquisa
                </button>
                <button
                  onClick={() => setActiveTab('SCHEMA')}
                  className={`flex items-center gap-2 px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap transition-colors ${
                    activeTab === 'SCHEMA'
                      ? 'bg-purple-500/20 text-purple-300 border border-purple-500/30'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  Esquema TPC-H
                </button>
                <button
                  onClick={() => setActiveTab('SETTINGS')}
                  className={`flex items-center gap-2 px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap transition-colors ${
                    activeTab === 'SETTINGS'
                      ? 'bg-purple-500/20 text-purple-300 border border-purple-500/30'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
                  }`}
                >
                  <Wrench className="w-3.5 h-3.5" />
                  Configuração LLM / Instâncias
                </button>
              </>
            )}
          </nav>
        </div>
      </div>
    </header>
  );
};
