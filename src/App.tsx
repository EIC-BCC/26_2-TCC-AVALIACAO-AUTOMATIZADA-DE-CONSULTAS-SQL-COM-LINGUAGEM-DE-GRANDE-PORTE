import React, { useState, useEffect } from 'react';
import { UserRole, TableMeta } from './types';
import { Header } from './components/Header';
import { StudentWorkspace } from './components/StudentWorkspace';
import { ActivityListsView } from './components/ActivityListsView';
import { TpchSchemaViewer } from './components/TpchSchemaViewer';
import { OfficialQueriesViewer } from './components/OfficialQueriesViewer';
import { StudentProgressView } from './components/StudentProgressView';
import { BenchmarkDocView } from './components/BenchmarkDocView';
import { BatchGeneratorModal } from './components/BatchGeneratorModal';
import { CuratorReview } from './components/CuratorReview';
import { ExerciseBankView } from './components/ExerciseBankView';
import { ResearchMetricsView } from './components/ResearchMetricsView';
import { ComparativeExperimentView } from './components/ComparativeExperimentView';
import { SettingsView } from './components/SettingsView';

export default function App() {
  const [userRole, setUserRole] = useState<UserRole>('STUDENT');
  const [activeTab, setActiveTab] = useState<string>('WORKSPACE');

  // Instances & Schema
  const [instances, setInstances] = useState<{ id: string; name: string; description: string }[]>([
    { id: 'inst-1', name: 'TPC-H Instância 1 (Padrão)', description: 'Base principal de teste' }
  ]);
  const [selectedInstance, setSelectedInstance] = useState<string>('inst-1');
  const [schema, setSchema] = useState<TableMeta[]>([]);
  const [activeExerciseToSolve, setActiveExerciseToSolve] = useState<string | undefined>(undefined);

  // Load instances & schema
  useEffect(() => {
    fetch('/api/tpch/instances')
      .then(res => res.json())
      .then(data => {
        if (data.instances?.length) {
          setInstances(data.instances);
        }
      })
      .catch(err => console.error('Erro ao carregar instâncias:', err));

    fetch('/api/tpch/schema')
      .then(res => res.json())
      .then(data => {
        if (data.schema?.length) {
          setSchema(data.schema);
        }
      })
      .catch(err => console.error('Erro ao carregar esquema:', err));
  }, []);

  const handleSelectExerciseToSolve = (exerciseId: string) => {
    setActiveExerciseToSolve(exerciseId);
    setActiveTab('WORKSPACE');
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans selection:bg-indigo-500 selection:text-white">
      {/* Platform Header */}
      <Header
        userRole={userRole}
        setUserRole={(role) => {
          setUserRole(role);
          if (role === 'STUDENT' && activeTab === 'BATCH_GEN') {
            setActiveTab('WORKSPACE');
          } else if (role === 'PROFESSOR' && activeTab === 'WORKSPACE') {
            setActiveTab('BATCH_GEN');
          }
        }}
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        selectedInstance={selectedInstance}
        setSelectedInstance={setSelectedInstance}
        instances={instances}
      />

      {/* Main Content View */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {/* Student Views */}
        {userRole === 'STUDENT' && (
          <>
            {activeTab === 'WORKSPACE' && (
              <StudentWorkspace
                schema={schema}
                selectedInstance={selectedInstance}
                initialExerciseId={activeExerciseToSolve}
              />
            )}
            {activeTab === 'ACTIVITIES' && (
              <ActivityListsView onSelectExerciseToSolve={handleSelectExerciseToSolve} />
            )}
            {activeTab === 'SCHEMA' && (
              <TpchSchemaViewer schema={schema} selectedInstance={selectedInstance} />
            )}
            {activeTab === 'OFFICIAL_QUERIES' && (
              <OfficialQueriesViewer selectedInstance={selectedInstance} />
            )}
            {activeTab === 'STUDENT_PROGRESS' && (
              <StudentProgressView />
            )}
            {activeTab === 'BENCHMARK_DOC' && (
              <BenchmarkDocView />
            )}
          </>
        )}

        {/* Professor Views */}
        {userRole === 'PROFESSOR' && (
          <>
            {activeTab === 'BATCH_GEN' && (
              <BatchGeneratorModal
                onBatchComplete={() => {
                  // Optional auto switch or notification
                }}
              />
            )}
            {activeTab === 'CURATION' && (
              <CuratorReview
                selectedInstance={selectedInstance}
                onRefresh={() => {}}
              />
            )}
            {activeTab === 'BANK' && (
              <ExerciseBankView />
            )}
            {activeTab === 'EXPERIMENT_COMPARE' && (
              <ComparativeExperimentView />
            )}
            {activeTab === 'RESEARCH_METRICS' && (
              <ResearchMetricsView />
            )}
            {activeTab === 'SCHEMA' && (
              <TpchSchemaViewer schema={schema} selectedInstance={selectedInstance} />
            )}
            {activeTab === 'SETTINGS' && (
              <SettingsView
                selectedInstance={selectedInstance}
                setSelectedInstance={setSelectedInstance}
                instances={instances}
              />
            )}
          </>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-900 bg-slate-950 py-4 text-xs text-slate-500 text-center">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-2">
          <div>
            TPC-H SQL EduLab — Plataforma Educacional de Bancos de Dados & Benchmark TPC-H
          </div>
          <div className="flex items-center gap-3 text-slate-400">
            <span>LLM: Geração Offline</span>
            <span>•</span>
            <span className="text-emerald-400">Motor: Correção Determinística</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
