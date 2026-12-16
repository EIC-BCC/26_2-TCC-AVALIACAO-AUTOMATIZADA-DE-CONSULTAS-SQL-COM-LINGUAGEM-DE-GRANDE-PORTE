import React from 'react';
import { BookOpen, Database, BarChart3, ShieldCheck, CheckCircle2, Layers, Cpu, Compass } from 'lucide-react';

export const BenchmarkDocView: React.FC = () => {
  return (
    <div className="max-w-4xl mx-auto space-y-8">
      {/* Hero Header */}
      <div className="p-8 rounded-2xl bg-gradient-to-r from-slate-900 via-indigo-950/40 to-slate-900 border border-slate-800 shadow-xl">
        <div className="flex items-center gap-2 text-indigo-400 font-semibold text-xs tracking-wider uppercase mb-2">
          <BookOpen className="w-4 h-4" />
          <span>Módulo Pedagógico Integrado</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
          O que é um Benchmark de Banco de Dados e o TPC-H?
        </h1>
        <p className="text-slate-300 mt-2 text-sm sm:text-base leading-relaxed">
          Compreenda os fundamentos de avaliação de desempenho, a arquitetura do TPC-H e por que a avaliação determinística baseada em execução é o padrão ouro na educação em bancos de dados.
        </p>
      </div>

      {/* Core Principle Callout */}
      <div className="p-5 rounded-2xl bg-purple-950/30 border border-purple-800/40 text-purple-200">
        <div className="flex items-center gap-2 font-bold text-base text-purple-300 mb-1">
          <Compass className="w-5 h-5 text-purple-400" />
          <span>Princípio Fundamental do TPC-H SQL EduLab</span>
        </div>
        <p className="text-sm leading-relaxed text-purple-100">
          <strong>&ldquo;O LLM gera; o banco valida; o professor supervisiona; o mecanismo determinístico corrige.&rdquo;</strong>
          <br />
          Modelos de Linguagem são excelentes para síntese criativa de enunciados contextualizados, mas não devem ser a autoridade final para determinar a correção lógica de uma resposta SQL. A única prova de que uma consulta resolve o problema é a sua execução reprodutível sobre o banco de dados e a comparação estruturada dos resultados.
        </p>
      </div>

      {/* Section 1: O que é um Benchmark? */}
      <section className="bg-slate-900 rounded-2xl border border-slate-800 p-6 space-y-3">
        <h2 className="text-lg font-bold text-white flex items-center gap-2">
          <BarChart3 className="w-5 h-5 text-indigo-400" />
          <span>1. O que é um Benchmark de Banco de Dados?</span>
        </h2>
        <p className="text-sm text-slate-300 leading-relaxed">
          Um <strong>benchmark</strong> é um conjunto padronizado de programas, esquemas e dados projetado para avaliar e comparar de forma justa o desempenho de diferentes sistemas gerenciadores de banco de dados (SGBDs) ou diferentes configurações de hardware.
        </p>
        <p className="text-sm text-slate-300 leading-relaxed">
          Em vez de testes arbitrários, um benchmark estabelece:
        </p>
        <ul className="list-disc list-inside text-sm text-slate-300 space-y-1 pl-2">
          <li><strong>Esquema relacional rigoroso:</strong> tabelas, tipos de dados, restrições de integridade e chaves primárias/estrangeiras bem definidas.</li>
          <li><strong>Gerador sintético de dados (dbgen):</strong> produz volumes gigantescos de dados com distribuições realistas (Zipfian, gaussianas e uniformes).</li>
          <li><strong>Carga de trabalho (workload):</strong> conjunto específico de consultas e transações representativas de aplicações do mundo real.</li>
        </ul>
      </section>

      {/* Section 2: O que é o TPC-H? */}
      <section className="bg-slate-900 rounded-2xl border border-slate-800 p-6 space-y-3">
        <h2 className="text-lg font-bold text-white flex items-center gap-2">
          <Database className="w-5 h-5 text-indigo-400" />
          <span>2. O Benchmark TPC-H (Apoio à Decisão / OLAP)</span>
        </h2>
        <p className="text-sm text-slate-300 leading-relaxed">
          O <strong>TPC-H</strong> foi criado pelo <em>Transaction Processing Performance Council</em> (TPC) para simular sistemas de suporte à decisão corporativa (Decision Support Systems — DSS) e Data Warehouses.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
          <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
            <span className="font-bold text-xs uppercase tracking-wider text-indigo-400">OLTP (Transacional)</span>
            <p className="text-xs text-slate-400 leading-relaxed">
              Foco em milhares de transações pequenas por segundo, inserções e atualizações rápidas (ex: TPC-C).
            </p>
          </div>
          <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
            <span className="font-bold text-xs uppercase tracking-wider text-purple-400">OLAP (Analítico — TPC-H)</span>
            <p className="text-xs text-slate-400 leading-relaxed">
              Foco em consultas complexas de leitura, envolvendo escaneamento de milhões de linhas, agregações pesadas e múltiplos JOINs.
            </p>
          </div>
        </div>
      </section>

      {/* Section 3: As 22 Consultas Oficiais vs Exercícios Gerados */}
      <section className="bg-slate-900 rounded-2xl border border-slate-800 p-6 space-y-3">
        <h2 className="text-lg font-bold text-white flex items-center gap-2">
          <Layers className="w-5 h-5 text-indigo-400" />
          <span>3. Consultas Oficiais TPC-H versus Exercícios Gerados</span>
        </h2>
        <p className="text-sm text-slate-300 leading-relaxed">
          É fundamental que estudantes e professores diferenciem com clareza:
        </p>
        <div className="space-y-3 text-xs sm:text-sm">
          <div className="p-3.5 rounded-xl bg-slate-950 border border-blue-900/50">
            <span className="font-bold text-blue-300 block mb-1">Consultas Oficiais TPC-H (Q1 até Q22):</span>
            <span className="text-slate-300">
              Pertencem estritamente à especificação TPC. Foram desenvolvidas para estressar partes específicas do otimizador de consultas (como semi-joins correlacionados, ordenação massiva e junções em estrela).
            </span>
          </div>
          <div className="p-3.5 rounded-xl bg-slate-950 border border-purple-900/50">
            <span className="font-bold text-purple-300 block mb-1">Exercícios Gerados pelo LLM:</span>
            <span className="text-slate-300">
              Novas questões pedagógicas concebidas para o aprendizado gradual de SQL. Utilizam as tabelas e dados do TPC-H como ambiente prático, mas com enunciados progressivos (do nível básico ao avançado).
            </span>
          </div>
        </div>
      </section>

      {/* Section 4: Como Funciona a Avaliação Determinística */}
      <section className="bg-slate-900 rounded-2xl border border-slate-800 p-6 space-y-3">
        <h2 className="text-lg font-bold text-white flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-emerald-400" />
          <span>4. Mecanismo Determinístico de Avaliação e Prevenção de Falsos Positivos</span>
        </h2>
        <p className="text-sm text-slate-300 leading-relaxed">
          Quando um estudante submete uma consulta, ela é executada no banco TPC-H e comparada com o gabarito através de critérios estruturados:
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-1">
          <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
            <span className="font-bold text-slate-200">1. Número e Nomes de Colunas</span>
            <p className="text-slate-400 mt-1">Verifica se a projeção (SELECT) produziu o esquema esperado.</p>
          </div>
          <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
            <span className="font-bold text-slate-200">2. Contagem e Conjunto de Linhas</span>
            <p className="text-slate-400 mt-1">Compara cardinalidade e conteúdo usando casamento de multiconjunto.</p>
          </div>
          <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
            <span className="font-bold text-slate-200">3. Ordenação Condicional</span>
            <p className="text-slate-400 mt-1">Exige ordem estrita apenas quando o gabarito possui ORDER BY.</p>
          </div>
          <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
            <span className="font-bold text-slate-200">4. Múltiplas Instâncias de Teste</span>
            <p className="text-slate-400 mt-1">Executa em bases com diferentes sementes para evitar que consultas erradas passem por acaso.</p>
          </div>
        </div>
      </section>
    </div>
  );
};
