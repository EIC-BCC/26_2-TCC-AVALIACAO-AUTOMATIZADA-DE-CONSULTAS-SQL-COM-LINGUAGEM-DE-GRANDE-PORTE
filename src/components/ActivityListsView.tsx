import React, { useState, useEffect } from 'react';
import { ActivityList, ExerciseItem } from '../types';
import { ListOrdered, CheckCircle2, ArrowRight, Award, Compass, Layers, BookOpen } from 'lucide-react';

interface ActivityListsViewProps {
  onSelectExerciseToSolve: (exerciseId: string) => void;
}

export const ActivityListsView: React.FC<ActivityListsViewProps> = ({ onSelectExerciseToSolve }) => {
  const [lists, setLists] = useState<ActivityList[]>([]);
  const [exercises, setExercises] = useState<Record<string, ExerciseItem>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      fetch('/api/activity-lists').then(r => r.json()),
      fetch('/api/exercises?isPublished=true').then(r => r.json())
    ])
      .then(([dataL, dataE]) => {
        setLists(dataL.activityLists || []);
        const map: Record<string, ExerciseItem> = {};
        for (const ex of dataE.exercises || []) {
          map[ex.id] = ex;
        }
        setExercises(map);
      })
      .catch(err => console.error('Erro ao carregar listas de atividades:', err))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <div className="p-12 text-center text-slate-500">Carregando listas de atividades pedagógicas...</div>;
  }

  return (
    <div className="space-y-6">
      {/* Banner */}
      <div className="p-6 rounded-2xl bg-gradient-to-r from-indigo-950/40 via-slate-900 to-purple-950/40 border border-indigo-800/40 shadow-xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-indigo-400 font-semibold text-xs tracking-wider uppercase mb-1">
              <Compass className="w-4 h-4" />
              <span>Trilhas Pedagógicas & Progressão de Dificuldade</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
              Listas de Atividades Estruturadas
            </h2>
            <p className="text-sm text-slate-400 max-w-3xl mt-1">
              Avance sistematicamente pelos conceitos fundamentais de banco de dados, partindo de filtros simples até relatórios analíticos de alta complexidade no TPC-H.
            </p>
          </div>
        </div>
      </div>

      {/* Lists Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {lists.map((list) => (
          <div
            key={list.id}
            className="bg-slate-900 rounded-2xl border border-slate-800 p-5 sm:p-6 shadow-xl flex flex-col justify-between space-y-4 hover:border-slate-700 transition"
          >
            <div>
              <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-3 mb-3">
                <span className="font-mono text-xs font-bold px-2.5 py-0.5 rounded-lg bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                  Trilha #{list.order}
                </span>
                <span className="text-xs font-semibold px-2 py-0.5 rounded bg-purple-500/20 text-purple-300">
                  {list.difficultyTarget}
                </span>
              </div>

              <h3 className="font-bold text-base text-white">{list.title}</h3>
              <p className="text-xs text-slate-400 mt-2 leading-relaxed">{list.description}</p>

              {/* Items in list */}
              <div className="mt-4 space-y-2">
                <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">
                  Exercícios da Lista ({list.exerciseIds.length}):
                </span>
                <div className="space-y-1.5">
                  {list.exerciseIds.map((exId, idx) => {
                    const ex = exercises[exId];
                    if (!ex) return null;
                    return (
                      <div
                        key={exId}
                        className="p-2.5 rounded-xl bg-slate-950/60 border border-slate-800/80 flex items-center justify-between gap-2 hover:border-indigo-500/50 transition cursor-pointer"
                        onClick={() => onSelectExerciseToSolve(ex.id)}
                      >
                        <div className="flex items-center gap-2 overflow-hidden">
                          <span className="text-xs font-mono text-slate-500">#{idx + 1}</span>
                          <span className="text-xs font-medium text-slate-200 truncate">{ex.title}</span>
                        </div>
                        <button className="flex items-center gap-1 text-[11px] font-semibold text-indigo-400 hover:text-indigo-300 shrink-0">
                          <span>Resolver</span>
                          <ArrowRight className="w-3 h-3" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
