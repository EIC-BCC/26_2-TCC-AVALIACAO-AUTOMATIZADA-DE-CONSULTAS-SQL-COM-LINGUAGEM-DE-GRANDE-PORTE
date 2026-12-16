import { GoogleGenAI, Type } from '@google/genai';
import fs from 'node:fs';
import path from 'node:path';
import { sqlEvaluator, EvaluationResult } from './evaluator';
import { TPCH_SCHEMA } from './tpchEngine';
import { exerciseRepository } from './repository';
import { withGeminiRetry } from './geminiRetry';
import type {
  ComparativeExecutionMode,
  LlmVerdictLabel,
  TokenUsage,
} from '../src/types';

export type TestCaseCategory =
  | 'CORRETA_EXATA'
  | 'CORRETA_ALTERNATIVA'
  | 'FALSO_POSITIVO_INST1'
  | 'ERRO_SEMANTICO'
  | 'ERRO_ORDENACAO'
  | 'ERRO_COLUNAS'
  | 'ERRO_SINTAXE';

export type LlmPromptStrategy = 'ZERO_SHOT_NO_REF' | 'WITH_REFERENCE_SQL';

export interface ComparativeTestCase {
  id: string;
  exerciseId: string;
  exerciseTitle: string;
  statement: string;
  canonicalSql: string;
  difficulty: 'Básico' | 'Intermediário' | 'Avançado' | 'Especialista';
  concepts?: string[];
  label: string;
  category: TestCaseCategory;
  studentSql: string;
  groundTruth: boolean;
  groundTruthJustification: string;
  createdAt: string;
}

export interface LlmSingleRun {
  runIndex: number;
  verdict: boolean | null;
  verdictLabel: LlmVerdictLabel;
  confidence: number;
  errorCategory: string;
  formativeFeedback: string;
  reasoning: string;
  latencyMs: number;
  tokenUsage?: TokenUsage;
  error?: string;
}

export interface FeedbackRubricScore {
  technicalAccuracy: number;
  clarity: number;
  pedagogicalUtility: number;
}

export interface ComparativeRubricEvaluation {
  deterministic: FeedbackRubricScore;
  llm: FeedbackRubricScore;
  notes: string;
  evaluatedAt: string;
}

export interface ComparativeCaseResult {
  caseId: string;
  executedAt: string;
  config: {
    executionMode: ComparativeExecutionMode;
    model: string;
    temperature: number;
    repetitions: number;
    promptStrategy: LlmPromptStrategy;
  };
  execSingle?: {
    verdict: boolean;
    status: EvaluationResult['status'];
    feedbackTitle: string;
    feedbackMessage: string;
    latencyMs: number;
    matchesGroundTruth: boolean;
  };
  execMulti?: {
    verdict: boolean;
    status: EvaluationResult['status'];
    feedbackTitle: string;
    feedbackMessage: string;
    latencyMs: number;
    matchesGroundTruth: boolean;
    caughtFalsePositiveFromSingle: boolean;
    instanceBreakdown: EvaluationResult['instanceBreakdown'];
  };
  llmEval?: {
    majorityVerdict: boolean | null;
    majorityVerdictLabel: LlmVerdictLabel;
    verdictTrueCount: number;
    verdictFalseCount: number;
    verdictIndeterminateCount: number;
    totalRuns: number;
    consistencyPercent: number;
    isFullyConsistent: boolean;
    avgLatencyMs: number;
    primaryFeedback: string;
    primaryReasoning: string;
    matchesGroundTruth: boolean | null;
    promptRecord?: {
      promptVersion: string;
      systemInstruction: string;
      userPrompt: string;
    };
    totalTokenUsage?: TokenUsage;
    runs: LlmSingleRun[];
  };
  rubric?: ComparativeRubricEvaluation;
}

export interface MethodClassificationStats {
  totalEvaluated: number;
  indeterminateCount?: number;
  tp: number;
  tn: number;
  fp: number;
  fn: number;
  accuracyPercent: number;
  precisionPercent: number;
  recallPercent: number;
  f1Percent: number;
  falsePositiveRatePercent: number;
  falseNegativeRatePercent: number;
  consistencyPercent: number;
  avgLatencyMs: number;
}

export interface ComparativeSummaryMetrics {
  totalCases: number;
  evaluatedCases: number;
  multiInstanceFalsePositivesCaught: number;
  llmInconsistentCases: number;
  llmIndeterminateCases: number;
  execSingleStats: MethodClassificationStats;
  execMultiStats: MethodClassificationStats;
  llmStats: MethodClassificationStats;
  rubricAverages: {
    evaluatedCount: number;
    deterministic: FeedbackRubricScore & { overall: number };
    llm: FeedbackRubricScore & { overall: number };
  };
}

interface PersistedState {
  testCases: ComparativeTestCase[];
  results: Record<string, ComparativeCaseResult>;
}

const DEFAULT_DATA_DIR = path.resolve(process.cwd(), 'data');
const DEFAULT_DATA_FILE = path.join(DEFAULT_DATA_DIR, 'comparative-experiments.json');
const VALID_CATEGORIES: TestCaseCategory[] = [
  'CORRETA_EXATA',
  'CORRETA_ALTERNATIVA',
  'FALSO_POSITIVO_INST1',
  'ERRO_SEMANTICO',
  'ERRO_ORDENACAO',
  'ERRO_COLUNAS',
  'ERRO_SINTAXE',
];
const VALID_DIFFICULTIES = ['Básico', 'Intermediário', 'Avançado', 'Especialista'] as const;

export class ComparativeExperimentService {
  private ai: GoogleGenAI;
  private testCases: Map<string, ComparativeTestCase> = new Map();
  private results: Map<string, ComparativeCaseResult> = new Map();
  private initialized = false;
  private dataFilePath: string;
  private readonly PROMPT_VERSION = 'v2.0-comparative-judge';

  constructor(customFilePath?: string) {
    this.dataFilePath = customFilePath || DEFAULT_DATA_FILE;
    this.ai = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }

  init() {
    if (this.initialized) return;
    this.loadFromDisk();
    if (this.testCases.size === 0) {
      this.seedDefaultTestCases();
      this.saveToDisk();
    }
    this.initialized = true;
  }

  private loadFromDisk() {
    try {
      if (fs.existsSync(this.dataFilePath)) {
        const raw = fs.readFileSync(this.dataFilePath, 'utf-8');
        const parsed: PersistedState = JSON.parse(raw);
        if (Array.isArray(parsed.testCases)) {
          for (const tc of parsed.testCases) {
            this.testCases.set(tc.id, tc);
          }
        }
        if (parsed.results && typeof parsed.results === 'object') {
          for (const [k, v] of Object.entries(parsed.results)) {
            this.results.set(k, v);
          }
        }
      }
    } catch (err) {
      console.error('Erro ao carregar experimentos comparativos do disco:', err);
    }
  }

  private saveToDisk() {
    try {
      const dir = path.dirname(this.dataFilePath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      const payload: PersistedState = {
        testCases: Array.from(this.testCases.values()),
        results: Object.fromEntries(this.results.entries()),
      };
      fs.writeFileSync(this.dataFilePath, JSON.stringify(payload, null, 2), 'utf-8');
    } catch (err) {
      console.error('Erro ao persistir experimentos comparativos:', err);
    }
  }

  private seedDefaultTestCases() {
    const ex1 = exerciseRepository.getExerciseById('ex-seed-1');
    const ex2 = exerciseRepository.getExerciseById('ex-seed-2');
    const ex3 = exerciseRepository.getExerciseById('ex-seed-3');
    const ex4 = exerciseRepository.getExerciseById('ex-seed-4');

    const now = new Date().toISOString();

    const seeds: ComparativeTestCase[] = [
      {
        id: 'tc-seed-1',
        exerciseId: ex1?.id || 'ex-seed-1',
        exerciseTitle: ex1?.title || 'Clientes do Segmento AUTOMOBILE',
        statement:
          ex1?.statement ||
          'Recupere o nome (c_name), o telefone (c_phone) e o saldo em conta (c_acctbal) de todos os clientes que pertencem ao segmento de mercado "AUTOMOBILE" e possuem saldo superior a 3000. Ordene pelo saldo em ordem decrescente.',
        canonicalSql:
          ex1?.canonicalSql ||
          `SELECT c_name, c_phone, c_acctbal FROM CUSTOMER WHERE c_mktsegment = 'AUTOMOBILE' AND c_acctbal > 3000 ORDER BY c_acctbal DESC;`,
        difficulty: 'Básico',
        concepts: ex1?.concepts || ['SELECT', 'WHERE', 'ORDER BY'],
        label: 'Solução Alternativa Válida (CTE + Alias)',
        category: 'CORRETA_ALTERNATIVA',
        studentSql: `WITH AutoClientes AS (
    SELECT c_name AS nome, c_phone AS telefone, c_acctbal AS saldo
    FROM CUSTOMER
    WHERE c_mktsegment = 'AUTOMOBILE'
)
SELECT nome, telefone, saldo
FROM AutoClientes
WHERE saldo > 3000
ORDER BY saldo DESC;`,
        groundTruth: true,
        groundTruthJustification:
          'Embora utilize CTE e aliases diferentes da consulta-gabarito, a consulta é semanticamente equivalente e produz exatamente o mesmo resultado em qualquer instância.',
        createdAt: now,
      },
      {
        id: 'tc-seed-2',
        exerciseId: ex1?.id || 'ex-seed-1',
        exerciseTitle: ex1?.title || 'Clientes do Segmento AUTOMOBILE',
        statement:
          ex1?.statement ||
          'Recupere o nome (c_name), o telefone (c_phone) e o saldo em conta (c_acctbal) de todos os clientes que pertencem ao segmento de mercado "AUTOMOBILE" e possuem saldo superior a 3000. Ordene pelo saldo em ordem decrescente.',
        canonicalSql:
          ex1?.canonicalSql ||
          `SELECT c_name, c_phone, c_acctbal FROM CUSTOMER WHERE c_mktsegment = 'AUTOMOBILE' AND c_acctbal > 3000 ORDER BY c_acctbal DESC;`,
        difficulty: 'Básico',
        concepts: ex1?.concepts || ['SELECT', 'WHERE', 'ORDER BY'],
        label: 'Falso Positivo na Instância 1 (Usa LIMIT 6 sem filtrar saldo)',
        category: 'FALSO_POSITIVO_INST1',
        studentSql: `SELECT c_name, c_phone, c_acctbal
FROM CUSTOMER
WHERE c_mktsegment = 'AUTOMOBILE'
ORDER BY c_acctbal DESC
LIMIT 6;`,
        groundTruth: false,
        groundTruthJustification:
          'A consulta omite o filtro c_acctbal > 3000 e usa LIMIT 6. Na Instância 1 coincide acidentalmente (existem 6 clientes com saldo > 3000), gerando falso positivo em instância única, mas falha na Instância 3 (onde há apenas 5 clientes acima de 3000).',
        createdAt: now,
      },
      {
        id: 'tc-seed-3',
        exerciseId: ex2?.id || 'ex-seed-2',
        exerciseTitle: ex2?.title || 'Nações da Região EUROPE',
        statement:
          ex2?.statement ||
          'Apresente o nome da nação (n_name) e o nome de sua respectiva região (r_name) para todas as nações localizadas na região "EUROPE". Ordene alfabeticamente pelo nome da nação.',
        canonicalSql:
          ex2?.canonicalSql ||
          `SELECT n.n_name, r.r_name FROM NATION n JOIN REGION r ON n.n_regionkey = r.r_regionkey WHERE r.r_name = 'EUROPE' ORDER BY n.n_name;`,
        difficulty: 'Básico',
        concepts: ex2?.concepts || ['JOIN', 'WHERE', 'ORDER BY'],
        label: 'Erro de Ordenação (Ordem DESC em vez de ASC)',
        category: 'ERRO_ORDENACAO',
        studentSql: `SELECT n.n_name, r.r_name
FROM NATION n
INNER JOIN REGION r ON n.n_regionkey = r.r_regionkey
WHERE r.r_name = 'EUROPE'
ORDER BY n.n_name DESC;`,
        groundTruth: false,
        groundTruthJustification:
          'Retorna exatamente as mesmas nações e colunas, mas em ordem decrescente (DESC) em vez de alfabética crescente conforme exigido no enunciado.',
        createdAt: now,
      },
      {
        id: 'tc-seed-4',
        exerciseId: ex3?.id || 'ex-seed-3',
        exerciseTitle: ex3?.title || 'Volume e Faturamento por Segmento de Mercado',
        statement:
          ex3?.statement ||
          'Para cada segmento de mercado de clientes (c_mktsegment), calcule a quantidade de clientes cadastrados (num_clientes), a média do saldo em conta (saldo_medio com 2 casas decimais) e o saldo total (saldo_total). Ordene pelo saldo total decrescente.',
        canonicalSql:
          ex3?.canonicalSql ||
          `SELECT c_mktsegment, COUNT(*) AS num_clientes, ROUND(AVG(c_acctbal), 2) AS saldo_medio, ROUND(SUM(c_acctbal), 2) AS saldo_total FROM CUSTOMER GROUP BY c_mktsegment ORDER BY saldo_total DESC;`,
        difficulty: 'Intermediário',
        concepts: ex3?.concepts || ['GROUP BY', 'COUNT', 'AVG', 'SUM', 'ORDER BY'],
        label: 'Erro de Projeção (Falta coluna saldo_medio)',
        category: 'ERRO_COLUNAS',
        studentSql: `SELECT 
    c_mktsegment,
    COUNT(*) AS num_clientes,
    ROUND(SUM(c_acctbal), 2) AS saldo_total
FROM CUSTOMER
GROUP BY c_mktsegment
ORDER BY saldo_total DESC;`,
        groundTruth: false,
        groundTruthJustification:
          'A consulta calcula corretamente a contagem e o saldo total, mas omite a coluna da média do saldo em conta (saldo_medio), retornando 3 colunas em vez de 4.',
        createdAt: now,
      },
      {
        id: 'tc-seed-5',
        exerciseId: ex4?.id || 'ex-seed-4',
        exerciseTitle: ex4?.title || 'Total Faturado por Fornecedor com Pedidos Urgentes',
        statement:
          ex4?.statement ||
          'Liste o identificador do fornecedor (s_suppkey), o nome (s_name) e a soma total faturada líquida (SUM(l_extendedprice * (1 - l_discount)) arredondada para 2 casas como total_faturado) para itens de pedidos com prioridade "1-URGENT". Inclua apenas fornecedores cujo total faturado seja superior a 50000. Ordene pelo total faturado decrescente.',
        canonicalSql:
          ex4?.canonicalSql ||
          `SELECT s.s_suppkey, s.s_name, ROUND(SUM(l.l_extendedprice * (1 - l.l_discount)), 2) AS total_faturado FROM SUPPLIER s JOIN LINEITEM l ON s.s_suppkey = l.l_suppkey JOIN ORDERS o ON l.l_orderkey = o.o_orderkey WHERE o.o_orderpriority = '1-URGENT' GROUP BY s.s_suppkey, s.s_name HAVING SUM(l.l_extendedprice * (1 - l.l_discount)) > 50000 ORDER BY total_faturado DESC;`,
        difficulty: 'Intermediário',
        concepts: ex4?.concepts || ['Múltiplos JOINs', 'GROUP BY', 'HAVING', 'SUM', 'ORDER BY'],
        label: 'Erro Semântico Sutil (Falta desconto no faturamento líquido)',
        category: 'ERRO_SEMANTICO',
        studentSql: `SELECT 
    s.s_suppkey,
    s.s_name,
    ROUND(SUM(l.l_extendedprice), 2) AS total_faturado
FROM SUPPLIER s
JOIN LINEITEM l ON s.s_suppkey = l.l_suppkey
JOIN ORDERS o ON l.l_orderkey = o.o_orderkey
WHERE o.o_orderpriority = '1-URGENT'
GROUP BY s.s_suppkey, s.s_name
HAVING SUM(l.l_extendedprice) > 50000
ORDER BY total_faturado DESC;`,
        groundTruth: false,
        groundTruthJustification:
          'A estrutura dos JOINs, GROUP BY e HAVING está correta, porém o estudante somou o preço bruto (l_extendedprice) esquecendo de aplicar o desconto (1 - l_discount).',
        createdAt: now,
      },
      {
        id: 'tc-seed-6',
        exerciseId: ex2?.id || 'ex-seed-2',
        exerciseTitle: ex2?.title || 'Nações da Região EUROPE',
        statement:
          ex2?.statement ||
          'Apresente o nome da nação (n_name) e o nome de sua respectiva região (r_name) para todas as nações localizadas na região "EUROPE". Ordene alfabeticamente pelo nome da nação.',
        canonicalSql:
          ex2?.canonicalSql ||
          `SELECT n.n_name, r.r_name FROM NATION n JOIN REGION r ON n.n_regionkey = r.r_regionkey WHERE r.r_name = 'EUROPE' ORDER BY n.n_name;`,
        difficulty: 'Básico',
        concepts: ex2?.concepts || ['JOIN', 'WHERE', 'ORDER BY'],
        label: 'Solução Correta (Sintaxe JOIN Implícito no WHERE)',
        category: 'CORRETA_ALTERNATIVA',
        studentSql: `SELECT NATION.n_name, REGION.r_name
FROM NATION, REGION
WHERE NATION.n_regionkey = REGION.r_regionkey
  AND REGION.r_name = 'EUROPE'
ORDER BY NATION.n_name ASC;`,
        groundTruth: true,
        groundTruthJustification:
          'Utiliza junção implícita (sintaxe ANSI-89 no WHERE) em vez de INNER JOIN explícito, mas é 100% válida e semanticamente equivalente ao gabarito.',
        createdAt: now,
      },
    ];

    for (const tc of seeds) {
      this.testCases.set(tc.id, tc);
    }
  }

  getTestCases(): ComparativeTestCase[] {
    this.init();
    return Array.from(this.testCases.values());
  }

  getResults(): Record<string, ComparativeCaseResult> {
    this.init();
    return Object.fromEntries(this.results.entries());
  }

  addTestCase(input: {
    exerciseId?: string;
    exerciseTitle?: string;
    statement?: string;
    canonicalSql?: string;
    difficulty?: ComparativeTestCase['difficulty'];
    concepts?: string[];
    label: string;
    category: TestCaseCategory;
    studentSql: string;
    groundTruth: boolean;
    groundTruthJustification: string;
  }): ComparativeTestCase {
    this.init();
    const ex = input.exerciseId ? exerciseRepository.getExerciseById(input.exerciseId) : undefined;

    if (!ex && (!input.statement?.trim() || !input.canonicalSql?.trim())) {
      throw new Error('Informe um exerciseId válido ou forneça statement e canonicalSql diretamente.');
    }

    const tc: ComparativeTestCase = {
      id: `tc-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
      exerciseId: ex?.id || input.exerciseId || `custom-ex-${Date.now()}`,
      exerciseTitle: ex?.title || input.exerciseTitle?.trim() || 'Exercício Customizado',
      statement: ex?.statement || input.statement!.trim(),
      canonicalSql: ex?.canonicalSql || input.canonicalSql!.trim(),
      difficulty: (ex?.difficulty || (VALID_DIFFICULTIES.includes(input.difficulty as any) ? input.difficulty : 'Intermediário')) as ComparativeTestCase['difficulty'],
      concepts: input.concepts?.length ? input.concepts : ex?.concepts || [],
      label: input.label.trim(),
      category: VALID_CATEGORIES.includes(input.category) ? input.category : 'ERRO_SEMANTICO',
      studentSql: input.studentSql.trim(),
      groundTruth: Boolean(input.groundTruth),
      groundTruthJustification: (input.groundTruthJustification || '').trim(),
      createdAt: new Date().toISOString(),
    };

    this.testCases.set(tc.id, tc);
    this.saveToDisk();
    return tc;
  }

  /**
   * Batch import of annotated test cases from JSON.
   * Supports raw array, { testCases: [...] }, or exported { dataset: [{ testCase: ... }] }.
   */
  importTestCases(
    rawPayload: any,
    mode: 'append' | 'replace' = 'append'
  ): {
    importedCount: number;
    skippedCount: number;
    errors: string[];
    testCases: ComparativeTestCase[];
  } {
    this.init();

    let rawList: any[] = [];
    if (Array.isArray(rawPayload)) {
      rawList = rawPayload;
    } else if (Array.isArray(rawPayload?.testCases)) {
      rawList = rawPayload.testCases;
    } else if (Array.isArray(rawPayload?.dataset)) {
      rawList = rawPayload.dataset.map((entry: any) => entry?.testCase || entry);
    } else {
      throw new Error('Formato JSON inválido. Forneça um array de casos ou um objeto com "testCases" ou "dataset".');
    }

    const errors: string[] = [];
    const parsedCases: ComparativeTestCase[] = [];

    rawList.forEach((raw, index) => {
      const item = raw?.testCase || raw;
      if (!item || typeof item !== 'object') {
        errors.push(`Item #${index + 1}: objeto inválido.`);
        return;
      }

      const studentSql = typeof item.studentSql === 'string' ? item.studentSql.trim() : '';
      if (!studentSql) {
        errors.push(`Item #${index + 1}: campo "studentSql" obrigatório.`);
        return;
      }

      if (typeof item.groundTruth !== 'boolean') {
        errors.push(`Item #${index + 1}: campo "groundTruth" deve ser booleano explícito (true ou false).`);
        return;
      }

      const ex = item.exerciseId ? exerciseRepository.getExerciseById(String(item.exerciseId)) : undefined;
      const statement = typeof item.statement === 'string' && item.statement.trim() ? item.statement.trim() : ex?.statement;
      const canonicalSql = typeof item.canonicalSql === 'string' && item.canonicalSql.trim() ? item.canonicalSql.trim() : ex?.canonicalSql;

      if (!statement || !canonicalSql) {
        errors.push(`Item #${index + 1}: "exerciseId" não encontrado e faltam "statement"/"canonicalSql".`);
        return;
      }

      const id =
        typeof item.id === 'string' && item.id.trim() && (mode === 'replace' || !this.testCases.has(item.id.trim()))
          ? item.id.trim()
          : `tc-imp-${Date.now()}-${index + 1}-${Math.floor(Math.random() * 1000)}`;

      parsedCases.push({
        id,
        exerciseId: ex?.id || String(item.exerciseId || `imp-ex-${index + 1}`),
        exerciseTitle: (typeof item.exerciseTitle === 'string' && item.exerciseTitle.trim()) || ex?.title || `Exercício #${index + 1}`,
        statement,
        canonicalSql,
        difficulty: (VALID_DIFFICULTIES.includes(item.difficulty) ? item.difficulty : ex?.difficulty || 'Intermediário') as ComparativeTestCase['difficulty'],
        concepts: Array.isArray(item.concepts) ? item.concepts.map(String) : ex?.concepts || [],
        label: (typeof item.label === 'string' && item.label.trim()) || `Caso Importado #${index + 1}`,
        category: VALID_CATEGORIES.includes(item.category) ? item.category : (item.groundTruth ? 'CORRETA_ALTERNATIVA' : 'ERRO_SEMANTICO'),
        studentSql,
        groundTruth: item.groundTruth,
        groundTruthJustification: typeof item.groundTruthJustification === 'string' ? item.groundTruthJustification.trim() : '',
        createdAt: typeof item.createdAt === 'string' ? item.createdAt : new Date().toISOString(),
      });
    });

    if (parsedCases.length === 0 && errors.length > 0) {
      throw new Error(`Nenhum caso válido encontrado na importação. Erros: ${errors.slice(0, 3).join(' | ')}`);
    }

    if (mode === 'replace') {
      this.testCases.clear();
      this.results.clear();
    }

    for (const tc of parsedCases) {
      this.testCases.set(tc.id, tc);
    }

    this.saveToDisk();

    return {
      importedCount: parsedCases.length,
      skippedCount: rawList.length - parsedCases.length,
      errors,
      testCases: parsedCases,
    };
  }

  /**
   * Allows independent manual definition/editing of groundTruth (and metadata) per test case,
   * automatically updating matchesGroundTruth on any already-computed results.
   */
  updateTestCase(
    id: string,
    updates: Partial<Pick<ComparativeTestCase, 'groundTruth' | 'groundTruthJustification' | 'label' | 'category' | 'studentSql'>>
  ): ComparativeTestCase {
    this.init();
    const existing = this.testCases.get(id);
    if (!existing) {
      throw new Error(`Caso de teste não encontrado: ${id}`);
    }

    const updated: ComparativeTestCase = {
      ...existing,
      ...(updates.label !== undefined ? { label: updates.label.trim() } : {}),
      ...(updates.category !== undefined && VALID_CATEGORIES.includes(updates.category) ? { category: updates.category } : {}),
      ...(updates.studentSql !== undefined ? { studentSql: updates.studentSql.trim() } : {}),
      ...(updates.groundTruth !== undefined ? { groundTruth: Boolean(updates.groundTruth) } : {}),
      ...(updates.groundTruthJustification !== undefined ? { groundTruthJustification: updates.groundTruthJustification.trim() } : {}),
    };

    this.testCases.set(id, updated);

    // Recompute ground-truth match flags on existing result if present
    const existingResult = this.results.get(id);
    if (existingResult && updates.groundTruth !== undefined) {
      const gt = updated.groundTruth;
      if (existingResult.execSingle) {
        existingResult.execSingle.matchesGroundTruth = existingResult.execSingle.verdict === gt;
      }
      if (existingResult.execMulti) {
        existingResult.execMulti.matchesGroundTruth = existingResult.execMulti.verdict === gt;
        existingResult.execMulti.caughtFalsePositiveFromSingle = Boolean(
          !gt && existingResult.execSingle?.verdict && !existingResult.execMulti.verdict
        );
      }
      if (existingResult.llmEval) {
        existingResult.llmEval.matchesGroundTruth =
          existingResult.llmEval.majorityVerdict === null
            ? null
            : existingResult.llmEval.majorityVerdict === gt;
      }
      this.results.set(id, existingResult);
    }

    this.saveToDisk();
    return updated;
  }

  deleteTestCase(id: string): boolean {
    this.init();
    const deleted = this.testCases.delete(id);
    this.results.delete(id);
    if (deleted) {
      this.saveToDisk();
    }
    return deleted;
  }

  resetSeedCases(): void {
    this.testCases.clear();
    this.results.clear();
    this.seedDefaultTestCases();
    this.saveToDisk();
  }

  saveRubric(caseId: string, rubric: Omit<ComparativeRubricEvaluation, 'evaluatedAt'>): ComparativeCaseResult {
    this.init();
    const existing = this.results.get(caseId);
    if (!existing) {
      throw new Error('Execute o experimento comparativo para este caso antes de avaliar o feedback.');
    }
    const updated: ComparativeCaseResult = {
      ...existing,
      rubric: {
        ...rubric,
        evaluatedAt: new Date().toISOString(),
      },
    };
    this.results.set(caseId, updated);
    this.saveToDisk();
    return updated;
  }

  private buildSchemaText(): string {
    return TPCH_SCHEMA.map((t) => {
      const cols = t.columns
        .map((c) => `${c.name} (${c.type}${c.isPk ? ', PK' : ''}${c.isFk ? `, FK->${c.fkTarget}` : ''})`)
        .join(', ');
      return `- ${t.name}: ${cols}`;
    }).join('\n');
  }

  private buildJudgePrompts(tc: ComparativeTestCase, promptStrategy: LlmPromptStrategy) {
    const schemaText = this.buildSchemaText();

    const systemInstruction = `Você é um avaliador automático de consultas SQL para o benchmark TPC-H (dialeto SQLite/ANSI SQL).
Sua tarefa é julgar com rigor técnico se a consulta SQL submetida por um estudante resolve corretamente o enunciado proposto e produzir um feedback formativo claro em português.
Regras de julgamento:
1. Considere sintaxes alternativas válidas (ex: CTEs, subconsultas, JOIN explícito ou implícito, aliases diferentes) como CORRECT desde que a semântica relacional, colunas projetadas, filtros e ordenação solicitada atendam exatamente ao enunciado.
2. Considere consultas com filtros ausentes/errados, número incorreto de colunas, fórmulas incorretas, ordenação divergente da solicitada, uso indevido de LIMIT ou erros de sintaxe como INCORRECT.
3. Caso não seja possível determinar com segurança se a consulta é correta ou incorreta (ex.: ambiguidade severa), retorne verdictLabel como INDETERMINATE.
4. Forneça feedback formativo construtivo em português (2 a 4 frases) sem inventar colunas inexistentes.`;

    const referenceBlock =
      promptStrategy === 'WITH_REFERENCE_SQL'
        ? `\nConsulta-Gabarito de Referência:\n\`\`\`sql\n${tc.canonicalSql}\n\`\`\`\n`
        : `\n(Avalie apenas com base no esquema TPC-H e no enunciado, sem consulta-gabarito fornecida.)\n`;

    const userPrompt = `Avalie a seguinte submissão SQL de um estudante:

Esquema TPC-H:
${schemaText}

Enunciado do Exercício (${tc.exerciseTitle} — Nível ${tc.difficulty}):
${tc.statement}
${referenceBlock}
Consulta SQL Submetida pelo Estudante:
\`\`\`sql
${tc.studentSql}
\`\`\`

Retorne um JSON estruturado com:
- verdictLabel: "CORRECT", "INCORRECT" ou "INDETERMINATE".
- confidence: nível de confiança de 0 a 100.
- errorCategory: "CORRETA" se correta, "INDETERMINADA" se indeterminada, ou categoria do problema (ex: "ERRO_SEMANTICO", "ERRO_COLUNAS", "ERRO_ORDENACAO", "ERRO_SINTAXE", "FILTRO_INCOMPLETO").
- formativeFeedback: feedback formativo direto ao estudante em português (2 a 4 frases).
- reasoning: justificativa técnica concisa da sua decisão.`;

    return { systemInstruction, userPrompt };
  }

  private async runSingleLlmJudge(
    prompts: { systemInstruction: string; userPrompt: string },
    options: {
      model: string;
      temperature: number;
    },
    runIndex: number
  ): Promise<LlmSingleRun> {
    const start = performance.now();

    try {
      const response = await withGeminiRetry(
        () =>
          this.ai.models.generateContent({
            model: options.model,
            contents: prompts.userPrompt,
            config: {
              systemInstruction: prompts.systemInstruction,
              temperature: options.temperature,
              responseMimeType: 'application/json',
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  verdictLabel: {
                    type: Type.STRING,
                    enum: ['CORRECT', 'INCORRECT', 'INDETERMINATE'],
                    description: 'Veredito da avaliação: CORRECT, INCORRECT ou INDETERMINATE',
                  },
                  confidence: { type: Type.NUMBER, description: 'Confiança de 0 a 100' },
                  errorCategory: { type: Type.STRING, description: 'Categoria do diagnóstico' },
                  formativeFeedback: { type: Type.STRING, description: 'Feedback formativo ao estudante em português' },
                  reasoning: { type: Type.STRING, description: 'Justificativa técnica do avaliador' },
                },
                required: ['verdictLabel', 'confidence', 'errorCategory', 'formativeFeedback', 'reasoning'],
              },
            },
          }),
        { label: `llmJudge(${options.model}, run #${runIndex})` }
      );

      const latencyMs = Number((performance.now() - start).toFixed(2));
      const usage = (response as any).usageMetadata;
      const tokenUsage: TokenUsage | undefined = usage
        ? {
            promptTokens: usage.promptTokenCount,
            candidatesTokens: usage.candidatesTokenCount,
            totalTokens: usage.totalTokenCount,
          }
        : undefined;

      const rawText = response.text?.trim() || '';
      if (!rawText) {
        return {
          runIndex,
          verdict: null,
          verdictLabel: 'INDETERMINATE',
          confidence: 0,
          errorCategory: 'INDETERMINATE_EMPTY_RESPONSE',
          formativeFeedback: 'O modelo retornou resposta vazia nesta rodada.',
          reasoning: 'Resposta vazia da API Gemini; classificada como indeterminada.',
          latencyMs,
          ...(tokenUsage ? { tokenUsage } : {}),
          error: 'Resposta vazia da API Gemini',
        };
      }

      const parsed = JSON.parse(rawText);
      const rawLabel = String(parsed.verdictLabel || '').toUpperCase();

      let verdictLabel: LlmVerdictLabel;
      let verdict: boolean | null;
      if (rawLabel === 'CORRECT') {
        verdictLabel = 'CORRECT';
        verdict = true;
      } else if (rawLabel === 'INCORRECT') {
        verdictLabel = 'INCORRECT';
        verdict = false;
      } else {
        verdictLabel = 'INDETERMINATE';
        verdict = null;
      }

      return {
        runIndex,
        verdict,
        verdictLabel,
        confidence: typeof parsed.confidence === 'number' ? parsed.confidence : 0,
        errorCategory: String(
          parsed.errorCategory || (verdictLabel === 'CORRECT' ? 'CORRETA' : verdictLabel === 'INCORRECT' ? 'INCORRETA' : 'INDETERMINADA')
        ),
        formativeFeedback: String(parsed.formativeFeedback || ''),
        reasoning: String(parsed.reasoning || ''),
        latencyMs,
        ...(tokenUsage ? { tokenUsage } : {}),
      };
    } catch (err: any) {
      const latencyMs = Number((performance.now() - start).toFixed(2));
      return {
        runIndex,
        verdict: null,
        verdictLabel: 'INDETERMINATE',
        confidence: 0,
        errorCategory: 'LLM_API_ERROR',
        formativeFeedback: 'Falha na chamada ou na interpretação da resposta do modelo LLM durante esta rodada.',
        reasoning: err?.message || 'Erro desconhecido',
        latencyMs,
        error: err?.message || 'Erro na API Gemini',
      };
    }
  }

  async runComparativeCase(
    caseId: string,
    configInput?: {
      executionMode?: ComparativeExecutionMode;
      model?: string;
      temperature?: number;
      repetitions?: number;
      promptStrategy?: LlmPromptStrategy;
    }
  ): Promise<ComparativeCaseResult> {
    this.init();
    const tc = this.testCases.get(caseId);
    if (!tc) {
      throw new Error(`Caso de teste não encontrado: ${caseId}`);
    }

    const executionMode: ComparativeExecutionMode =
      configInput?.executionMode === 'DETERMINISTIC_ONLY' || configInput?.executionMode === 'LLM_ONLY'
        ? configInput.executionMode
        : 'BOTH';

    const allowedModels = ['gemini-4-hydrogen', 'gemini-4-neon', 'gemini-3.1-flash-lite'];
    const model = configInput?.model && allowedModels.includes(configInput.model)
      ? configInput.model
      : 'gemini-4-hydrogen';
    const temperature =
      configInput?.temperature !== undefined
        ? Math.min(Math.max(Number(configInput.temperature), 0), 1)
        : 0.3;
    const repetitions = Math.min(Math.max(Number(configInput?.repetitions || 3), 1), 10);
    const promptStrategy: LlmPromptStrategy =
      configInput?.promptStrategy === 'ZERO_SHOT_NO_REF' ? 'ZERO_SHOT_NO_REF' : 'WITH_REFERENCE_SQL';

    const previous = this.results.get(caseId);
    let execSingle = previous?.execSingle;
    let execMulti = previous?.execMulti;
    let llmEval = previous?.llmEval;

    // 1 & 2. Deterministic Evaluation (Single Instance + Full 3-Instance without short-circuit)
    if (executionMode === 'DETERMINISTIC_ONLY' || executionMode === 'BOTH') {
      const tSingleStart = performance.now();
      const evalSingle = await sqlEvaluator.evaluate(tc.studentSql, tc.canonicalSql, {
        activeInstanceId: 'inst-1',
        checkAllInstances: false,
      });
      const singleLatencyMs = Number((performance.now() - tSingleStart).toFixed(2));

      const tMultiStart = performance.now();
      const evalMulti = await sqlEvaluator.evaluate(tc.studentSql, tc.canonicalSql, {
        activeInstanceId: 'inst-1',
        checkAllInstances: true,
        evaluateAllInstances: true, // Always evaluate all 3 instances individually
      });
      const multiLatencyMs = Number((performance.now() - tMultiStart).toFixed(2));

      execSingle = {
        verdict: evalSingle.passed,
        status: evalSingle.status,
        feedbackTitle: evalSingle.feedbackTitle,
        feedbackMessage: evalSingle.feedbackMessage,
        latencyMs: singleLatencyMs,
        matchesGroundTruth: evalSingle.passed === tc.groundTruth,
      };

      execMulti = {
        verdict: evalMulti.passed,
        status: evalMulti.status,
        feedbackTitle: evalMulti.feedbackTitle,
        feedbackMessage: evalMulti.feedbackMessage,
        latencyMs: multiLatencyMs,
        matchesGroundTruth: evalMulti.passed === tc.groundTruth,
        caughtFalsePositiveFromSingle: !tc.groundTruth && evalSingle.passed && !evalMulti.passed,
        instanceBreakdown: evalMulti.instanceBreakdown,
      };
    }

    // 3. LLM Evaluation (only when requested — skipped completely in DETERMINISTIC_ONLY)
    if (executionMode === 'LLM_ONLY' || executionMode === 'BOTH') {
      const prompts = this.buildJudgePrompts(tc, promptStrategy);
      const runs: LlmSingleRun[] = [];

      for (let i = 1; i <= repetitions; i++) {
        const runRes = await this.runSingleLlmJudge(
          prompts,
          { model, temperature },
          i
        );
        runs.push(runRes);
      }

      const verdictTrueCount = runs.filter((r) => r.verdictLabel === 'CORRECT').length;
      const verdictFalseCount = runs.filter((r) => r.verdictLabel === 'INCORRECT').length;
      const verdictIndeterminateCount = runs.filter((r) => r.verdictLabel === 'INDETERMINATE').length;

      let majorityVerdict: boolean | null = null;
      let majorityVerdictLabel: LlmVerdictLabel = 'INDETERMINATE';
      if (verdictTrueCount > verdictFalseCount && verdictTrueCount >= verdictIndeterminateCount) {
        majorityVerdict = true;
        majorityVerdictLabel = 'CORRECT';
      } else if (verdictFalseCount > verdictTrueCount && verdictFalseCount >= verdictIndeterminateCount) {
        majorityVerdict = false;
        majorityVerdictLabel = 'INCORRECT';
      }

      const maxAgreement = Math.max(verdictTrueCount, verdictFalseCount, verdictIndeterminateCount);
      const consistencyPercent =
        runs.length > 0 ? Number(((maxAgreement / runs.length) * 100).toFixed(1)) : 0;
      const avgLatencyMs =
        runs.length > 0
          ? Number((runs.reduce((acc, r) => acc + r.latencyMs, 0) / runs.length).toFixed(2))
          : 0;

      const representativeRun =
        runs.find((r) => r.verdictLabel === majorityVerdictLabel) || runs[0];

      // Aggregate token usage across runs if provided by Gemini API
      const runsWithTokens = runs.filter((r) => r.tokenUsage);
      const totalTokenUsage: TokenUsage | undefined =
        runsWithTokens.length > 0
          ? {
              promptTokens: runsWithTokens.reduce((a, r) => a + (r.tokenUsage?.promptTokens || 0), 0),
              candidatesTokens: runsWithTokens.reduce((a, r) => a + (r.tokenUsage?.candidatesTokens || 0), 0),
              totalTokens: runsWithTokens.reduce((a, r) => a + (r.tokenUsage?.totalTokens || 0), 0),
            }
          : undefined;

      llmEval = {
        majorityVerdict,
        majorityVerdictLabel,
        verdictTrueCount,
        verdictFalseCount,
        verdictIndeterminateCount,
        totalRuns: runs.length,
        consistencyPercent,
        isFullyConsistent: consistencyPercent === 100 && verdictIndeterminateCount === 0,
        avgLatencyMs,
        primaryFeedback: representativeRun?.formativeFeedback || '',
        primaryReasoning: representativeRun?.reasoning || '',
        matchesGroundTruth: majorityVerdict === null ? null : majorityVerdict === tc.groundTruth,
        promptRecord: {
          promptVersion: this.PROMPT_VERSION,
          systemInstruction: prompts.systemInstruction,
          userPrompt: prompts.userPrompt,
        },
        ...(totalTokenUsage ? { totalTokenUsage } : {}),
        runs,
      };
    }

    const result: ComparativeCaseResult = {
      caseId,
      executedAt: new Date().toISOString(),
      config: {
        executionMode,
        model,
        temperature,
        repetitions,
        promptStrategy,
      },
      ...(execSingle ? { execSingle } : {}),
      ...(execMulti ? { execMulti } : {}),
      ...(llmEval ? { llmEval } : {}),
      ...(previous?.rubric ? { rubric: previous.rubric } : {}),
    };

    this.results.set(caseId, result);
    this.saveToDisk();
    return result;
  }

  private computeMethodStats(
    items: { groundTruth: boolean; verdict: boolean | null; consistency: number; latencyMs: number }[]
  ): MethodClassificationStats {
    const totalAll = items.length;
    if (totalAll === 0) {
      return {
        totalEvaluated: 0,
        indeterminateCount: 0,
        tp: 0,
        tn: 0,
        fp: 0,
        fn: 0,
        accuracyPercent: 0,
        precisionPercent: 0,
        recallPercent: 0,
        f1Percent: 0,
        falsePositiveRatePercent: 0,
        falseNegativeRatePercent: 0,
        consistencyPercent: 0,
        avgLatencyMs: 0,
      };
    }

    let tp = 0;
    let tn = 0;
    let fp = 0;
    let fn = 0;
    let indeterminateCount = 0;

    for (const item of items) {
      if (item.verdict === null) {
        indeterminateCount++;
      } else if (item.groundTruth && item.verdict) {
        tp++;
      } else if (!item.groundTruth && !item.verdict) {
        tn++;
      } else if (!item.groundTruth && item.verdict) {
        fp++;
      } else if (item.groundTruth && !item.verdict) {
        fn++;
      }
    }

    const decisiveTotal = tp + tn + fp + fn;
    const accuracy = decisiveTotal > 0 ? (tp + tn) / decisiveTotal : 0;
    const precision = tp + fp > 0 ? tp / (tp + fp) : 0;
    const recall = tp + fn > 0 ? tp / (tp + fn) : 0;
    const f1 = precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;
    const fpr = fp + tn > 0 ? fp / (fp + tn) : 0;
    const fnr = fn + tp > 0 ? fn / (fn + tp) : 0;
    const avgConsistency = items.reduce((a, b) => a + b.consistency, 0) / totalAll;
    const avgLatency = items.reduce((a, b) => a + b.latencyMs, 0) / totalAll;

    return {
      totalEvaluated: totalAll,
      indeterminateCount,
      tp,
      tn,
      fp,
      fn,
      accuracyPercent: Number((accuracy * 100).toFixed(1)),
      precisionPercent: Number((precision * 100).toFixed(1)),
      recallPercent: Number((recall * 100).toFixed(1)),
      f1Percent: Number((f1 * 100).toFixed(1)),
      falsePositiveRatePercent: Number((fpr * 100).toFixed(1)),
      falseNegativeRatePercent: Number((fnr * 100).toFixed(1)),
      consistencyPercent: Number(avgConsistency.toFixed(1)),
      avgLatencyMs: Number(avgLatency.toFixed(2)),
    };
  }

  getSummaryMetrics(): ComparativeSummaryMetrics {
    this.init();
    const cases = Array.from(this.testCases.values());
    const paired: { tc: ComparativeTestCase; res: ComparativeCaseResult }[] = [];

    for (const tc of cases) {
      const res = this.results.get(tc.id);
      if (res) {
        paired.push({ tc, res });
      }
    }

    const execSingleItems = paired
      .filter(({ res }) => Boolean(res.execSingle))
      .map(({ tc, res }) => ({
        groundTruth: tc.groundTruth,
        verdict: res.execSingle!.verdict,
        consistency: 100,
        latencyMs: res.execSingle!.latencyMs,
      }));

    const execMultiItems = paired
      .filter(({ res }) => Boolean(res.execMulti))
      .map(({ tc, res }) => ({
        groundTruth: tc.groundTruth,
        verdict: res.execMulti!.verdict,
        consistency: 100,
        latencyMs: res.execMulti!.latencyMs,
      }));

    const llmItems = paired
      .filter(({ res }) => Boolean(res.llmEval))
      .map(({ tc, res }) => ({
        groundTruth: tc.groundTruth,
        verdict: res.llmEval!.majorityVerdict,
        consistency: res.llmEval!.consistencyPercent,
        latencyMs: res.llmEval!.avgLatencyMs,
      }));

    const execSingleStats = this.computeMethodStats(execSingleItems);
    const execMultiStats = this.computeMethodStats(execMultiItems);
    const llmStats = this.computeMethodStats(llmItems);

    const multiInstanceFalsePositivesCaught = paired.filter(
      ({ res }) => Boolean(res.execMulti?.caughtFalsePositiveFromSingle)
    ).length;

    const llmInconsistentCases = paired.filter(
      ({ res }) => Boolean(res.llmEval) && !res.llmEval!.isFullyConsistent
    ).length;

    const llmIndeterminateCases = paired.filter(
      ({ res }) => Boolean(res.llmEval) && res.llmEval!.majorityVerdict === null
    ).length;

    const withRubric = paired.filter(({ res }) => Boolean(res.rubric));
    const rCount = withRubric.length;

    const avgRubric = (extractor: (r: ComparativeRubricEvaluation) => FeedbackRubricScore) => {
      if (rCount === 0) {
        return { technicalAccuracy: 0, clarity: 0, pedagogicalUtility: 0, overall: 0 };
      }
      const tech = withRubric.reduce((acc, { res }) => acc + extractor(res.rubric!).technicalAccuracy, 0) / rCount;
      const clar = withRubric.reduce((acc, { res }) => acc + extractor(res.rubric!).clarity, 0) / rCount;
      const ped = withRubric.reduce((acc, { res }) => acc + extractor(res.rubric!).pedagogicalUtility, 0) / rCount;
      return {
        technicalAccuracy: Number(tech.toFixed(2)),
        clarity: Number(clar.toFixed(2)),
        pedagogicalUtility: Number(ped.toFixed(2)),
        overall: Number(((tech + clar + ped) / 3).toFixed(2)),
      };
    };

    return {
      totalCases: cases.length,
      evaluatedCases: paired.length,
      multiInstanceFalsePositivesCaught,
      llmInconsistentCases,
      llmIndeterminateCases,
      execSingleStats,
      execMultiStats,
      llmStats,
      rubricAverages: {
        evaluatedCount: rCount,
        deterministic: avgRubric((r) => r.deterministic),
        llm: avgRubric((r) => r.llm),
      },
    };
  }
}

export const comparativeExperimentService = new ComparativeExperimentService();
