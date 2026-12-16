import express from 'express';
import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { tpchEngine, TPCH_DATASET_NOTICE } from './server/tpchEngine';
import { OFFICIAL_TPCH_QUERIES } from './server/officialQueries';
import { sqlEvaluator } from './server/evaluator';
import { batchExerciseGenerator, validateCanonicalSqlAcrossInstances } from './server/generator';
import { exerciseRepository } from './server/repository';
import { comparativeExperimentService } from './server/comparativeExperiment';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '10mb' }));

// Initialize TPC-H in-memory databases, persistent repository, and comparative lab
await tpchEngine.init();
await exerciseRepository.init();
comparativeExperimentService.init();

// --- API ROUTES ---

// TPC-H Instances (includes synthetic dataset notice & per-instance differences)
app.get('/api/tpch/instances', (_req, res) => {
  res.json({
    datasetNotice: TPCH_DATASET_NOTICE,
    instances: tpchEngine.getInstances(),
  });
});

// TPC-H Schema
app.get('/api/tpch/schema', (_req, res) => {
  res.json({ schema: tpchEngine.getSchema() });
});

// TPC-H Table Sample Data
app.get('/api/tpch/sample/:tableName', async (req, res) => {
  const instanceId = (req.query.instanceId as string) || 'inst-1';
  const sample = await tpchEngine.getTableSample(req.params.tableName, instanceId);
  res.json(sample);
});

// Execute SQL in Read-Only Isolated Mode (Interactive Playground / Testing)
app.post('/api/tpch/execute', async (req, res) => {
  const { sql, instanceId = 'inst-1' } = req.body;
  if (!sql || typeof sql !== 'string') {
    return res.status(400).json({ error: 'Consulta SQL obrigatória.' });
  }

  const result = await tpchEngine.executeQuery(sql, instanceId);
  res.json(result);
});

// Official 22 TPC-H Queries Catalog
app.get('/api/tpch/official-queries', (_req, res) => {
  res.json({ queries: OFFICIAL_TPCH_QUERIES });
});

// Get Exercises
app.get('/api/exercises', (req, res) => {
  const filters: any = {};
  if (req.query.difficulty) filters.difficulty = req.query.difficulty as string;
  if (req.query.concept) filters.concept = req.query.concept as string;
  if (req.query.table) filters.table = req.query.table as string;
  if (req.query.validationStatus) filters.validationStatus = req.query.validationStatus as string;
  if (req.query.isPublished !== undefined) filters.isPublished = req.query.isPublished === 'true';
  if (req.query.searchTerm) filters.searchTerm = req.query.searchTerm as string;

  const exercises = exerciseRepository.getAllExercises(filters);
  res.json({ exercises });
});

// Get Exercise by ID
app.get('/api/exercises/:id', (req, res) => {
  const exercise = exerciseRepository.getExerciseById(req.params.id);
  if (!exercise) {
    return res.status(404).json({ error: 'Exercício não encontrado.' });
  }
  res.json({ exercise });
});

// Create Manual Exercise (validated across all 3 TPC-H instances)
app.post('/api/exercises', async (req, res) => {
  const body = req.body;
  if (!body.title || !body.statement || !body.canonicalSql) {
    return res.status(400).json({ error: 'Título, enunciado e consulta-gabarito são obrigatórios.' });
  }

  const report = await validateCanonicalSqlAcrossInstances(body.canonicalSql);
  const validationStatus: 'INVALIDO' | 'NECESSITA_REVISAO' | 'APROVADO' = report.hasAnyError
    ? 'INVALIDO'
    : body.isPublished === false
      ? 'NECESSITA_REVISAO'
      : 'APROVADO';

  const generatedAt = new Date().toISOString();
  const newEx = {
    id: `ex-manual-${Date.now()}`,
    title: body.title,
    statement: body.statement,
    canonicalSql: body.canonicalSql.trim(),
    difficulty: body.difficulty || 'Intermediário',
    concepts: body.concepts || ['SQL'],
    tables: body.tables || ['CUSTOMER'],
    explanation: body.explanation || '',
    validationStatus,
    validationMessage: report.validationMessage,
    executabilityStatus: report.executabilityStatus,
    instanceValidations: report.instanceValidations,
    expectedRowCount: report.primaryRowCount,
    expectedColumns: report.primaryColumns,
    executionTimeMs: report.primaryExecutionTimeMs,
    llmModel: 'Professor (Manual)',
    promptVersion: 'manual',
    generatedAt,
    isPublished: validationStatus === 'APROVADO',
    source: 'MANUAL' as const,
    revisionHistory: [],
  };

  exerciseRepository.addExercises([newEx]);
  res.json({ exercise: exerciseRepository.getExerciseById(newEx.id) });
});

// Update Exercise (Curated by Professor — revalidates across 3 instances & logs revisionHistory)
app.put('/api/exercises/:id', async (req, res) => {
  const updated = await exerciseRepository.updateExercise(req.params.id, req.body);
  if (!updated) {
    return res.status(404).json({ error: 'Exercício não encontrado.' });
  }
  res.json({ exercise: updated });
});

// Delete Exercise
app.delete('/api/exercises/:id', (req, res) => {
  const ok = exerciseRepository.deleteExercise(req.params.id);
  res.json({ success: ok });
});

// Batch Generation via LLM (offline batch with 3-instance validation, pending human approval)
app.post('/api/exercises/generate-batch', async (req, res) => {
  try {
    const { quantity = 3, difficulty, concepts, tableCountTarget, temperature, customDirective, model } = req.body;
    const batchResult = await batchExerciseGenerator.generateBatch({
      quantity: Number(quantity),
      difficulty,
      concepts,
      tableCountTarget,
      temperature: temperature !== undefined ? Number(temperature) : 0.7,
      customDirective,
      model,
    });

    exerciseRepository.addExercises(batchResult.exercises);
    exerciseRepository.addExperimentLog(batchResult.experimentLog);

    res.json(batchResult);
  } catch (err: any) {
    console.error('Batch generation failed:', err);
    res.status(500).json({ error: err?.message || 'Falha na geração dos exercícios via LLM.' });
  }
});

// Deterministic Evaluation of Student Submission (100% deterministic, zero LLM calls)
app.post('/api/exercises/evaluate', async (req, res) => {
  const { studentSql, canonicalSql, options = {} } = req.body;
  if (!studentSql || !canonicalSql) {
    return res.status(400).json({ error: 'studentSql e canonicalSql são obrigatórios para avaliação.' });
  }

  const evalResult = await sqlEvaluator.evaluate(studentSql, canonicalSql, options);
  res.json(evalResult);
});

// Record Student Submission
app.post('/api/submissions', (req, res) => {
  const sub = {
    id: `sub-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    studentId: req.body.studentId || 'estudante-demo',
    exerciseId: req.body.exerciseId,
    exerciseTitle: req.body.exerciseTitle || 'Exercício TPC-H',
    sql: req.body.sql,
    passed: Boolean(req.body.passed),
    status: req.body.status || 'CORRECT',
    feedbackMessage: req.body.feedbackMessage || '',
    executionTimeMs: req.body.executionTimeMs || 0,
    submittedAt: new Date().toISOString(),
    ...(req.body.instanceId ? { instanceId: req.body.instanceId } : {}),
    ...(Array.isArray(req.body.instanceBreakdown) ? { instanceBreakdown: req.body.instanceBreakdown } : {}),
  };

  exerciseRepository.recordSubmission(sub);
  res.json({ submission: sub });
});

// Get Submissions
app.get('/api/submissions', (req, res) => {
  const studentId = req.query.studentId as string;
  const submissions = exerciseRepository.getSubmissions(studentId);
  res.json({ submissions });
});

// Activity Lists
app.get('/api/activity-lists', (_req, res) => {
  res.json({ activityLists: exerciseRepository.getActivityLists() });
});

// Experimental Generation Logs
app.get('/api/experiments', (_req, res) => {
  res.json({ logs: exerciseRepository.getExperimentLogs() });
});

// Academic Research Metrics
app.get('/api/metrics', (_req, res) => {
  res.json({ metrics: exerciseRepository.getResearchMetrics() });
});

// Complete Scientific JSON Export (exercises, generation logs, submissions, comparative experiments, TPC-H metadata)
app.get('/api/export/all', (_req, res) => {
  const exercises = exerciseRepository.getAllExercises();
  const exerciseMap = new Map(exercises.map((e) => [e.id, e]));
  const enrichedSubmissions = exerciseRepository.getSubmissions().map((sub) => {
    const ex = exerciseMap.get(sub.exerciseId);
    return {
      ...sub,
      difficulty: ex?.difficulty,
      concepts: ex?.concepts,
      statement: ex?.statement,
      canonicalSql: ex?.canonicalSql,
    };
  });

  const comparativeTestCases = comparativeExperimentService.getTestCases();
  const comparativeResults = comparativeExperimentService.getResults();

  res.json({
    exportTimestamp: new Date().toISOString(),
    benchmark: 'TPC-H SQL EduLab Scientific Export',
    datasetNotice: TPCH_DATASET_NOTICE,
    instances: tpchEngine.getInstances(),
    metrics: exerciseRepository.getResearchMetrics(),
    exercises,
    generationLogs: exerciseRepository.getExperimentLogs(),
    submissions: enrichedSubmissions,
    comparativeExperiment: {
      summary: comparativeExperimentService.getSummaryMetrics(),
      dataset: comparativeTestCases.map((tc) => ({
        testCase: tc,
        evaluation: comparativeResults[tc.id] || null,
      })),
    },
  });
});

// --- COMPARATIVE EXPERIMENT ROUTES (LLM vs Execution-Based) ---

app.get('/api/comparative/state', (_req, res) => {
  res.json({
    testCases: comparativeExperimentService.getTestCases(),
    results: comparativeExperimentService.getResults(),
    summary: comparativeExperimentService.getSummaryMetrics(),
  });
});

app.post('/api/comparative/cases', (req, res) => {
  try {
    const {
      exerciseId,
      exerciseTitle,
      statement,
      canonicalSql,
      difficulty,
      concepts,
      label,
      category,
      studentSql,
      groundTruth,
      groundTruthJustification,
    } = req.body;
    if (!label || !studentSql || (!exerciseId && (!statement || !canonicalSql))) {
      return res.status(400).json({ error: 'label, studentSql e exerciseId (ou statement + canonicalSql) são obrigatórios.' });
    }
    const testCase = comparativeExperimentService.addTestCase({
      exerciseId,
      exerciseTitle,
      statement,
      canonicalSql,
      difficulty,
      concepts,
      label,
      category: category || 'ERRO_SEMANTICO',
      studentSql,
      groundTruth: Boolean(groundTruth),
      groundTruthJustification: groundTruthJustification || '',
    });
    res.json({
      testCase,
      summary: comparativeExperimentService.getSummaryMetrics(),
    });
  } catch (err: any) {
    res.status(400).json({ error: err?.message || 'Erro ao cadastrar caso de teste.' });
  }
});

// Batch JSON Import of Comparative Test Cases
app.post('/api/comparative/cases/import', (req, res) => {
  try {
    const { payload, mode = 'append' } = req.body || {};
    const targetPayload = payload !== undefined ? payload : req.body;
    const importMode = mode === 'replace' ? 'replace' : 'append';
    const report = comparativeExperimentService.importTestCases(targetPayload, importMode);
    res.json({
      ...report,
      allTestCases: comparativeExperimentService.getTestCases(),
      results: comparativeExperimentService.getResults(),
      summary: comparativeExperimentService.getSummaryMetrics(),
    });
  } catch (err: any) {
    res.status(400).json({ error: err?.message || 'Erro na importação em lote JSON.' });
  }
});

// Independent Manual Update of Ground Truth / Metadata on a Comparative Test Case
app.patch('/api/comparative/cases/:id', (req, res) => {
  try {
    const updated = comparativeExperimentService.updateTestCase(req.params.id, req.body || {});
    res.json({
      testCase: updated,
      result: comparativeExperimentService.getResults()[updated.id] || null,
      summary: comparativeExperimentService.getSummaryMetrics(),
    });
  } catch (err: any) {
    res.status(400).json({ error: err?.message || 'Erro ao atualizar caso de teste.' });
  }
});

app.delete('/api/comparative/cases/:id', (req, res) => {
  const deleted = comparativeExperimentService.deleteTestCase(req.params.id);
  res.json({
    success: deleted,
    summary: comparativeExperimentService.getSummaryMetrics(),
  });
});

app.post('/api/comparative/reset', (_req, res) => {
  comparativeExperimentService.resetSeedCases();
  res.json({
    testCases: comparativeExperimentService.getTestCases(),
    results: comparativeExperimentService.getResults(),
    summary: comparativeExperimentService.getSummaryMetrics(),
  });
});

app.post('/api/comparative/run/:caseId', async (req, res) => {
  try {
    const { executionMode, model, temperature, repetitions, promptStrategy } = req.body || {};
    const result = await comparativeExperimentService.runComparativeCase(req.params.caseId, {
      executionMode,
      model,
      temperature,
      repetitions,
      promptStrategy,
    });
    res.json({
      result,
      summary: comparativeExperimentService.getSummaryMetrics(),
    });
  } catch (err: any) {
    console.error('Erro ao executar experimento comparativo:', err);
    res.status(500).json({ error: err?.message || 'Falha na execução do caso comparativo.' });
  }
});

app.post('/api/comparative/rubric/:caseId', (req, res) => {
  try {
    const { deterministic, llm, notes = '' } = req.body || {};
    if (!deterministic || !llm) {
      return res.status(400).json({ error: 'As pontuações de rubrica (deterministic e llm) são obrigatórias.' });
    }
    const result = comparativeExperimentService.saveRubric(req.params.caseId, {
      deterministic,
      llm,
      notes,
    });
    res.json({
      result,
      summary: comparativeExperimentService.getSummaryMetrics(),
    });
  } catch (err: any) {
    res.status(400).json({ error: err?.message || 'Falha ao salvar avaliação de feedback.' });
  }
});

// Setup Vite middleware for development or serve dist in production
if (process.env.NODE_ENV !== 'production') {
  const { createServer } = await import('vite');
  const vite = await createServer({
    server: { middlewareMode: true },
    appType: 'spa',
  });
  app.use(vite.middlewares);
} else {
  app.use(express.static(path.resolve(__dirname, 'dist')));
  app.get('*', (_req, res) => {
    res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
  });
}

app.listen(PORT, '0.0.0.0', () => {
  console.log(`TPC-H SQL EduLab server running on http://0.0.0.0:${PORT}`);
});
