import { tpchEngine, QueryExecutionResult, stripSqlCommentsAndStrings } from './tpchEngine';

export interface EvaluationOptions {
  checkAllInstances?: boolean;
  activeInstanceId?: string;
  floatTolerance?: number;
  /**
   * When true (experimental mode), evaluates ALL 3 TPC-H instances regardless of
   * whether the primary instance passes or fails, recording individual verdicts in instanceBreakdown.
   */
  evaluateAllInstances?: boolean;
  timeoutMs?: number;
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

interface OrderByTerm {
  rawExpr: string;
  direction: 'ASC' | 'DESC';
  nullsOrder?: 'FIRST' | 'LAST';
}

const STRICT_NUMERIC_REGEX = /^[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?$/;

/**
 * Regras explícitas de comparação determinística de resultados (documentação científica):
 * 1. Colunas: verifica-se a quantidade exata e correspondência posicional (aliases/nomes das colunas não invalidam a resposta).
 * 2. Linhas e duplicatas: verifica-se cardinalidade exata e igualdade de multiconjunto (multiplicidade de tuplas duplicadas é preservada).
 * 3. Valores NULL: null/undefined só é igual a null/undefined (nunca equivale a 0 ou string vazia "").
 * 4. Valores numéricos: números finitos e strings estritamente numéricas não vazias são comparados com tolerância absoluta |a - b| <= 0.01 (configurável). Strings vazias ("", "   ") nunca são convertidas em 0.
 * 5. Strings não numéricas: comparadas com trim() e sensibilidade a maiúsculas/minúsculas (===).
 * 6. Ordenação (ORDER BY): exigida somente quando há cláusula ORDER BY no nível mais externo (profundidade de parênteses 0), ignorando ORDER BY em subconsultas e funções de janela (OVER).
 * 7. Empates na ordenação: quando todas as chaves de ORDER BY estão projetadas no SELECT, exige-se igualdade de multiconjunto + monotonicidade das chaves de ordenação, aceitando qualquer ordem relativa entre tuplas empatadas.
 */
export class SqlEvaluator {
  private floatTolerance = 0.01;

  /**
   * Extracts the top-level ORDER BY clause (parenthesis depth 0 only),
   * ignoring ORDER BY clauses inside subqueries, CTEs, or window functions OVER (...).
   */
  extractTopLevelOrderBy(sql: string): OrderByTerm[] {
    const { codeOnly } = stripSqlCommentsAndStrings(sql);
    const len = codeOnly.length;
    let depth = 0;
    let lastOrderByBodyStart = -1;

    // Scan tokens at depth 0 to find the outermost ORDER BY
    for (let i = 0; i < len; i++) {
      const ch = codeOnly[i];
      if (ch === '(') {
        depth++;
        continue;
      }
      if (ch === ')') {
        depth = Math.max(0, depth - 1);
        continue;
      }

      if (depth === 0 && (ch === 'O' || ch === 'o')) {
        const prev = i > 0 ? codeOnly[i - 1] : ' ';
        if (/[A-Za-z0-9_$]/.test(prev)) continue;

        const slice = codeOnly.slice(i);
        const match = /^ORDER\s+BY\b/i.exec(slice);
        if (match) {
          lastOrderByBodyStart = i + match[0].length;
          i += match[0].length - 1;
        }
      }
    }

    if (lastOrderByBodyStart === -1) {
      return [];
    }

    // Collect characters of the ORDER BY clause until top-level LIMIT / OFFSET / FETCH / ; / end
    let clauseEnd = len;
    depth = 0;
    for (let i = lastOrderByBodyStart; i < len; i++) {
      const ch = codeOnly[i];
      if (ch === '(') {
        depth++;
        continue;
      }
      if (ch === ')') {
        depth = Math.max(0, depth - 1);
        continue;
      }
      if (depth === 0) {
        if (ch === ';') {
          clauseEnd = i;
          break;
        }
        const prev = i > 0 ? codeOnly[i - 1] : ' ';
        if (!/[A-Za-z0-9_$]/.test(prev)) {
          const rest = codeOnly.slice(i);
          if (/^(LIMIT|OFFSET|FETCH|UNION|INTERSECT|EXCEPT)\b/i.test(rest)) {
            clauseEnd = i;
            break;
          }
        }
      }
    }

    const body = codeOnly.slice(lastOrderByBodyStart, clauseEnd).trim();
    if (!body) return [];

    // Split by top-level commas
    const parts: string[] = [];
    let current = '';
    depth = 0;
    for (let i = 0; i < body.length; i++) {
      const ch = body[i];
      if (ch === '(') depth++;
      else if (ch === ')') depth = Math.max(0, depth - 1);
      if (ch === ',' && depth === 0) {
        if (current.trim()) parts.push(current.trim());
        current = '';
      } else {
        current += ch;
      }
    }
    if (current.trim()) parts.push(current.trim());

    return parts.map((part) => {
      let expr = part.trim();
      let nullsOrder: 'FIRST' | 'LAST' | undefined;
      let direction: 'ASC' | 'DESC' = 'ASC';

      const nullsMatch = /\s+NULLS\s+(FIRST|LAST)\s*$/i.exec(expr);
      if (nullsMatch) {
        nullsOrder = nullsMatch[1].toUpperCase() as 'FIRST' | 'LAST';
        expr = expr.slice(0, nullsMatch.index).trim();
      }

      const dirMatch = /\s+(ASC|DESC)\s*$/i.exec(expr);
      if (dirMatch) {
        direction = dirMatch[1].toUpperCase() as 'ASC' | 'DESC';
        expr = expr.slice(0, dirMatch.index).trim();
      }

      return { rawExpr: expr, direction, nullsOrder };
    });
  }

  /**
   * Detect whether ORDER BY is structurally enforced at the outermost query level.
   */
  isOrderEnforced(sql: string): boolean {
    return this.extractTopLevelOrderBy(sql).length > 0;
  }

  /**
   * Strict numeric check: rejects booleans, null/undefined, empty strings, whitespace-only strings,
   * NaN, and Infinity.
   */
  private isStrictlyNumeric(val: any): boolean {
    if (typeof val === 'number') {
      return Number.isFinite(val);
    }
    if (typeof val === 'string') {
      const trimmed = val.trim();
      if (trimmed.length === 0) return false;
      return STRICT_NUMERIC_REGEX.test(trimmed);
    }
    return false;
  }

  /**
   * Compare two scalar values with explicit NULL, empty-string, numeric tolerance, and string rules.
   */
  areValuesEqual(valA: any, valB: any, tolerance: number = this.floatTolerance): boolean {
    if (valA === null || valA === undefined) {
      return valB === null || valB === undefined;
    }
    if (valB === null || valB === undefined) {
      return false;
    }

    if (typeof valA === 'boolean' || typeof valB === 'boolean') {
      return valA === valB;
    }

    // Strict numeric comparison (empty strings "" are never treated as 0)
    if (this.isStrictlyNumeric(valA) && this.isStrictlyNumeric(valB)) {
      return Math.abs(Number(valA) - Number(valB)) <= tolerance;
    }

    // If one is a number and the other is a non-numeric string (e.g. 0 vs ""), they are NOT equal
    if (typeof valA === 'number' || typeof valB === 'number') {
      return false;
    }

    // String comparison (trimmed, case-sensitive)
    return String(valA).trim() === String(valB).trim();
  }

  /**
   * Compare two scalar values for ORDER BY monotonicity.
   * Returns -1 if valA < valB, 0 if equal/tied (within tolerance), 1 if valA > valB.
   */
  private compareScalarsForOrder(
    valA: any,
    valB: any,
    direction: 'ASC' | 'DESC',
    tolerance: number,
    nullsOrder?: 'FIRST' | 'LAST'
  ): number {
    const aNull = valA === null || valA === undefined;
    const bNull = valB === null || valB === undefined;

    if (aNull && bNull) return 0;
    if (aNull || bNull) {
      // SQLite default: NULLs sort FIRST in ASC, LAST in DESC (unless explicitly specified)
      const effectiveNulls = nullsOrder ?? (direction === 'ASC' ? 'FIRST' : 'LAST');
      if (effectiveNulls === 'FIRST') {
        return aNull ? -1 : 1;
      }
      return aNull ? 1 : -1;
    }

    if (this.areValuesEqual(valA, valB, tolerance)) {
      return 0;
    }

    let cmp: number;
    if (this.isStrictlyNumeric(valA) && this.isStrictlyNumeric(valB)) {
      cmp = Number(valA) < Number(valB) ? -1 : 1;
    } else {
      const sA = String(valA).trim();
      const sB = String(valB).trim();
      cmp = sA < sB ? -1 : sA > sB ? 1 : 0;
    }

    return direction === 'DESC' ? -cmp : cmp;
  }

  private resolveOrderByColumnIndex(rawExpr: string, canonicalColumns: string[]): number | null {
    const cleaned = rawExpr.trim();

    // Positional ORDER BY (e.g. ORDER BY 1 DESC, 2 ASC)
    if (/^\d+$/.test(cleaned)) {
      const pos = Number(cleaned);
      if (pos >= 1 && pos <= canonicalColumns.length) {
        return pos - 1;
      }
      return null;
    }

    const normalizeIdent = (s: string) =>
      s.replace(/["`[\]]/g, '').trim().toLowerCase();

    const fullNorm = normalizeIdent(cleaned);
    // Exact column name match
    const exactIdx = canonicalColumns.findIndex((c) => normalizeIdent(c) === fullNorm);
    if (exactIdx !== -1) return exactIdx;

    // Qualified column name match (e.g. "n.n_name" -> "n_name")
    if (/^[A-Za-z0-9_"`[\]]+\.[A-Za-z0-9_"`[\]]+$/.test(cleaned)) {
      const bare = normalizeIdent(cleaned.split('.').pop() || '');
      const bareIdx = canonicalColumns.findIndex((c) => normalizeIdent(c) === bare);
      if (bareIdx !== -1) return bareIdx;
    }

    return null;
  }

  private areRowsEqual(rowA: any[], rowB: any[], tolerance: number): boolean {
    if (rowA.length !== rowB.length) return false;
    for (let c = 0; c < rowA.length; c++) {
      if (!this.areValuesEqual(rowA[c], rowB[c], tolerance)) {
        return false;
      }
    }
    return true;
  }

  /**
   * Multiset comparison for unordered result sets (preserves exact duplicate multiplicity).
   */
  private compareUnordered(
    expectedRows: any[][],
    studentRows: any[][],
    tolerance: number
  ): { matched: boolean; mismatchDescription?: string } {
    if (expectedRows.length !== studentRows.length) {
      return {
        matched: false,
        mismatchDescription: `Quantidade de linhas divergente: esperado ${expectedRows.length}, recebido ${studentRows.length}.`
      };
    }

    const matchedInStudent = new Array(studentRows.length).fill(false);

    for (let i = 0; i < expectedRows.length; i++) {
      const expRow = expectedRows[i];
      let found = false;

      for (let j = 0; j < studentRows.length; j++) {
        if (!matchedInStudent[j] && this.areRowsEqual(expRow, studentRows[j], tolerance)) {
          matchedInStudent[j] = true;
          found = true;
          break;
        }
      }

      if (!found) {
        return {
          matched: false,
          mismatchDescription: `A linha esperada [${expRow.map(v => JSON.stringify(v)).join(', ')}] não foi encontrada (ou apresentou multiplicidade divergente) no resultado submetido.`
        };
      }
    }

    return { matched: true };
  }

  async evaluate(
    studentSql: string,
    canonicalSql: string,
    options: EvaluationOptions = {}
  ): Promise<EvaluationResult> {
    const activeInstId = options.activeInstanceId || 'inst-1';
    const checkAll = options.checkAllInstances !== false;
    const evaluateAllInstances = Boolean(options.evaluateAllInstances);
    const tolerance = options.floatTolerance ?? this.floatTolerance;
    const orderByTerms = this.extractTopLevelOrderBy(canonicalSql);
    const orderEnforced = orderByTerms.length > 0;
    const execOpts = options.timeoutMs ? { timeoutMs: options.timeoutMs } : undefined;

    // 1. Security Check on Student SQL
    const secCheck = tpchEngine.validateQuerySecurity(studentSql);
    if (!secCheck.valid) {
      return {
        passed: false,
        status: 'SECURITY_VIOLATION',
        feedbackTitle: 'Violação de Segurança',
        feedbackMessage: secCheck.reason || 'Comando SQL não permitido no ambiente educacional.',
        executionTimeMs: 0,
        orderEnforced,
        instanceBreakdown: []
      };
    }

    // 2. Execute on primary instance first
    const studentRes = await tpchEngine.executeQuery(studentSql, activeInstId, execOpts);
    if (studentRes.timedOut) {
      return {
        passed: false,
        status: 'TIMEOUT',
        feedbackTitle: 'Tempo Limite de Execução Excedido',
        feedbackMessage: studentRes.error || 'A consulta excedeu o tempo limite permitido e foi interrompida.',
        executionTimeMs: studentRes.executionTimeMs,
        orderEnforced,
        instanceBreakdown: [
          {
            instanceId: activeInstId,
            instanceName: tpchEngine.getInstance(activeInstId).name,
            passed: false,
            status: 'TIMEOUT',
            reason: studentRes.error,
            studentRows: 0,
            canonicalRows: 0,
            studentCols: 0,
            canonicalCols: 0,
            executionTimeMs: studentRes.executionTimeMs,
          }
        ]
      };
    }

    if (studentRes.error) {
      // In experimental mode (evaluateAllInstances), still populate breakdown entries if requested
      const breakdown: InstanceComparisonResult[] = [
        {
          instanceId: activeInstId,
          instanceName: tpchEngine.getInstance(activeInstId).name,
          passed: false,
          status: 'SYNTAX_ERROR',
          reason: studentRes.error,
          studentRows: 0,
          canonicalRows: 0,
          studentCols: 0,
          canonicalCols: 0,
          executionTimeMs: studentRes.executionTimeMs,
        }
      ];

      if (checkAll && evaluateAllInstances) {
        for (const inst of tpchEngine.getInstances()) {
          if (inst.id === activeInstId) continue;
          const sRes = await tpchEngine.executeQuery(studentSql, inst.id, execOpts);
          breakdown.push({
            instanceId: inst.id,
            instanceName: inst.name,
            passed: false,
            status: sRes.timedOut ? 'TIMEOUT' : 'SYNTAX_ERROR',
            reason: sRes.error || 'Erro de execução.',
            studentRows: sRes.rowCount,
            canonicalRows: 0,
            studentCols: sRes.columns.length,
            canonicalCols: 0,
            executionTimeMs: sRes.executionTimeMs,
          });
        }
      }

      return {
        passed: false,
        status: 'SYNTAX_ERROR',
        feedbackTitle: 'Erro de Execução / Sintaxe',
        feedbackMessage: `A consulta submetida gerou um erro de execução no banco TPC-H: ${studentRes.error}`,
        executionTimeMs: studentRes.executionTimeMs,
        orderEnforced,
        instanceBreakdown: breakdown
      };
    }

    const canonicalRes = await tpchEngine.executeQuery(canonicalSql, activeInstId, execOpts);
    if (canonicalRes.error) {
      return {
        passed: false,
        status: 'SYNTAX_ERROR',
        feedbackTitle: 'Erro Interno no Gabarito',
        feedbackMessage: `A consulta-gabarito cadastrada gerou erro na execução: ${canonicalRes.error}`,
        executionTimeMs: canonicalRes.executionTimeMs,
        orderEnforced,
        instanceBreakdown: []
      };
    }

    // Structured comparison on primary instance
    const primaryComparison = this.compareResults(canonicalRes, studentRes, orderByTerms, tolerance);

    const primaryBreakdown: InstanceComparisonResult = {
      instanceId: activeInstId,
      instanceName: tpchEngine.getInstance(activeInstId).name,
      passed: primaryComparison.passed,
      status: primaryComparison.status,
      reason: primaryComparison.mismatchReason || undefined,
      studentRows: studentRes.rowCount,
      canonicalRows: canonicalRes.rowCount,
      studentCols: studentRes.columns.length,
      canonicalCols: canonicalRes.columns.length,
      executionTimeMs: studentRes.executionTimeMs
    };

    const instanceBreakdown: InstanceComparisonResult[] = [primaryBreakdown];

    // Operational mode short-circuit when primary fails (unless evaluateAllInstances is requested)
    if (!primaryComparison.passed && !(checkAll && evaluateAllInstances)) {
      return {
        passed: false,
        status: primaryComparison.status,
        feedbackTitle: primaryComparison.feedbackTitle,
        feedbackMessage: primaryComparison.mismatchReason,
        executionTimeMs: studentRes.executionTimeMs,
        orderEnforced,
        studentResult: {
          columns: studentRes.columns,
          sampleValues: studentRes.values.slice(0, 10),
          rowCount: studentRes.rowCount
        },
        canonicalResult: {
          columns: canonicalRes.columns,
          sampleValues: canonicalRes.values.slice(0, 10),
          rowCount: canonicalRes.rowCount
        },
        diffDetails: primaryComparison.diffDetails,
        instanceBreakdown
      };
    }

    // 3. Multi-Instance Evaluation
    if (checkAll) {
      const allInstances = tpchEngine.getInstances();
      for (const inst of allInstances) {
        if (inst.id === activeInstId) continue;

        const cRes = await tpchEngine.executeQuery(canonicalSql, inst.id, execOpts);
        const sRes = await tpchEngine.executeQuery(studentSql, inst.id, execOpts);

        if (sRes.timedOut) {
          instanceBreakdown.push({
            instanceId: inst.id,
            instanceName: inst.name,
            passed: false,
            status: 'TIMEOUT',
            reason: `Tempo limite excedido na ${inst.name}: ${sRes.error}`,
            studentRows: 0,
            canonicalRows: cRes.rowCount,
            studentCols: 0,
            canonicalCols: cRes.columns.length,
            executionTimeMs: sRes.executionTimeMs
          });
        } else if (sRes.error) {
          instanceBreakdown.push({
            instanceId: inst.id,
            instanceName: inst.name,
            passed: false,
            status: 'SYNTAX_ERROR',
            reason: `Erro de execução na ${inst.name}: ${sRes.error}`,
            studentRows: 0,
            canonicalRows: cRes.rowCount,
            studentCols: 0,
            canonicalCols: cRes.columns.length,
            executionTimeMs: sRes.executionTimeMs
          });
        } else {
          const comp = this.compareResults(cRes, sRes, orderByTerms, tolerance);
          instanceBreakdown.push({
            instanceId: inst.id,
            instanceName: inst.name,
            passed: comp.passed,
            status: comp.status,
            reason: comp.mismatchReason || undefined,
            studentRows: sRes.rowCount,
            canonicalRows: cRes.rowCount,
            studentCols: sRes.columns.length,
            canonicalCols: cRes.columns.length,
            executionTimeMs: sRes.executionTimeMs
          });
        }
      }

      // If primary failed (and we ran remaining instances due to evaluateAllInstances), report primary failure
      if (!primaryComparison.passed) {
        return {
          passed: false,
          status: primaryComparison.status,
          feedbackTitle: primaryComparison.feedbackTitle,
          feedbackMessage: primaryComparison.mismatchReason,
          executionTimeMs: studentRes.executionTimeMs,
          orderEnforced,
          studentResult: {
            columns: studentRes.columns,
            sampleValues: studentRes.values.slice(0, 10),
            rowCount: studentRes.rowCount
          },
          canonicalResult: {
            columns: canonicalRes.columns,
            sampleValues: canonicalRes.values.slice(0, 10),
            rowCount: canonicalRes.rowCount
          },
          diffDetails: primaryComparison.diffDetails,
          instanceBreakdown
        };
      }

      // Primary passed; check if any secondary instance failed (false positive detection)
      const failedInst = instanceBreakdown.find(i => !i.passed);
      if (failedInst) {
        return {
          passed: false,
          status: 'FALSE_POSITIVE_MULTI_INSTANCE',
          feedbackTitle: 'Falso Positivo Detectado em Múltiplas Instâncias',
          feedbackMessage: `A sua consulta produziu o resultado correto na ${primaryBreakdown.instanceName}, porém divergiu na ${failedInst.instanceName}: ${failedInst.reason}. Isso indica uma consulta que acidentalmente coincidiu com uma distribuição específica de dados, mas não resolve a regra geral do enunciado.`,
          executionTimeMs: studentRes.executionTimeMs,
          orderEnforced,
          studentResult: {
            columns: studentRes.columns,
            sampleValues: studentRes.values.slice(0, 10),
            rowCount: studentRes.rowCount
          },
          canonicalResult: {
            columns: canonicalRes.columns,
            sampleValues: canonicalRes.values.slice(0, 10),
            rowCount: canonicalRes.rowCount
          },
          instanceBreakdown
        };
      }
    }

    // Fully passed!
    return {
      passed: true,
      status: 'CORRECT',
      feedbackTitle: 'Consulta Correta!',
      feedbackMessage: 'Parabéns! Sua consulta foi executada com sucesso e produziu exatamente o mesmo resultado determinístico esperado pela consulta-gabarito em todas as instâncias do TPC-H avaliadas.',
      executionTimeMs: studentRes.executionTimeMs,
      orderEnforced,
      studentResult: {
        columns: studentRes.columns,
        sampleValues: studentRes.values.slice(0, 10),
        rowCount: studentRes.rowCount
      },
      canonicalResult: {
        columns: canonicalRes.columns,
        sampleValues: canonicalRes.values.slice(0, 10),
        rowCount: canonicalRes.rowCount
      },
      instanceBreakdown
    };
  }

  private compareResults(
    canonical: QueryExecutionResult,
    student: QueryExecutionResult,
    orderByTerms: OrderByTerm[],
    tolerance: number
  ): {
    passed: boolean;
    status: EvaluationResult['status'];
    feedbackTitle: string;
    mismatchReason: string;
    diffDetails?: EvaluationResult['diffDetails'];
  } {
    // 1. Column count check
    if (student.columns.length !== canonical.columns.length) {
      return {
        passed: false,
        status: 'WRONG_COLUMNS',
        feedbackTitle: 'Número Incorreto de Colunas',
        mismatchReason: `A consulta retornou ${student.columns.length} coluna(s), mas o gabarito requer exatamente ${canonical.columns.length} coluna(s). Verifique a cláusula SELECT.`,
        diffDetails: {
          description: `Esperado ${canonical.columns.length} colunas (${canonical.columns.join(', ')}), recebido ${student.columns.length} (${student.columns.join(', ')})`
        }
      };
    }

    // 2. Row count check
    if (student.rowCount !== canonical.rowCount) {
      return {
        passed: false,
        status: 'WRONG_ROWS',
        feedbackTitle: 'Número Incorreto de Linhas',
        mismatchReason: `A consulta retornou ${student.rowCount} linha(s), mas eram esperadas ${canonical.rowCount} linha(s). Verifique suas condições WHERE, predicados de JOIN ou agregações.`,
        diffDetails: {
          description: `Esperado ${canonical.rowCount} linhas, mas a consulta submetida retornou ${student.rowCount} linhas.`
        }
      };
    }

    // If 0 rows and both 0 rows
    if (canonical.rowCount === 0 && student.rowCount === 0) {
      return {
        passed: true,
        status: 'CORRECT',
        feedbackTitle: 'Consulta Correta (Resultado Vazio Esperado)',
        mismatchReason: ''
      };
    }

    // 3. Always verify multiset equality first (guarantees identical tuples & duplicate multiplicity)
    const multisetCheck = this.compareUnordered(canonical.values, student.values, tolerance);
    if (!multisetCheck.matched) {
      // Find first positional diff for helpful diagnostics
      for (let r = 0; r < canonical.values.length; r++) {
        for (let c = 0; c < canonical.values[r].length; c++) {
          if (!this.areValuesEqual(canonical.values[r][c], student.values[r][c], tolerance)) {
            return {
              passed: false,
              status: 'WRONG_VALUES',
              feedbackTitle: 'Valores Incorretos no Resultado',
              mismatchReason: multisetCheck.mismatchDescription || `Divergência de valores na linha ${r + 1}, coluna ${c + 1} (${canonical.columns[c]}).`,
              diffDetails: {
                rowIndex: r + 1,
                colIndex: c + 1,
                colName: canonical.columns[c],
                expectedVal: canonical.values[r][c],
                receivedVal: student.values[r][c],
                description: multisetCheck.mismatchDescription || `Divergência na linha ${r + 1}, coluna "${canonical.columns[c]}".`
              }
            };
          }
        }
      }

      return {
        passed: false,
        status: 'WRONG_VALUES',
        feedbackTitle: 'Valores Incorretos no Resultado',
        mismatchReason: multisetCheck.mismatchDescription || 'Os valores retornados não correspondem ao conjunto esperado.',
        diffDetails: {
          description: multisetCheck.mismatchDescription || 'Linhas divergentes encontradas.'
        }
      };
    }

    // 4. Ordered comparison with tie-handling when outer ORDER BY is present
    if (orderByTerms.length > 0) {
      const resolvedKeys = orderByTerms.map((term) => ({
        ...term,
        colIndex: this.resolveOrderByColumnIndex(term.rawExpr, canonical.columns),
      }));

      const allKeysProjected = resolvedKeys.every((k) => k.colIndex !== null);

      if (allKeysProjected) {
        // Because multiset(student) == multiset(canonical), verifying monotonic order on the
        // projected sort keys guarantees exact ordering while accepting any valid order among ties.
        for (let r = 0; r < student.values.length - 1; r++) {
          const rowA = student.values[r];
          const rowB = student.values[r + 1];

          let violated = false;
          let violatedColIdx = resolvedKeys[0].colIndex!;

          for (const key of resolvedKeys) {
            const idx = key.colIndex!;
            const cmp = this.compareScalarsForOrder(
              rowA[idx],
              rowB[idx],
              key.direction,
              tolerance,
              key.nullsOrder
            );
            if (cmp < 0) {
              // Strictly in valid order on this key; no need to check secondary keys
              break;
            }
            if (cmp > 0) {
              violated = true;
              violatedColIdx = idx;
              break;
            }
            // cmp === 0 -> tie on this key; continue to next sort key (or allow any order if last key)
          }

          if (violated) {
            return {
              passed: false,
              status: 'WRONG_ORDER',
              feedbackTitle: 'Ordenação Incorreta das Linhas',
              mismatchReason: `Os dados foram calculados corretamente, mas a ordenação das linhas divergiu da especificada pelo gabarito (ORDER BY requerido) entre as linhas ${r + 1} e ${r + 2} na coluna "${canonical.columns[violatedColIdx]}".`,
              diffDetails: {
                rowIndex: r + 1,
                colIndex: violatedColIdx + 1,
                colName: canonical.columns[violatedColIdx],
                expectedVal: canonical.values[r][violatedColIdx],
                receivedVal: rowA[violatedColIdx],
                description: `Violação de ordenação entre linha ${r + 1} (${JSON.stringify(rowA[violatedColIdx])}) e linha ${r + 2} (${JSON.stringify(rowB[violatedColIdx])}) na coluna "${canonical.columns[violatedColIdx]}".`
              }
            };
          }
        }
      } else {
        // Fallback when an ORDER BY key is not projected in SELECT: compare positional order
        for (let r = 0; r < canonical.values.length; r++) {
          if (!this.areRowsEqual(canonical.values[r], student.values[r], tolerance)) {
            return {
              passed: false,
              status: 'WRONG_ORDER',
              feedbackTitle: 'Ordenação Incorreta das Linhas',
              mismatchReason: `Os dados foram calculados corretamente, mas a ordenação das linhas não corresponde à especificada pelo gabarito (ORDER BY requerido). Na linha ${r + 1}, a ordem divergiu.`,
              diffDetails: {
                rowIndex: r + 1,
                description: `Na linha ${r + 1}, a ordem das tuplas divergiu do gabarito.`
              }
            };
          }
        }
      }
    }

    return {
      passed: true,
      status: 'CORRECT',
      feedbackTitle: 'Consulta Correta',
      mismatchReason: ''
    };
  }
}

export const sqlEvaluator = new SqlEvaluator();
