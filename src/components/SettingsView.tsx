import React, { useState } from 'react';
import { Wrench, Cpu, Database, ShieldCheck, CheckCircle2, RefreshCw } from 'lucide-react';

interface SettingsViewProps {
  selectedInstance: string;
  setSelectedInstance: (inst: string) => void;
  instances: { id: string; name: string; description: string }[];
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  selectedInstance,
  setSelectedInstance,
  instances
}) => {
  const [modelName] = useState('gemini-4-hydrogen');
  const [promptVersion] = useState('v2.4-tpch-batch');
  const [savedMsg, setSavedMsg] = useState(false);

  const handleSave = () => {
    setSavedMsg(true);
    setTimeout(() => setSavedMsg(false), 2500);
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="p-6 rounded-2xl bg-gradient-to-r from-purple-950/40 via-slate-900 to-indigo-950/40 border border-purple-800/40 shadow-xl">
        <div className="flex items-center gap-2 text-purple-400 font-semibold text-xs tracking-wider uppercase mb-1">
          <Wrench className="w-4 h-4" />
          <span>Configuração do Sistema & Ambientes de Execução</span>
        </div>
        <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
          Configurações do LLM e Instâncias TPC-H
        </h2>
        <p className="text-sm text-slate-400 mt-1">
          Gerencie o modelo gerador, versão do prompt e selecione a instância padrão do benchmark para testes educacionais.
        </p>
      </div>

      {/* Multi-Instance Settings */}
      <div className="bg-slate-900 rounded-2xl border border-slate-800 p-6 shadow-xl space-y-4">
        <h3 className="font-bold text-base text-white flex items-center gap-2">
          <Database className="w-5 h-5 text-indigo-400" />
          <span>Instâncias do Benchmark TPC-H Disponíveis</span>
        </h3>
        <p className="text-xs text-slate-400 leading-relaxed">
          O TPC-H EduLab utiliza testes em múltiplas instâncias para detectar consultas incorretas que casualmente produzem o mesmo resultado em uma única base (detecção de falsos positivos).
        </p>

        <div className="space-y-3 pt-2">
          {instances.map((inst) => (
            <label
              key={inst.id}
              className={`p-4 rounded-xl border flex items-start justify-between gap-3 cursor-pointer transition ${
                selectedInstance === inst.id
                  ? 'bg-indigo-600/10 border-indigo-500 text-white shadow-md'
                  : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
              }`}
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="instance"
                    checked={selectedInstance === inst.id}
                    onChange={() => setSelectedInstance(inst.id)}
                    className="accent-indigo-500"
                  />
                  <span className="font-bold text-sm text-slate-100">{inst.name}</span>
                </div>
                <p className="text-xs text-slate-400 pl-5">{inst.description}</p>
              </div>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-800 text-slate-400 shrink-0">
                {inst.id}
              </span>
            </label>
          ))}
        </div>
      </div>

      {/* LLM Model Info */}
      <div className="bg-slate-900 rounded-2xl border border-slate-800 p-6 shadow-xl space-y-4">
        <h3 className="font-bold text-base text-white flex items-center gap-2">
          <Cpu className="w-5 h-5 text-purple-400" />
          <span>Motor de Inteligência Artificial (@google/genai)</span>
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
            <span className="font-semibold text-slate-400 block">Modelo Ativo:</span>
            <span className="font-mono text-sm font-bold text-purple-300">{modelName}</span>
            <p className="text-[11px] text-slate-500 mt-1">Conforme especificado nas diretrizes do sistema.</p>
          </div>

          <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
            <span className="font-semibold text-slate-400 block">Versão do Prompt de Geração:</span>
            <span className="font-mono text-sm font-bold text-indigo-300">{promptVersion}</span>
            <p className="text-[11px] text-slate-500 mt-1">Garante reprodutibilidade científica nos logs experimentais.</p>
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-purple-950/20 border border-purple-800/40 text-xs text-purple-200">
          <span className="font-semibold text-purple-300">Separação de Papéis: </span>
          O LLM é acionado exclusivamente na etapa de geração offline de exercícios. A avaliação e correção de submissões é 100% determinística via motor SQL, sem dependência do LLM em tempo de execução.
        </div>

        <div className="flex justify-end pt-2">
          <button
            onClick={handleSave}
            className="flex items-center gap-2 px-5 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-xs font-bold text-white shadow-md transition"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Salvar Parâmetros</span>
          </button>
        </div>

        {savedMsg && (
          <div className="p-3 rounded-xl bg-emerald-950/40 border border-emerald-800 text-emerald-300 text-xs text-center font-medium">
            Configurações atualizadas com sucesso!
          </div>
        )}
      </div>
    </div>
  );
};
