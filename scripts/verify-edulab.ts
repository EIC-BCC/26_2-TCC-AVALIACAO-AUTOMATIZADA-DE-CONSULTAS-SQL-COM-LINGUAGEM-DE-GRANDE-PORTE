/**
 * Isolated Automated Verification Suite for TPC-H SQL EduLab
 *
 * Uses temporary files in os.tmpdir() and NEVER writes to data/edulab-repository.json
 * or data/comparative-experiments.json, keeping dev tests strictly separated from
 * definitive TCC datasets.
 */

import fs from 'fs';
import os from 'os';
import path from 'path';
import { tpchEngine, TPCH_SCHEMA, TPCH_DATASET_NOTICE } from '../server/tpchEngine';
import { OFFICIAL_TPCH_QUERIES } from '../server/officialQueries';
import { sqlEvaluator } from '../server/evaluator';
import { validateCanonicalSqlAcrossInstances, GeneratedExerciseItem, GenerationExperimentLog } from '../server/generator';
import { ExerciseRepository } from '../server/repository';
import { ComparativeExperimentService } from '../server/comparativeExperiment';

interface TestResult {
  group: string;
  name: string;
  passed: boolean;
  detail?: string;
}

const results: TestResult[] = [];

function assertTest(group: string, name: string, condition: boolean, detail?: string) {
  results.push({ group, name, passed: condition, detail });
  const icon = condition ? 'PASS' : 'FAIL';
  console.log(`[${icon}] (${group}) ${name}${detail ? ` — ${detail}` : ''}`);
}

async function run() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'edulab-verify-'));
  const tmpRepoFile = path.join(tmpDir, 'repo.json');
  const tmpCompFile = path.join(tmpDir, 'comparative.json');

  try {
    console.log('=== Inicializando TPC-H SQL EduLab (Testes Isolados) ===\n');
    await tpchEngine.init();

    // =========================================================================
    // 1. ESQUEMA E INSTÂNCIAS TPC-H
    // =========================================================================
    const instances = tpchEngine.getInstances();
    assertTest(
      'Schema/Instâncias',
      '8 tabelas e 61 colunas definidas no esquema TPC-H',
      TPCH_SCHEMA.length === 8 && TPCH_SCHEMA.reduce((acc, t) => acc + t.columns.length, 0) === 61,
      `${TPCH_SCHEMA.length} tabelas, ${TPCH_SCHEMA.reduce((acc, t) => acc + t.columns.length, 0)} colunas`
    );

    const supplierCols = TPCH_SCHEMA.find((t) => t.name === 'SUPPLIER')?.columns.map((c) => c.name) || [];
    const customerCols = TPCH_SCHEMA.find((t) => t.name === 'CUSTOMER')?.columns.map((c) => c.name) || [];
    assertTest(
      'Schema/Instâncias',
      'Colunas s_nationkey e c_nationkey corrigidas conforme padrão TPC-H',
      supplierCols.includes('s_nationkey') &&
        !supplierCols.includes('n_nationkey') &&
        customerCols.includes('c_nationkey') &&
        !customerCols.includes('n_nationkey')
    );

    assertTest(
      'Schema/Instâncias',
      '3 instâncias preservadas com sementes 101, 202 e 303 e aviso de dados sintéticos',
      instances.length === 3 &&
        instances.map((i) => i.seed).join(',') === '101,202,303' &&
        instances.every((i) => i.isSynthetic && i.differencesSummary.length > 0) &&
        TPCH_DATASET_NOTICE.includes('sintéticos')
    );

    for (const inst of instances) {
      // Check orphan customers (no orders)
      const orphanRes = await tpchEngine.executeQuery(
        'SELECT COUNT(*) AS cnt FROM CUSTOMER c LEFT JOIN ORDERS o ON c.c_custkey = o.o_custkey WHERE o.o_orderkey IS NULL',
        inst.id
      );
      const orphanCount = Number(orphanRes.values[0]?.[0] ?? 0);
      assertTest(
        'Schema/Instâncias',
        `Clientes sem pedidos presentes em ${inst.id}`,
        !orphanRes.error && orphanCount > 0,
        `${orphanCount} clientes sem pedidos`
      );
    }

    // Check NULLs, boundary values, and ties across instances
    const nullCustInst2 = await tpchEngine.executeQuery('SELECT COUNT(*) FROM CUSTOMER WHERE c_comment IS NULL', 'inst-2');
    const nullLineInst3 = await tpchEngine.executeQuery('SELECT COUNT(*) FROM LINEITEM WHERE l_comment IS NULL', 'inst-3');
    const tieSupInst2 = await tpchEngine.executeQuery('SELECT COUNT(*) FROM SUPPLIER WHERE s_acctbal = 2500.0', 'inst-2');
    const tiePartInst3 = await tpchEngine.executeQuery('SELECT COUNT(*) FROM PART WHERE p_retailprice = 1500.0', 'inst-3');
    const negBalInst1 = await tpchEngine.executeQuery('SELECT COUNT(*) FROM CUSTOMER WHERE c_acctbal < 0', 'inst-1');
    const zeroBalInst3 = await tpchEngine.executeQuery('SELECT COUNT(*) FROM CUSTOMER WHERE c_acctbal = 0', 'inst-3');

    assertTest(
      'Schema/Instâncias',
      'Casos de borda (NULLs, valores de fronteira e empates) presentes nas instâncias',
      Number(nullCustInst2.values[0]?.[0]) >= 1 &&
        Number(nullLineInst3.values[0]?.[0]) >= 1 &&
        Number(tieSupInst2.values[0]?.[0]) >= 2 &&
        Number(tiePartInst3.values[0]?.[0]) >= 2 &&
        Number(negBalInst1.values[0]?.[0]) >= 1 &&
        Number(zeroBalInst3.values[0]?.[0]) >= 1,
      `NULL c_comment(i2)=${nullCustInst2.values[0]?.[0]}, NULL l_comment(i3)=${nullLineInst3.values[0]?.[0]}, ties sup(i2)=${tieSupInst2.values[0]?.[0]}, ties part(i3)=${tiePartInst3.values[0]?.[0]}`
    );

    // =========================================================================
    // 2. EXECUTABILIDADE DAS 22 CONSULTAS OFICIAIS TPC-H NAS 3 INSTÂNCIAS
    // =========================================================================
    let officialErrors = 0;
    const officialSummary: Record<string, { rowsPerInstance: number[]; errors: string[] }> = {};
    for (const q of OFFICIAL_TPCH_QUERIES) {
      const rowsPerInstance: number[] = [];
      const errs: string[] = [];
      for (const inst of instances) {
        const res = await tpchEngine.executeQuery(q.sql, inst.id);
        if (res.error) {
          officialErrors++;
          errs.push(`${inst.id}: ${res.error}`);
          rowsPerInstance.push(-1);
        } else {
          rowsPerInstance.push(res.rowCount);
        }
      }
      officialSummary[`Q${q.number}`] = { rowsPerInstance, errors: errs };
    }

    const withDataAtLeastOne = Object.values(officialSummary).filter((s) => s.rowsPerInstance.some((r) => r > 0)).length;
    const withDataAllThree = Object.values(officialSummary).filter((s) => s.rowsPerInstance.every((r) => r > 0)).length;
    assertTest(
      'TPC-H 22 Oficiais',
      'Todas as 22 consultas oficiais executam sem erros SQL nas 3 instâncias (66/66)',
      OFFICIAL_TPCH_QUERIES.length === 22 && officialErrors === 0,
      `0 erros; ${withDataAtLeastOne}/22 com linhas em >=1 instância; ${withDataAllThree}/22 com linhas em todas as 3`
    );

    if (officialErrors > 0) {
      for (const [qName, info] of Object.entries(officialSummary)) {
        if (info.errors.length > 0) {
          console.log(`   -> Erro em ${qName}: ${info.errors.join(' | ')}`);
        }
      }
    }

    // =========================================================================
    // 3. AVALIADOR DETERMINÍSTICO
    // =========================================================================

    // 3.1 Exact and equivalent alternative queries
    const canonJoin = `
      SELECT n.n_name, COUNT(c.c_custkey) AS total_clientes
      FROM NATION n
      INNER JOIN CUSTOMER c ON n.n_nationkey = c.c_nationkey
      GROUP BY n.n_name
    `;
    const altCte = `
      WITH clientes_por_nacao AS (
        SELECT c_nationkey, COUNT(*) AS qtd
        FROM CUSTOMER
        GROUP BY c_nationkey
      )
      SELECT na.n_name, cp.qtd AS clientes
      FROM NATION na, clientes_por_nacao cp
      WHERE na.n_nationkey = cp.c_nationkey
    `;
    const evalExact = await sqlEvaluator.evaluate(canonJoin, canonJoin, { activeInstanceId: 'inst-1', checkAllInstances: true });
    assertTest('Avaliador', 'Consulta idêntica ao gabarito -> CORRECT', evalExact.passed && evalExact.status === 'CORRECT');

    const evalAlt = await sqlEvaluator.evaluate(altCte, canonJoin, { activeInstanceId: 'inst-1', checkAllInstances: true });
    assertTest('Avaliador', 'Consulta equivalente (CTE + JOIN implícito + alias diferente) -> CORRECT', evalAlt.passed && evalAlt.status === 'CORRECT');

    // 3.2 Structural errors
    const evalWrongCols = await sqlEvaluator.evaluate('SELECT n_nationkey FROM NATION', 'SELECT n_nationkey, n_name FROM NATION');
    assertTest('Avaliador', 'Colunas incompatíveis -> WRONG_COLUMNS', !evalWrongCols.passed && evalWrongCols.status === 'WRONG_COLUMNS');

    const evalWrongRows = await sqlEvaluator.evaluate('SELECT n_nationkey FROM NATION LIMIT 3', 'SELECT n_nationkey FROM NATION LIMIT 5');
    assertTest('Avaliador', 'Quantidade de linhas divergente -> WRONG_ROWS', !evalWrongRows.passed && evalWrongRows.status === 'WRONG_ROWS');

    const evalWrongVals = await sqlEvaluator.evaluate("SELECT 'BRASIL' AS nome", "SELECT 'ARGENTINA' AS nome");
    assertTest('Avaliador', 'Valores divergentes -> WRONG_VALUES', !evalWrongVals.passed && evalWrongVals.status === 'WRONG_VALUES');

    const evalSyntax = await sqlEvaluator.evaluate('SELECT * FROMM NATION', 'SELECT * FROM NATION');
    assertTest('Avaliador', 'Erro de sintaxe -> SYNTAX_ERROR', !evalSyntax.passed && evalSyntax.status === 'SYNTAX_ERROR');

    // 3.3 SQL Comments & Security
    const evalLineComment = await sqlEvaluator.evaluate(
      '-- Comentario de linha no inicio\nSELECT r_regionkey, r_name FROM REGION',
      'SELECT r_regionkey, r_name FROM REGION'
    );
    assertTest('Avaliador', 'Consulta iniciada por comentário -- aceita', evalLineComment.passed && evalLineComment.status === 'CORRECT');

    const evalBlockComment = await sqlEvaluator.evaluate(
      '/* Bloco inicial com palavra DROP dentro do comentario */\nSELECT r_regionkey, r_name FROM REGION',
      'SELECT r_regionkey, r_name FROM REGION'
    );
    assertTest('Avaliador', 'Consulta iniciada por comentário /* */ aceita', evalBlockComment.passed && evalBlockComment.status === 'CORRECT');

    const evalKeywordInString = await sqlEvaluator.evaluate(
      "SELECT COUNT(*) FROM CUSTOMER WHERE c_name NOT LIKE '%DELETE%' AND c_name NOT LIKE '%DROP%'",
      'SELECT COUNT(*) FROM CUSTOMER'
    );
    assertTest('Avaliador', 'Palavras-chave DML dentro de string literal aceitas', evalKeywordInString.passed && evalKeywordInString.status === 'CORRECT');

    const evalMultiStmt = await sqlEvaluator.evaluate('SELECT 1; SELECT 2', 'SELECT 1');
    assertTest('Avaliador', 'Múltiplas instruções SQL bloqueadas -> SECURITY_VIOLATION', !evalMultiStmt.passed && evalMultiStmt.status === 'SECURITY_VIOLATION');

    const evalDml = await sqlEvaluator.evaluate('DELETE FROM CUSTOMER WHERE c_custkey = 1', 'SELECT 1');
    assertTest('Avaliador', 'Comando DML bloqueado -> SECURITY_VIOLATION', !evalDml.passed && evalDml.status === 'SECURITY_VIOLATION');

    // 3.4 Empty string vs numeric 0, NULLs, numeric tolerance, duplicates
    const evalEmptyVsZero = await sqlEvaluator.evaluate("SELECT '' AS v", 'SELECT 0 AS v');
    assertTest('Avaliador', 'String vazia "" NÃO é igual ao número 0', !evalEmptyVsZero.passed && evalEmptyVsZero.status === 'WRONG_VALUES');

    const evalSpaceVsZero = await sqlEvaluator.evaluate("SELECT '   ' AS v", 'SELECT 0 AS v');
    assertTest('Avaliador', 'String de espaços "   " NÃO é igual ao número 0', !evalSpaceVsZero.passed && evalSpaceVsZero.status === 'WRONG_VALUES');

    const evalNullEqNull = await sqlEvaluator.evaluate('SELECT NULL AS v', 'SELECT NULL AS v');
    const evalNullVsZero = await sqlEvaluator.evaluate('SELECT NULL AS v', 'SELECT 0 AS v');
    const evalNullVsEmpty = await sqlEvaluator.evaluate('SELECT NULL AS v', "SELECT '' AS v");
    assertTest(
      'Avaliador',
      'Regras de NULL (NULL==NULL, NULL!=0, NULL!="")',
      evalNullEqNull.passed && !evalNullVsZero.passed && !evalNullVsEmpty.passed
    );

    const evalTolPass = await sqlEvaluator.evaluate('SELECT 10.005 AS v', 'SELECT 10.00 AS v');
    const evalTolFail = await sqlEvaluator.evaluate('SELECT 10.02 AS v', 'SELECT 10.00 AS v');
    assertTest(
      'Avaliador',
      'Tolerância numérica (|a-b| <= 0.01 aceito; 0.02 rejeitado)',
      evalTolPass.passed && !evalTolFail.passed
    );

    const evalDupMismatch = await sqlEvaluator.evaluate(
      'SELECT 1 AS x UNION ALL SELECT 1 UNION ALL SELECT 2',
      'SELECT 1 AS x UNION ALL SELECT 2 UNION ALL SELECT 2'
    );
    const evalDupReordered = await sqlEvaluator.evaluate(
      'SELECT 1 AS x UNION ALL SELECT 2 UNION ALL SELECT 1',
      'SELECT 1 AS x UNION ALL SELECT 1 UNION ALL SELECT 2'
    );
    assertTest(
      'Avaliador',
      'Multiplicidade de duplicatas (multiconjunto sem ORDER BY)',
      !evalDupMismatch.passed && evalDupMismatch.status === 'WRONG_VALUES' && evalDupReordered.passed
    );

    // 3.5 Parenthesis-aware ORDER BY (subquery & window function) + Ties
    const canonSubqueryOrder = `
      SELECT r_regionkey, r_name FROM (
        SELECT r_regionkey, r_name FROM REGION ORDER BY r_regionkey DESC LIMIT 5
      )
    `;
    const studentSubqueryDiffOuterOrder = 'SELECT r_regionkey, r_name FROM REGION ORDER BY r_regionkey ASC';
    const evalSubOrder = await sqlEvaluator.evaluate(studentSubqueryDiffOuterOrder, canonSubqueryOrder, {
      activeInstanceId: 'inst-1',
      checkAllInstances: false,
    });
    assertTest(
      'Avaliador',
      'ORDER BY interno em subconsulta NÃO exige ordenação externa',
      evalSubOrder.passed && evalSubOrder.orderEnforced === false
    );

    const canonWindowOrder = `
      SELECT r_regionkey, ROW_NUMBER() OVER (ORDER BY r_regionkey ASC) AS rn
      FROM REGION
    `;
    const studentWindowOrderDiff = `
      SELECT r_regionkey, ROW_NUMBER() OVER (ORDER BY r_regionkey ASC) AS rn
      FROM REGION
      ORDER BY r_regionkey DESC
    `;
    const evalWinOrder = await sqlEvaluator.evaluate(studentWindowOrderDiff, canonWindowOrder, {
      activeInstanceId: 'inst-1',
      checkAllInstances: false,
    });
    assertTest(
      'Avaliador',
      'ORDER BY dentro de OVER (...) NÃO exige ordenação externa',
      evalWinOrder.passed && evalWinOrder.orderEnforced === false
    );

    const evalTopOrderWrong = await sqlEvaluator.evaluate(
      'SELECT r_regionkey, r_name FROM REGION ORDER BY r_regionkey DESC',
      'SELECT r_regionkey, r_name FROM REGION ORDER BY r_regionkey ASC',
      { activeInstanceId: 'inst-1', checkAllInstances: false }
    );
    assertTest(
      'Avaliador',
      'ORDER BY no nível raiz com ordem invertida -> WRONG_ORDER',
      !evalTopOrderWrong.passed && evalTopOrderWrong.status === 'WRONG_ORDER' && evalTopOrderWrong.orderEnforced === true
    );

    // Tie handling on inst-2 suppliers (s_suppkey 19 & 20 both have s_acctbal = 2500.0)
    const evalTiesInst2 = await sqlEvaluator.evaluate(
      'SELECT s_suppkey, s_acctbal FROM SUPPLIER WHERE s_acctbal = 2500.0 ORDER BY s_acctbal DESC, s_suppkey DESC',
      'SELECT s_suppkey, s_acctbal FROM SUPPLIER WHERE s_acctbal = 2500.0 ORDER BY s_acctbal DESC',
      { activeInstanceId: 'inst-2', checkAllInstances: false }
    );
    const evalTiesInst3 = await sqlEvaluator.evaluate(
      'SELECT p_partkey, p_retailprice FROM PART WHERE p_retailprice = 1500.0 ORDER BY p_retailprice ASC, p_partkey DESC',
      'SELECT p_partkey, p_retailprice FROM PART WHERE p_retailprice = 1500.0 ORDER BY p_retailprice ASC',
      { activeInstanceId: 'inst-3', checkAllInstances: false }
    );
    assertTest(
      'Avaliador',
      'Empates em ORDER BY no nível raiz aceitos independentemente da ordem interna entre empatados',
      evalTiesInst2.passed && evalTiesInst2.orderEnforced === true && evalTiesInst3.passed && evalTiesInst3.orderEnforced === true
    );

    // 3.6 Timeout and Worker Isolation / Recovery
    const infiniteSql =
      'WITH RECURSIVE cnt(x) AS (SELECT 1 UNION ALL SELECT x + 1 FROM cnt WHERE x < 50000000) SELECT COUNT(*) FROM cnt';
    const evalTimeout = await sqlEvaluator.evaluate(infiniteSql, 'SELECT 1 AS x', {
      activeInstanceId: 'inst-1',
      checkAllInstances: false,
      timeoutMs: 300,
    });
    const evalPostTimeout = await sqlEvaluator.evaluate('SELECT COUNT(*) FROM REGION', 'SELECT COUNT(*) FROM REGION', {
      activeInstanceId: 'inst-1',
      checkAllInstances: false,
    });
    assertTest(
      'Avaliador',
      'Timeout real em worker isolado (TIMEOUT) + recuperação imediata do worker',
      !evalTimeout.passed && evalTimeout.status === 'TIMEOUT' && evalPostTimeout.passed && evalPostTimeout.status === 'CORRECT',
      `status=${evalTimeout.status}, tempo=${evalTimeout.executionTimeMs}ms, pos-recuperacao=${evalPostTimeout.status}`
    );

    // 3.7 Multi-instance false positive & experimental full 3-instance evaluation
    const fpCanon =
      "SELECT c_name, c_phone, c_acctbal FROM CUSTOMER WHERE c_mktsegment = 'AUTOMOBILE' AND c_acctbal > 3000 ORDER BY c_acctbal DESC";
    const fpStudent =
      "SELECT c_name, c_phone, c_acctbal FROM CUSTOMER WHERE c_mktsegment = 'AUTOMOBILE' ORDER BY c_acctbal DESC LIMIT 6";
    const evalFpSingle = await sqlEvaluator.evaluate(fpStudent, fpCanon, {
      activeInstanceId: 'inst-1',
      checkAllInstances: false,
    });
    const evalFpMulti = await sqlEvaluator.evaluate(fpStudent, fpCanon, {
      activeInstanceId: 'inst-1',
      checkAllInstances: true,
      evaluateAllInstances: true,
    });
    assertTest(
      'Avaliador',
      'Falso positivo passa em inst-1 e é detectado nas 3 instâncias (FALSE_POSITIVE_MULTI_INSTANCE)',
      evalFpSingle.passed === true &&
        evalFpMulti.passed === false &&
        evalFpMulti.status === 'FALSE_POSITIVE_MULTI_INSTANCE' &&
        evalFpMulti.instanceBreakdown.length === 3,
      `inst-1=${evalFpMulti.instanceBreakdown[0]?.passed}, inst-2=${evalFpMulti.instanceBreakdown[1]?.passed}, inst-3=${evalFpMulti.instanceBreakdown[2]?.passed}`
    );

    const evalFullFail = await sqlEvaluator.evaluate(
      'SELECT n_nationkey FROM NATION LIMIT 2',
      'SELECT n_nationkey FROM NATION LIMIT 5',
      { activeInstanceId: 'inst-1', checkAllInstances: true, evaluateAllInstances: true }
    );
    assertTest(
      'Avaliador',
      'Modo experimental evaluateAllInstances avalia todas as 3 instâncias mesmo quando inst-1 falha',
      !evalFullFail.passed && evalFullFail.instanceBreakdown.length === 3
    );

    // =========================================================================
    // 4. VALIDAÇÃO DE EXERCÍCIOS E PERSISTÊNCIA APÓS REINICIALIZAÇÃO
    // =========================================================================
    const valValid = await validateCanonicalSqlAcrossInstances('SELECT r_regionkey, r_name FROM REGION');
    const valEmpty = await validateCanonicalSqlAcrossInstances("SELECT r_regionkey FROM REGION WHERE r_name = 'INEXISTENTE'");
    const valError = await validateCanonicalSqlAcrossInstances('SELECT coluna_inexistente FROM REGION');

    assertTest(
      'Validação/Persistência',
      'Validação de gabarito nas 3 instâncias distingue executabilidade, vazio e erro sem auto-aprovar',
      valValid.instanceValidations.length === 3 &&
        valValid.executabilityStatus === 'EXECUTAVEL_COM_DADOS' &&
        valValid.suggestedStatus === 'NECESSITA_REVISAO' &&
        valEmpty.executabilityStatus === 'EXECUTAVEL_VAZIO_TOTAL' &&
        valEmpty.hasAnyEmpty &&
        valError.executabilityStatus === 'ERRO_EXECUCAO' &&
        valError.suggestedStatus === 'INVALIDO'
    );

    const repo1 = new ExerciseRepository(tmpRepoFile);
    await repo1.init();

    const syntheticEx: GeneratedExerciseItem = {
      id: 'test-ex-001',
      title: 'Teste de Persistência',
      statement: 'Liste todas as regiões cadastradas.',
      canonicalSql: 'SELECT r_regionkey, r_name FROM REGION',
      difficulty: 'Básico',
      concepts: ['SELECT'],
      tables: ['REGION'],
      explanation: 'Consulta simples na tabela REGION.',
      validationStatus: 'NECESSITA_REVISAO',
      executabilityStatus: valValid.executabilityStatus,
      instanceValidations: valValid.instanceValidations,
      validationMessage: valValid.validationMessage,
      expectedRowCount: valValid.primaryRowCount,
      expectedColumns: valValid.primaryColumns,
      executionTimeMs: valValid.primaryExecutionTimeMs,
      llmModel: 'gemini-4-hydrogen',
      promptVersion: 'v2.5-tpch-scientific',
      generatedAt: new Date().toISOString(),
      source: 'LLM_BATCH',
      isPublished: false,
      originalSnapshot: {
        title: 'Teste de Persistência',
        statement: 'Liste todas as regiões cadastradas.',
        canonicalSql: 'SELECT r_regionkey, r_name FROM REGION',
        difficulty: 'Básico',
        concepts: ['SELECT'],
        tables: ['REGION'],
        explanation: 'Consulta simples na tabela REGION.',
        validationStatus: 'NECESSITA_REVISAO',
        capturedAt: new Date().toISOString(),
      },
      revisionHistory: [],
    };
    repo1.addExercises([syntheticEx]);

    const updatedEx = await repo1.updateExercise('test-ex-001', {
      canonicalSql: 'SELECT r_regionkey, r_name FROM REGION ORDER BY r_regionkey ASC',
      validationStatus: 'APROVADO',
      isPublished: true,
      revisionNote: 'Ajuste de ordenação na curadoria',
    });

    assertTest(
      'Validação/Persistência',
      'Edição na curadoria revalida 3 instâncias, preserva originalSnapshot e grava revisionHistory',
      Boolean(updatedEx) &&
        updatedEx!.originalSnapshot?.canonicalSql === 'SELECT r_regionkey, r_name FROM REGION' &&
        updatedEx!.canonicalSql.includes('ORDER BY') &&
        (updatedEx!.revisionHistory?.length ?? 0) === 1 &&
        (updatedEx!.instanceValidations?.length ?? 0) === 3
    );

    const sampleLog: GenerationExperimentLog = {
      id: 'batch-test-1',
      timestamp: new Date().toISOString(),
      model: 'gemini-4-hydrogen',
      temperature: 0.7,
      promptVersion: 'v2.5-tpch-scientific',
      systemPrompt: 'SYSTEM PROMPT DE TESTE ISOLADO',
      userPrompt: 'USER PROMPT DE TESTE ISOLADO',
      requestedCount: 3,
      producedCount: 3,
      validCount: 3,
      needsReviewCount: 3,
      emptyResultCount: 0,
      invalidCount: 0,
      approvalRatePercent: 100,
      durationMs: 1234,
      exerciseIds: ['test-ex-001'],
      tokenUsage: { promptTokens: 100, candidatesTokens: 200, totalTokens: 300 },
    };
    repo1.addExperimentLog(sampleLog);
    repo1.recordSubmission({
      id: 'sub-test-1',
      studentId: 'student-verify',
      exerciseId: 'test-ex-001',
      exerciseTitle: 'Teste de Persistência',
      sql: 'SELECT r_regionkey, r_name FROM REGION ORDER BY r_regionkey ASC',
      status: 'CORRECT',
      passed: true,
      executionTimeMs: 5,
      instanceId: 'inst-1',
      instanceBreakdown: evalExact.instanceBreakdown,
      feedbackMessage: 'Correto',
      submittedAt: new Date().toISOString(),
    });

    // Simulate restart by instantiating a brand new ExerciseRepository pointing to the same JSON file
    const repo2 = new ExerciseRepository(tmpRepoFile);
    await repo2.init();
    const reloadedEx = repo2.getExerciseById('test-ex-001');
    const reloadedLogs = repo2.getExperimentLogs();
    const reloadedSubs = repo2.getSubmissions();

    assertTest(
      'Validação/Persistência',
      'Persistência em JSON preserva exercícios, snapshots, revisões, logs com tokens e submissões após reinício',
      Boolean(reloadedEx) &&
        reloadedEx!.originalSnapshot?.canonicalSql === 'SELECT r_regionkey, r_name FROM REGION' &&
        (reloadedEx!.revisionHistory?.length ?? 0) === 1 &&
        reloadedLogs.length === 1 &&
        reloadedLogs[0].tokenUsage?.totalTokens === 300 &&
        reloadedSubs.length === 1 &&
        reloadedSubs[0].instanceBreakdown?.length === 3
    );

    // =========================================================================
    // 5. LABORATÓRIO COMPARATIVO (IMPORTAÇÃO, GROUND TRUTH MANUAL, DETERMINISTIC_ONLY)
    // =========================================================================
    const comp1 = new ComparativeExperimentService(tmpCompFile);
    comp1.init();

    const importRes = comp1.importTestCases(
      [
        {
          id: 'tc-verify-1',
          exerciseId: 'ext-1',
          exerciseTitle: 'Clientes AUTOMOBILE com saldo positivo',
          statement: 'Liste clientes AUTOMOBILE com saldo positivo.',
          canonicalSql: fpCanon,
          difficulty: 'Básico',
          concepts: ['SELECT', 'WHERE'],
          label: 'Caso importado FP',
          category: 'FALSO_POSITIVO_INSTANCIA',
          studentSql: fpStudent,
          groundTruth: true, // intentionally wrong initially to test manual ground truth override
          groundTruthJustification: 'Valor inicial antes da revisão manual',
        },
      ],
      'append'
    );
    assertTest(
      'Laboratório Comparativo',
      'Importação em lote por JSON válida',
      importRes.importedCount === 1 && importRes.skippedCount === 0
    );

    const editedTc = comp1.updateTestCase('tc-verify-1', {
      groundTruth: false,
      groundTruthJustification: 'Incorreta: omite c_acctbal > 0 (revisão manual independente).',
    });
    assertTest(
      'Laboratório Comparativo',
      'Definição manual e independente do ground truth por caso',
      editedTc.groundTruth === false && editedTc.groundTruthJustification.includes('omite c_acctbal > 0')
    );

    const detOnlyRes = await comp1.runComparativeCase('tc-verify-1', {
      executionMode: 'DETERMINISTIC_ONLY',
    });
    assertTest(
      'Laboratório Comparativo',
      'Execução DETERMINISTIC_ONLY compara 1 vs 3 instâncias com 0 chamadas ao LLM',
      detOnlyRes.config.executionMode === 'DETERMINISTIC_ONLY' &&
        detOnlyRes.execSingle?.verdict === true &&
        detOnlyRes.execMulti?.verdict === false &&
        detOnlyRes.execMulti?.caughtFalsePositiveFromSingle === true &&
        detOnlyRes.execMulti?.instanceBreakdown?.length === 3 &&
        detOnlyRes.llmEval === undefined
    );

    const comp2 = new ComparativeExperimentService(tmpCompFile);
    comp2.init();
    const reloadedCompRes = comp2.getResults()['tc-verify-1'];
    const summaryMetrics = comp2.getSummaryMetrics();
    assertTest(
      'Laboratório Comparativo',
      'Persistência após reinício e métricas agregadas preservadas',
      Boolean(reloadedCompRes) &&
        reloadedCompRes!.execMulti?.caughtFalsePositiveFromSingle === true &&
        summaryMetrics.multiInstanceFalsePositivesCaught >= 1
    );

    // =========================================================================
    // RESUMO FINAL
    // =========================================================================
    const passedCount = results.filter((r) => r.passed).length;
    const failedCount = results.filter((r) => !r.passed).length;
    console.log('\n======================================================');
    console.log(`TOTAL: ${passedCount}/${results.length} testes passaram | ${failedCount} falharam`);
    console.log('======================================================');

    if (failedCount > 0) {
      process.exitCode = 1;
    }
  } finally {
    await tpchEngine.shutdown();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

run().catch((err) => {
  console.error('Erro fatal na suíte de verificação:', err);
  process.exit(1);
});
