export type UserRole = 'STUDENT' | 'PROFESSOR';

export interface ColumnMeta {
  name: string;
  type: string;
  isPk?: boolean;
  isFk?: boolean;
  fkTarget?: string;
  description?: string;
}

export interface TableMeta {
  name: string;
  description: string;
  columns: ColumnMeta[];
  primaryKey: string[];
  foreignKeys: { column: string; refTable: string; refColumn: string }[];
  rowCount?: number;
}

export interface TpchInstanceInfo {
  id: string;
  name: string;
  description: string;
  seed: number;
  isSynthetic: boolean;
  dataOrigin: string;
  differencesSummary: string;
  edgeCases: string[];
  rowCounts: Record<string, number>;
}

export interface TokenUsage {
  promptTokens?: number;
  candidatesTokens?: number;
  totalTokens?: number;
}

export type ExerciseExecutabilityStatus =
  | 'EXECUTAVEL_COM_DADOS'
  | 'EXECUTAVEL_VAZIO_PARCIAL'
  | 'EXECUTAVEL_VAZIO_TOTAL'
  | 'ERRO_EXECUCAO';

export interface ExerciseInstanceValidation {
  instanceId: string;
  instanceName: string;
  executable: boolean;
  rowCount: number;
  columns: string[];
  executionTimeMs: number;
  isEmpty: boolean;
  error?: string;
}

export interface ExerciseOriginalSnapshot {
  title: string;
  statement: string;
  canonicalSql: string;
  difficulty: 'Básico' | 'Intermediário' | 'Avançado' | 'Especialista';
  concepts: string[];
  tables: string[];
  explanation: string;
  validationStatus: 'APROVADO' | 'NECESSITA_REVISAO' | 'INVALIDO' | 'REJEITADO';
  validationMessage?: string;
  executabilityStatus?: ExerciseExecutabilityStatus;
  instanceValidations?: ExerciseInstanceValidation[];
  capturedAt: string;
}

export interface ExerciseRevisionRecord {
  revisedAt: string;
  changedFields: string[];
  previousStatus: ExerciseItem['validationStatus'];
  newStatus: ExerciseItem['validationStatus'];
  previousPublished: boolean;
  newPublished: boolean;
  previousCanonicalSql?: string;
  newCanonicalSql?: string;
  note?: string;
}

export interface ExerciseItem {
  id: string;
  title: string;
  statement: string;
  canonicalSql: string;
  difficulty: 'Básico' | 'Intermediário' | 'Avançado' | 'Especialista';
  concepts: string[];
  tables: string[];
  explanation: string;
  validationStatus: 'APROVADO' | 'NECESSITA_REVISAO' | 'INVALIDO' | 'REJEITADO';
  validationMessage?: string;
  executabilityStatus?: ExerciseExecutabilityStatus;
  instanceValidations?: ExerciseInstanceValidation[];
  expectedRowCount?: number;
  expectedColumns?: string[];
  executionTimeMs?: number;
  llmModel: string;
  promptVersion: string;
  generatedAt: string;
  isPublished: boolean;
  source: 'LLM_BATCH' | 'MANUAL' | 'TPCH_OFFICIAL';
  batchId?: string;
  originalSnapshot?: ExerciseOriginalSnapshot;
  revisionHistory?: ExerciseRevisionRecord[];
}

export interface QueryExecutionResult {
  columns: string[];
  values: any[][];
  rowCount: number;
  executionTimeMs: number;
  error?: string;
  timedOut?: boolean;
  truncated?: boolean;
}

export interface InstanceComparisonResult {
  instanceId: string;
  instanceName: string;
  passed: boolean;
  status?: EvaluationResult['status'];
  reason?: string;
  studentRows: number;
  canonicalRows: number;
  studentCols: number;
  canonicalCols: number;
  executionTimeMs: number;
}

export interface EvaluationResult {
  passed: boolean;
  status:
    | 'CORRECT'
    | 'WRONG_COLUMNS'
    | 'WRONG_ROWS'
    | 'WRONG_ORDER'
    | 'WRONG_VALUES'
    | 'SYNTAX_ERROR'
    | 'SECURITY_VIOLATION'
    | 'TIMEOUT'
    | 'FALSE_POSITIVE_MULTI_INSTANCE';
  feedbackTitle: string;
  feedbackMessage: string;
  executionTimeMs: number;
  orderEnforced: boolean;
  studentResult?: {
    columns: string[];
    sampleValues: any[][];
    rowCount: number;
  };
  canonicalResult?: {
    columns: string[];
    sampleValues: any[][];
    rowCount: number;
  };
  diffDetails?: {
    rowIndex?: number;
    colIndex?: number;
    colName?: string;
    expectedVal?: any;
    receivedVal?: any;
    description: string;
  };
  instanceBreakdown: InstanceComparisonResult[];
}

export interface OfficialTpchQuery {
  number: number;
  id: string;
  name: string;
  businessQuestion: string;
  sql: string;
  tables: string[];
  concepts: string[];
  complexity: 'Básico' | 'Intermediário' | 'Avançado' | 'Especialista';
  benchmarkSignificance: string;
}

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

export interface GenerationExperimentLog {
  id: string;
  timestamp: string;
  model: string;
  temperature: number;
  promptVersion: string;
  systemPrompt: string;
  userPrompt: string;
  requestedCount: number;
  producedCount: number;
  validCount: number;
  needsReviewCount: number;
  invalidCount: number;
  emptyResultCount?: number;
  approvalRatePercent: number;
  durationMs: number;
  exerciseIds: string[];
  tokenUsage?: TokenUsage;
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

export type TestCaseCategory =
  | 'CORRETA_EXATA'
  | 'CORRETA_ALTERNATIVA'
  | 'FALSO_POSITIVO_INST1'
  | 'ERRO_SEMANTICO'
  | 'ERRO_ORDENACAO'
  | 'ERRO_COLUNAS'
  | 'ERRO_SINTAXE';

export type LlmPromptStrategy = 'ZERO_SHOT_NO_REF' | 'WITH_REFERENCE_SQL';

export type ComparativeExecutionMode = 'DETERMINISTIC_ONLY' | 'LLM_ONLY' | 'BOTH';

export type LlmVerdictLabel = 'CORRECT' | 'INCORRECT' | 'INDETERMINATE';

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
    instanceBreakdown: InstanceComparisonResult[];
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
  llmIndeterminateCases?: number;
  execSingleStats: MethodClassificationStats;
  execMultiStats: MethodClassificationStats;
  llmStats: MethodClassificationStats;
  rubricAverages: {
    evaluatedCount: number;
    deterministic: FeedbackRubricScore & { overall: number };
    llm: FeedbackRubricScore & { overall: number };
  };
}
