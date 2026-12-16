import fs from 'node:fs';
import path from 'node:path';
import {
  GeneratedExerciseItem,
  GenerationExperimentLog,
  validateCanonicalSqlAcrossInstances,
} from './generator';
import type { ExerciseRevisionRecord, InstanceComparisonResult } from '../src/types';

export interface ActivityList {
  id: string;
  title: string;
  description: string;
  difficultyTarget: string;
  order: number;
  exerciseIds: string[];
}

export interface StudentSubmission {
  id: string;
  studentId: string;
  exerciseId: string;
  exerciseTitle: string;
  sql: string;
  passed: boolean;
  status: string;
  feedbackMessage: string;
  executionTimeMs: number;
  submittedAt: string;
  instanceId?: string;
  instanceBreakdown?: InstanceComparisonResult[];
}

export interface ResearchMetrics {
  totalExercises: number;
  approvedExercises: number;
  needsReviewExercises: number;
  invalidExercises: number;
  difficultyDistribution: Record<string, number>;
  conceptDistribution: Record<string, number>;
  tableDistribution: Record<string, number>;
  totalGenerations: number;
  averageLlmValidityRate: number;
  totalSubmissions: number;
  correctSubmissions: number;
  successRatePercent: number;
  errorTypeDistribution: Record<string, number>;
  submissionsPerDifficulty: Record<string, { total: number; passed: number }>;
}

interface PersistedRepositoryState {
  version: number;
  savedAt: string;
  exercises: GeneratedExerciseItem[];
  experimentLogs: GenerationExperimentLog[];
  submissions: StudentSubmission[];
  activityLists: ActivityList[];
}

const DEFAULT_DATA_DIR = path.resolve(process.cwd(), 'data');
const DEFAULT_DATA_FILE = path.join(DEFAULT_DATA_DIR, 'edulab-repository.json');

export class ExerciseRepository {
  private exercises: Map<string, GeneratedExerciseItem> = new Map();
  private experimentLogs: GenerationExperimentLog[] = [];
  private submissions: StudentSubmission[] = [];
  private activityLists: ActivityList[] = [];
  private initialized = false;
  private dataFilePath: string;

  constructor(customFilePath?: string) {
    this.dataFilePath = customFilePath || DEFAULT_DATA_FILE;
  }

  async init() {
    if (this.initialized) return;

    const loaded = this.loadFromDisk();
    if (!loaded || this.exercises.size === 0) {
      await this.seedInitialExercises();
      this.seedActivityLists();
      this.saveToDisk();
    } else if (this.activityLists.length === 0) {
      this.seedActivityLists();
      this.saveToDisk();
    }

    this.initialized = true;
  }

  private loadFromDisk(): boolean {
    try {
      if (!fs.existsSync(this.dataFilePath)) {
        return false;
      }
      const raw = fs.readFileSync(this.dataFilePath, 'utf-8');
      const parsed: PersistedRepositoryState = JSON.parse(raw);

      this.exercises.clear();
      if (Array.isArray(parsed.exercises)) {
        for (const ex of parsed.exercises) {
          this.exercises.set(ex.id, ex);
        }
      }
      this.experimentLogs = Array.isArray(parsed.experimentLogs) ? parsed.experimentLogs : [];
      this.submissions = Array.isArray(parsed.submissions) ? parsed.submissions : [];
      this.activityLists = Array.isArray(parsed.activityLists) ? parsed.activityLists : [];
      return true;
    } catch (err) {
      console.error('Erro ao carregar repositório de exercícios do disco:', err);
      return false;
    }
  }

  private saveToDisk() {
    try {
      const dir = path.dirname(this.dataFilePath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      const payload: PersistedRepositoryState = {
        version: 1,
        savedAt: new Date().toISOString(),
        exercises: Array.from(this.exercises.values()),
        experimentLogs: this.experimentLogs,
        submissions: this.submissions,
        activityLists: this.activityLists,
      };
      fs.writeFileSync(this.dataFilePath, JSON.stringify(payload, null, 2), 'utf-8');
    } catch (err) {
      console.error('Erro ao persistir repositório de exercícios no disco:', err);
    }
  }

  private async seedInitialExercises() {
    const initialList: GeneratedExerciseItem[] = [
      {
        id: 'ex-seed-1',
        title: 'Clientes do Segmento AUTOMOBILE',
        statement: 'Recupere o nome (c_name), o telefone (c_phone) e o saldo em conta (c_acctbal) de todos os clientes que pertencem ao segmento de mercado "AUTOMOBILE" e possuem saldo superior a 3000. Ordene pelo saldo em ordem decrescente.',
        canonicalSql: `SELECT c_name, c_phone, c_acctbal
FROM CUSTOMER
WHERE c_mktsegment = 'AUTOMOBILE'
  AND c_acctbal > 3000
ORDER BY c_acctbal DESC;`,
        difficulty: 'Básico',
        concepts: ['SELECT', 'WHERE', 'ORDER BY'],
        tables: ['CUSTOMER'],
        explanation: 'Filtro direto na tabela CUSTOMER com predicados AND e ordenação explícita decrescente.',
        validationStatus: 'APROVADO',
        validationMessage: 'Validado com sucesso nas 3 instâncias TPC-H.',
        isPublished: true,
        source: 'MANUAL',
        llmModel: 'Curadoria TPC-H',
        promptVersion: 'v1.0',
        generatedAt: '2026-01-10T10:00:00.000Z',
        revisionHistory: [],
      },
      {
        id: 'ex-seed-2',
        title: 'Nações da Região EUROPE',
        statement: 'Apresente o nome da nação (n_name) e o nome de sua respectiva região (r_name) para todas as nações localizadas na região "EUROPE". Ordene alfabeticamente pelo nome da nação.',
        canonicalSql: `SELECT n.n_name, r.r_name
FROM NATION n
JOIN REGION r ON n.n_regionkey = r.r_regionkey
WHERE r.r_name = 'EUROPE'
ORDER BY n.n_name;`,
        difficulty: 'Básico',
        concepts: ['JOIN', 'WHERE', 'ORDER BY'],
        tables: ['NATION', 'REGION'],
        explanation: 'Junção simples de chave estrangeira entre NATION e REGION com predicado de filtro por nome.',
        validationStatus: 'APROVADO',
        validationMessage: 'Validado com sucesso nas 3 instâncias TPC-H.',
        isPublished: true,
        source: 'MANUAL',
        llmModel: 'Curadoria TPC-H',
        promptVersion: 'v1.0',
        generatedAt: '2026-01-10T10:05:00.000Z',
        revisionHistory: [],
      },
      {
        id: 'ex-seed-3',
        title: 'Volume e Faturamento por Segmento de Mercado',
        statement: 'Para cada segmento de mercado de clientes (c_mktsegment), calcule a quantidade de clientes cadastrados (num_clientes), a média do saldo em conta (saldo_medio com 2 casas decimais) e o saldo total (saldo_total). Ordene pelo saldo total decrescente.',
        canonicalSql: `SELECT 
    c_mktsegment,
    COUNT(*) AS num_clientes,
    ROUND(AVG(c_acctbal), 2) AS saldo_medio,
    ROUND(SUM(c_acctbal), 2) AS saldo_total
FROM CUSTOMER
GROUP BY c_mktsegment
ORDER BY saldo_total DESC;`,
        difficulty: 'Intermediário',
        concepts: ['GROUP BY', 'COUNT', 'AVG', 'SUM', 'ORDER BY'],
        tables: ['CUSTOMER'],
        explanation: 'Agrupamento clássico por atributo categórico calculando contagem e estatísticas financeiras.',
        validationStatus: 'APROVADO',
        validationMessage: 'Validado com sucesso nas 3 instâncias TPC-H.',
        isPublished: true,
        source: 'MANUAL',
        llmModel: 'Curadoria TPC-H',
        promptVersion: 'v1.0',
        generatedAt: '2026-01-10T10:10:00.000Z',
        revisionHistory: [],
      },
      {
        id: 'ex-seed-4',
        title: 'Total Faturado por Fornecedor com Pedidos Urgentes',
        statement: 'Liste o identificador do fornecedor (s_suppkey), o nome (s_name) e a soma total faturada líquida (SUM(l_extendedprice * (1 - l_discount)) arredondada para 2 casas como total_faturado) para itens de pedidos com prioridade "1-URGENT". Inclua apenas fornecedores cujo total faturado seja superior a 50000. Ordene pelo total faturado decrescente.',
        canonicalSql: `SELECT 
    s.s_suppkey,
    s.s_name,
    ROUND(SUM(l.l_extendedprice * (1 - l.l_discount)), 2) AS total_faturado
FROM SUPPLIER s
JOIN LINEITEM l ON s.s_suppkey = l.l_suppkey
JOIN ORDERS o ON l.l_orderkey = o.o_orderkey
WHERE o.o_orderpriority = '1-URGENT'
GROUP BY s.s_suppkey, s.s_name
HAVING SUM(l.l_extendedprice * (1 - l.l_discount)) > 50000
ORDER BY total_faturado DESC;`,
        difficulty: 'Intermediário',
        concepts: ['Múltiplos JOINs', 'GROUP BY', 'HAVING', 'SUM', 'ORDER BY'],
        tables: ['SUPPLIER', 'LINEITEM', 'ORDERS'],
        explanation: 'Junção de 3 tabelas com cálculo de desconto, agrupamento e filtro pós-agregação via HAVING.',
        validationStatus: 'APROVADO',
        validationMessage: 'Validado com sucesso nas 3 instâncias TPC-H.',
        isPublished: true,
        source: 'MANUAL',
        llmModel: 'Curadoria TPC-H',
        promptVersion: 'v1.0',
        generatedAt: '2026-01-10T10:15:00.000Z',
        revisionHistory: [],
      },
      {
        id: 'ex-seed-5',
        title: 'Peças Sem Fornecimento em Estoque Zero',
        statement: 'Liste o código (p_partkey), o nome (p_name) e o fabricante (p_mfgr) das peças que não possuem nenhum fornecedor cadastrado na tabela PARTSUPP com quantidade disponível (ps_availqty) inferior a 100. Ordene por p_partkey LIMIT 10.',
        canonicalSql: `SELECT p.p_partkey, p.p_name, p.p_mfgr
FROM PART p
WHERE NOT EXISTS (
    SELECT 1
    FROM PARTSUPP ps
    WHERE ps.ps_partkey = p.p_partkey
      AND ps.ps_availqty < 100
)
ORDER BY p.p_partkey
LIMIT 10;`,
        difficulty: 'Avançado',
        concepts: ['NOT EXISTS', 'Subconsultas Correlacionadas', 'ORDER BY', 'LIMIT'],
        tables: ['PART', 'PARTSUPP'],
        explanation: 'Subconsulta correlacionada com operador anti-existencial NOT EXISTS.',
        validationStatus: 'APROVADO',
        validationMessage: 'Validado com sucesso nas 3 instâncias TPC-H.',
        isPublished: true,
        source: 'MANUAL',
        llmModel: 'Curadoria TPC-H',
        promptVersion: 'v1.0',
        generatedAt: '2026-01-10T10:20:00.000Z',
        revisionHistory: [],
      },
      {
        id: 'ex-seed-6',
        title: 'Ranking de Clientes com CTE e Funções de Janela',
        statement: 'Utilizando uma Common Table Expression (CTE), calcule a despesa total de cada cliente (soma de o_totalprice como gasto_total). Em seguida, selecione o identificador (c_custkey), o nome (c_name), o gasto total e a posição no ranking (usando DENSE_RANK() OVER (ORDER BY gasto_total DESC) como posicao_ranking) para os 5 maiores compradores.',
        canonicalSql: `WITH GastosClientes AS (
    SELECT 
        c.c_custkey,
        c.c_name,
        ROUND(SUM(o.o_totalprice), 2) AS gasto_total
    FROM CUSTOMER c
    JOIN ORDERS o ON c.c_custkey = o.o_custkey
    GROUP BY c.c_custkey, c.c_name
)
SELECT 
    c_custkey,
    c_name,
    gasto_total,
    DENSE_RANK() OVER (ORDER BY gasto_total DESC) AS posicao_ranking
FROM GastosClientes
ORDER BY posicao_ranking, c_custkey
LIMIT 5;`,
        difficulty: 'Especialista',
        concepts: ['WITH (CTE)', 'Funções de Janela (Window)', 'DENSE_RANK', 'JOIN', 'GROUP BY'],
        tables: ['CUSTOMER', 'ORDERS'],
        explanation: 'Demonstra uso moderno de CTE combinada com Window Functions analíticas (DENSE_RANK).',
        validationStatus: 'APROVADO',
        validationMessage: 'Validado com sucesso nas 3 instâncias TPC-H.',
        isPublished: true,
        source: 'MANUAL',
        llmModel: 'Curadoria TPC-H',
        promptVersion: 'v1.0',
        generatedAt: '2026-01-10T10:25:00.000Z',
        revisionHistory: [],
      }
    ];

    for (const ex of initialList) {
      try {
        const report = await validateCanonicalSqlAcrossInstances(ex.canonicalSql);
        ex.expectedColumns = report.primaryColumns;
        ex.expectedRowCount = report.primaryRowCount;
        ex.executionTimeMs = report.primaryExecutionTimeMs;
        ex.executabilityStatus = report.executabilityStatus;
        ex.instanceValidations = report.instanceValidations;
      } catch {
        // no-op
      }
      ex.originalSnapshot = {
        title: ex.title,
        statement: ex.statement,
        canonicalSql: ex.canonicalSql,
        difficulty: ex.difficulty,
        concepts: [...ex.concepts],
        tables: [...ex.tables],
        explanation: ex.explanation,
        validationStatus: ex.validationStatus,
        validationMessage: ex.validationMessage,
        executabilityStatus: ex.executabilityStatus,
        instanceValidations: ex.instanceValidations,
        capturedAt: ex.generatedAt,
      };
      this.exercises.set(ex.id, ex);
    }
  }

  private seedActivityLists() {
    this.activityLists = [
      {
        id: 'list-1',
        title: 'Lista 1 — SQL Básico: Projeções, Filtros e Ordenação',
        description: 'Fundamentos de consultas relacionais: SELECT, WHERE com operadores lógicos, BETWEEN, LIKE e ORDER BY.',
        difficultyTarget: 'Básico',
        order: 1,
        exerciseIds: ['ex-seed-1', 'ex-seed-2']
      },
      {
        id: 'list-2',
        title: 'Lista 2 — Junções e Relacionamentos no TPC-H',
        description: 'Exploração de chaves estrangeiras, INNER JOINs, múltiplos JOINs e integridade referencial.',
        difficultyTarget: 'Intermediário',
        order: 2,
        exerciseIds: ['ex-seed-2', 'ex-seed-4']
      },
      {
        id: 'list-3',
        title: 'Lista 3 — Agregações, Estatísticas e Cláusula HAVING',
        description: 'GROUP BY, funções agregadas (SUM, AVG, COUNT, MIN, MAX) e filtros em conjuntos agregados com HAVING.',
        difficultyTarget: 'Intermediário',
        order: 3,
        exerciseIds: ['ex-seed-3', 'ex-seed-4']
      },
      {
        id: 'list-4',
        title: 'Lista 4 — Subconsultas, Condicionais e Álgebra Relacional',
        description: 'Subconsultas escalares, correlacionadas, operadores IN, EXISTS, NOT EXISTS e expressões CASE.',
        difficultyTarget: 'Avançado',
        order: 4,
        exerciseIds: ['ex-seed-5']
      },
      {
        id: 'list-5',
        title: 'Lista 5 — TPC-H Challenge & Consultas Analíticas',
        description: 'Consultas de alta complexidade estilo Data Warehouse, CTEs (WITH) e Window Functions.',
        difficultyTarget: 'Especialista',
        order: 5,
        exerciseIds: ['ex-seed-6']
      }
    ];
  }

  getAllExercises(filters?: {
    difficulty?: string;
    concept?: string;
    table?: string;
    validationStatus?: string;
    isPublished?: boolean;
    searchTerm?: string;
  }): GeneratedExerciseItem[] {
    let list = Array.from(this.exercises.values());

    if (filters) {
      if (filters.difficulty && filters.difficulty !== 'TODOS') {
        list = list.filter(e => e.difficulty === filters.difficulty);
      }
      if (filters.concept && filters.concept !== 'TODOS') {
        list = list.filter(e => e.concepts.some(c => c.toLowerCase() === filters.concept!.toLowerCase()));
      }
      if (filters.table && filters.table !== 'TODOS') {
        list = list.filter(e => e.tables.some(t => t.toUpperCase() === filters.table!.toUpperCase()));
      }
      if (filters.validationStatus && filters.validationStatus !== 'TODOS') {
        list = list.filter(e => e.validationStatus === filters.validationStatus);
      }
      if (filters.isPublished !== undefined) {
        list = list.filter(e => e.isPublished === filters.isPublished);
      }
      if (filters.searchTerm) {
        const term = filters.searchTerm.toLowerCase();
        list = list.filter(e =>
          e.title.toLowerCase().includes(term) ||
          e.statement.toLowerCase().includes(term) ||
          e.canonicalSql.toLowerCase().includes(term)
        );
      }
    }

    return list.sort((a, b) => new Date(b.generatedAt).getTime() - new Date(a.generatedAt).getTime());
  }

  getExerciseById(id: string): GeneratedExerciseItem | undefined {
    return this.exercises.get(id);
  }

  addExercises(items: GeneratedExerciseItem[]) {
    for (const item of items) {
      // Ensure originalSnapshot is captured if missing
      if (!item.originalSnapshot) {
        item.originalSnapshot = {
          title: item.title,
          statement: item.statement,
          canonicalSql: item.canonicalSql,
          difficulty: item.difficulty,
          concepts: [...item.concepts],
          tables: [...item.tables],
          explanation: item.explanation,
          validationStatus: item.validationStatus,
          validationMessage: item.validationMessage,
          executabilityStatus: item.executabilityStatus,
          instanceValidations: item.instanceValidations,
          capturedAt: item.generatedAt,
        };
      }
      if (!item.revisionHistory) {
        item.revisionHistory = [];
      }
      this.exercises.set(item.id, item);
    }
    this.saveToDisk();
  }

  async updateExercise(
    id: string,
    updates: Partial<GeneratedExerciseItem> & { revalidate?: boolean; revisionNote?: string }
  ): Promise<GeneratedExerciseItem | null> {
    const existing = this.exercises.get(id);
    if (!existing) return null;

    const { revalidate, revisionNote, originalSnapshot: _ignoreOriginal, revisionHistory: _ignoreHistory, ...cleanUpdates } = updates;

    // Preserve immutable originalSnapshot
    const preservedOriginal = existing.originalSnapshot || {
      title: existing.title,
      statement: existing.statement,
      canonicalSql: existing.canonicalSql,
      difficulty: existing.difficulty,
      concepts: [...existing.concepts],
      tables: [...existing.tables],
      explanation: existing.explanation,
      validationStatus: existing.validationStatus,
      validationMessage: existing.validationMessage,
      executabilityStatus: existing.executabilityStatus,
      instanceValidations: existing.instanceValidations,
      capturedAt: existing.generatedAt,
    };

    const sqlChanged =
      typeof cleanUpdates.canonicalSql === 'string' &&
      cleanUpdates.canonicalSql.trim() !== existing.canonicalSql.trim();

    // Revalidate canonical SQL across all 3 instances when SQL changed or revalidation requested
    if (sqlChanged || revalidate) {
      const targetSql = (cleanUpdates.canonicalSql ?? existing.canonicalSql).trim();
      cleanUpdates.canonicalSql = targetSql;
      const report = await validateCanonicalSqlAcrossInstances(targetSql);

      cleanUpdates.expectedColumns = report.primaryColumns;
      cleanUpdates.expectedRowCount = report.primaryRowCount;
      cleanUpdates.executionTimeMs = report.primaryExecutionTimeMs;
      cleanUpdates.executabilityStatus = report.executabilityStatus;
      cleanUpdates.instanceValidations = report.instanceValidations;
      cleanUpdates.validationMessage = report.validationMessage;

      if (report.hasAnyError) {
        cleanUpdates.validationStatus = 'INVALIDO';
        cleanUpdates.isPublished = false;
      } else if (sqlChanged && cleanUpdates.validationStatus === undefined) {
        cleanUpdates.validationStatus = 'NECESSITA_REVISAO';
      }
    }

    // Track which fields changed for scientific audit trail
    const trackedFields = [
      'title',
      'statement',
      'canonicalSql',
      'difficulty',
      'concepts',
      'tables',
      'explanation',
      'validationStatus',
      'isPublished',
    ] as const;

    const changedFields: string[] = [];
    for (const field of trackedFields) {
      if (cleanUpdates[field] !== undefined) {
        const prev = JSON.stringify(existing[field]);
        const next = JSON.stringify(cleanUpdates[field]);
        if (prev !== next) {
          changedFields.push(field);
        }
      }
    }

    const updated: GeneratedExerciseItem = {
      ...existing,
      ...cleanUpdates,
      originalSnapshot: preservedOriginal,
      revisionHistory: [...(existing.revisionHistory || [])],
    };

    if (changedFields.length > 0 || revalidate) {
      const record: ExerciseRevisionRecord = {
        revisedAt: new Date().toISOString(),
        changedFields: changedFields.length > 0 ? changedFields : ['revalidation'],
        previousStatus: existing.validationStatus,
        newStatus: updated.validationStatus,
        previousPublished: existing.isPublished,
        newPublished: updated.isPublished,
        ...(sqlChanged ? { previousCanonicalSql: existing.canonicalSql, newCanonicalSql: updated.canonicalSql } : {}),
        ...(revisionNote ? { note: revisionNote } : {}),
      };
      updated.revisionHistory!.push(record);
    }

    this.exercises.set(id, updated);
    this.saveToDisk();
    return updated;
  }

  deleteExercise(id: string): boolean {
    const deleted = this.exercises.delete(id);
    if (deleted) {
      this.saveToDisk();
    }
    return deleted;
  }

  getActivityLists(): ActivityList[] {
    return this.activityLists;
  }

  addExperimentLog(log: GenerationExperimentLog) {
    this.experimentLogs.unshift(log);
    this.saveToDisk();
  }

  getExperimentLogs(): GenerationExperimentLog[] {
    return this.experimentLogs;
  }

  recordSubmission(sub: StudentSubmission) {
    this.submissions.unshift(sub);
    this.saveToDisk();
  }

  getSubmissions(studentId?: string): StudentSubmission[] {
    if (studentId) {
      return this.submissions.filter(s => s.studentId === studentId);
    }
    return this.submissions;
  }

  getResearchMetrics(): ResearchMetrics {
    const all = Array.from(this.exercises.values());
    const totalExercises = all.length;
    const approvedExercises = all.filter(e => e.validationStatus === 'APROVADO').length;
    const needsReviewExercises = all.filter(e => e.validationStatus === 'NECESSITA_REVISAO').length;
    const invalidExercises = all.filter(e => e.validationStatus === 'INVALIDO').length;

    const difficultyDistribution: Record<string, number> = {};
    const conceptDistribution: Record<string, number> = {};
    const tableDistribution: Record<string, number> = {};

    for (const e of all) {
      difficultyDistribution[e.difficulty] = (difficultyDistribution[e.difficulty] || 0) + 1;
      for (const c of e.concepts) {
        conceptDistribution[c] = (conceptDistribution[c] || 0) + 1;
      }
      for (const t of e.tables) {
        tableDistribution[t] = (tableDistribution[t] || 0) + 1;
      }
    }

    const totalGenerations = this.experimentLogs.length;
    const totalProducedByLlm = this.experimentLogs.reduce((acc, l) => acc + l.producedCount, 0);
    const totalValidByLlm = this.experimentLogs.reduce((acc, l) => acc + l.validCount, 0);
    const averageLlmValidityRate = totalProducedByLlm > 0
      ? Math.round((totalValidByLlm / totalProducedByLlm) * 100)
      : 100;

    const totalSubmissions = this.submissions.length;
    const correctSubmissions = this.submissions.filter(s => s.passed).length;
    const successRatePercent = totalSubmissions > 0
      ? Math.round((correctSubmissions / totalSubmissions) * 100)
      : 0;

    const errorTypeDistribution: Record<string, number> = {};
    const submissionsPerDifficulty: Record<string, { total: number; passed: number }> = {
      'Básico': { total: 0, passed: 0 },
      'Intermediário': { total: 0, passed: 0 },
      'Avançado': { total: 0, passed: 0 },
      'Especialista': { total: 0, passed: 0 }
    };

    for (const s of this.submissions) {
      if (!s.passed) {
        errorTypeDistribution[s.status] = (errorTypeDistribution[s.status] || 0) + 1;
      }
      const ex = this.exercises.get(s.exerciseId);
      if (ex && submissionsPerDifficulty[ex.difficulty]) {
        submissionsPerDifficulty[ex.difficulty].total++;
        if (s.passed) {
          submissionsPerDifficulty[ex.difficulty].passed++;
        }
      }
    }

    return {
      totalExercises,
      approvedExercises,
      needsReviewExercises,
      invalidExercises,
      difficultyDistribution,
      conceptDistribution,
      tableDistribution,
      totalGenerations,
      averageLlmValidityRate,
      totalSubmissions,
      correctSubmissions,
      successRatePercent,
      errorTypeDistribution,
      submissionsPerDifficulty
    };
  }
}

export const exerciseRepository = new ExerciseRepository();
