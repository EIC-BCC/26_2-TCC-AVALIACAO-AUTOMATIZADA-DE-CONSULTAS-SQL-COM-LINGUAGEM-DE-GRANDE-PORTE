import { GoogleGenAI, Type } from '@google/genai';
import { tpchEngine, TPCH_SCHEMA } from './tpchEngine';
import { withGeminiRetry, isTransientGeminiError } from './geminiRetry';
import type {
  ExerciseExecutabilityStatus,
  ExerciseInstanceValidation,
  ExerciseOriginalSnapshot,
  ExerciseRevisionRecord,
  TokenUsage,
} from '../src/types';

export interface BatchGenerationParams {
  quantity: number;
  difficulty?: 'Básico' | 'Intermediário' | 'Avançado' | 'Especialista' | 'Misto';
  concepts?: string[];
  tableCountTarget?: string; // '1 tabela' | '2 tabelas' | '3+ tabelas' | 'Qualquer'
  temperature?: number;
  customDirective?: string;
  model?: string;
}

export interface GeneratedExerciseItem {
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

export interface CanonicalValidationReport {
  executabilityStatus: ExerciseExecutabilityStatus;
  /**
   * Suggested status BEFORE human approval:
   * - 'INVALIDO' if any instance fails execution/security/timeout.
   * - 'NECESSITA_REVISAO' if executable across all 3 instances (semantic correctness requires human curation).
   */
  suggestedStatus: 'NECESSITA_REVISAO' | 'INVALIDO';
  validationMessage: string;
  instanceValidations: ExerciseInstanceValidation[];
  primaryRowCount: number;
  primaryColumns: string[];
  primaryExecutionTimeMs: number;
  hasAnyError: boolean;
  hasAnyEmpty: boolean;
  allEmpty: boolean;
}

/**
 * Validates a canonical SQL query across ALL 3 TPC-H instances, recording execution errors
 * and empty results individually per instance without equating executability with semantic correctness.
 */
export async function validateCanonicalSqlAcrossInstances(sql: string): Promise<CanonicalValidationReport> {
  const instances = tpchEngine.getInstances();
  const instanceValidations: ExerciseInstanceValidation[] = [];

  for (const inst of instances) {
    const res = await tpchEngine.executeQuery(sql, inst.id);
    const executable = !res.error;
    const isEmpty = executable && res.rowCount === 0;
    instanceValidations.push({
      instanceId: inst.id,
      instanceName: inst.name,
      executable,
      rowCount: res.rowCount,
      columns: res.columns,
      executionTimeMs: res.executionTimeMs,
      isEmpty,
      ...(res.error ? { error: res.error } : {}),
    });
  }

  const primary = instanceValidations[0];
  const errored = instanceValidations.filter((v) => !v.executable);
  const emptied = instanceValidations.filter((v) => v.executable && v.isEmpty);

  let executabilityStatus: ExerciseExecutabilityStatus;
  let suggestedStatus: 'NECESSITA_REVISAO' | 'INVALIDO';
  let validationMessage: string;

  if (errored.length > 0) {
    executabilityStatus = 'ERRO_EXECUCAO';
    suggestedStatus = 'INVALIDO';
    const details = errored.map((e) => `${e.instanceId}: ${e.error}`).join(' | ');
    validationMessage = `Erro de execução em ${errored.length}/3 instância(s) TPC-H (${details}).`;
  } else if (emptied.length === instanceValidations.length) {
    executabilityStatus = 'EXECUTAVEL_VAZIO_TOTAL';
    suggestedStatus = 'NECESSITA_REVISAO';
    validationMessage =
      'Executável sem erros nas 3 instâncias, porém retornou 0 linhas em TODAS as 3 instâncias. Requer revisão docente (enunciado/gabarito).';
  } else if (emptied.length > 0) {
    executabilityStatus = 'EXECUTAVEL_VAZIO_PARCIAL';
    suggestedStatus = 'NECESSITA_REVISAO';
    const emptyIds = emptied.map((e) => e.instanceId).join(', ');
    validationMessage = `Executável nas 3 instâncias, mas retornou 0 linhas em: ${emptyIds}. Pendente de revisão semântica e aprovação docente.`;
  } else {
    executabilityStatus = 'EXECUTAVEL_COM_DADOS';
    suggestedStatus = 'NECESSITA_REVISAO';
    const counts = instanceValidations.map((v) => `${v.instanceId}=${v.rowCount}`).join(', ');
    validationMessage = `Executável com dados nas 3 instâncias (${counts} linhas). Pendente de verificação semântica e aprovação humana antes da publicação.`;
  }

  return {
    executabilityStatus,
    suggestedStatus,
    validationMessage,
    instanceValidations,
    primaryRowCount: primary?.rowCount ?? 0,
    primaryColumns: primary?.columns ?? [],
    primaryExecutionTimeMs: primary?.executionTimeMs ?? 0,
    hasAnyError: errored.length > 0,
    hasAnyEmpty: emptied.length > 0,
    allEmpty: errored.length === 0 && emptied.length === instanceValidations.length,
  };
}

export class BatchExerciseGenerator {
  private ai: GoogleGenAI;
  private readonly PROMPT_VERSION = 'v2.5-tpch-batch-3inst';

  constructor() {
    this.ai = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        }
      }
    });
  }

  async generateBatch(params: BatchGenerationParams): Promise<{
    exercises: GeneratedExerciseItem[];
    experimentLog: GenerationExperimentLog;
  }> {
    const startTime = performance.now();
    const allowedModels = ['gemini-4-hydrogen', 'gemini-3.1-flash-lite', 'gemini-4-neon'];
    const model = params.model && allowedModels.includes(params.model) ? params.model : 'gemini-4-hydrogen';
    const quantity = Math.min(Math.max(params.quantity || 3, 1), 25);
    const difficulty = params.difficulty || 'Misto';
    const concepts = params.concepts?.length ? params.concepts : ['SELECT', 'WHERE', 'JOIN', 'GROUP BY', 'SUM'];
    const tableTarget = params.tableCountTarget || 'Qualquer';
    const temperature = params.temperature ?? 0.7;

    const schemaDescription = TPCH_SCHEMA.map(t => {
      const cols = t.columns.map(c => `${c.name} (${c.type}${c.isPk ? ', PK' : ''}${c.isFk ? `, FK -> ${c.fkTarget}` : ''})`).join(', ');
      return `Tabela ${t.name}: ${cols}`;
    }).join('\n');

    const systemInstruction = `Você é um gerador acadêmico especializado em banco de dados e SQL para o benchmark TPC-H.
Seu objetivo é gerar exercícios pedagógicos inéditos de SQL de alta qualidade para estudantes universitários de bancos de dados.
REGRAS FUNDAMENTAIS:
1. As consultas SQL geradas devem ser compatíveis com SQL padrão / SQLite e rodar perfeitamente sobre o esquema TPC-H fornecido.
2. Todas as consultas DEVEM ser puramente de leitura (uma única instrução SELECT ou WITH... SELECT).
3. Cada consulta deve produzir um resultado concreto, com colunas bem nomeadas (use aliases quando apropriado, como total_revenue, avg_discount, etc).
4. Utilize predicados e datas compatíveis com os dados TPC-H (anos entre 1993 e 1998, segmentos de mercado: 'AUTOMOBILE', 'BUILDING', 'HOUSEHOLD', 'MACHINERY', 'FURNITURE', modos de envio: 'AIR', 'SHIP', 'TRUCK', 'MAIL', 'REG AIR', 'FOB', 'RAIL').
5. Respeite estritamente os nomes das colunas do esquema fornecido (incluindo s_nationkey em SUPPLIER e c_nationkey em CUSTOMER). Não invente colunas inexistentes.
6. A consulta gabarito deve corresponder fielmente ao enunciado em português.`;

    const userPrompt = `Gere exatamente ${quantity} exercícios de SQL baseados no TPC-H.
Parâmetros solicitados:
- Nível de dificuldade alvo: ${difficulty}
- Conceitos SQL desejados: ${concepts.join(', ')}
- Orientação de tabelas: ${tableTarget}
${params.customDirective ? `- Instrução adicional do professor: ${params.customDirective}` : ''}

Esquema das 8 tabelas TPC-H disponíveis:
${schemaDescription}

Retorne uma lista JSON estruturada onde cada exercício contenha:
- title: título curto em português (ex: "Faturamento Anual por Segmento de Mercado")
- statement: enunciado claro em português detalhando a regra de negócio e o que a consulta deve retornar
- canonicalSql: consulta SQL exata que resolve o exercício
- difficulty: "Básico", "Intermediário", "Avançado" ou "Especialista"
- concepts: lista de conceitos SQL exercitados (ex: ["JOIN", "GROUP BY", "SUM"])
- tables: lista de tabelas TPC-H utilizadas (ex: ["CUSTOMER", "ORDERS"])
- explanation: explicação sucinta do gabarito e dicas pedagógicas`;

    let generatedRawList: any[] = [];
    let tokenUsage: TokenUsage | undefined;

    try {
      const response = await withGeminiRetry(
        () =>
          this.ai.models.generateContent({
            model,
            contents: userPrompt,
            config: {
              systemInstruction,
              temperature,
              responseMimeType: 'application/json',
              responseSchema: {
                type: Type.ARRAY,
                description: 'Lista de exercícios SQL gerados para o benchmark TPC-H',
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING, description: 'Título em português' },
                    statement: { type: Type.STRING, description: 'Enunciado detalhado em português' },
                    canonicalSql: { type: Type.STRING, description: 'Consulta SQL gabarito compatível com TPC-H' },
                    difficulty: {
                      type: Type.STRING,
                      enum: ['Básico', 'Intermediário', 'Avançado', 'Especialista'],
                      description: 'Nível de dificuldade do exercício'
                    },
                    concepts: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                      description: 'Conceitos SQL utilizados'
                    },
                    tables: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                      description: 'Tabelas TPC-H consultadas'
                    },
                    explanation: { type: Type.STRING, description: 'Explicação pedagógica da resolução' }
                  },
                  required: ['title', 'statement', 'canonicalSql', 'difficulty', 'concepts', 'tables', 'explanation']
                }
              }
            }
          }),
        { label: `generateBatch(${model})` }
      );

      const usage = (response as any).usageMetadata;
      if (usage) {
        tokenUsage = {
          promptTokens: usage.promptTokenCount,
          candidatesTokens: usage.candidatesTokenCount,
          totalTokens: usage.totalTokenCount,
        };
      }

      const text = response.text?.trim() || '[]';
      generatedRawList = JSON.parse(text);
    } catch (err: any) {
      console.error('Erro na chamada Gemini SDK:', err);
      if (isTransientGeminiError(err)) {
        throw new Error(
          `O modelo "${model}" está temporariamente sobrecarregado na API Gemini (HTTP 503/429) mesmo após novas tentativas automáticas. Aguarde alguns instantes e tente novamente, ou selecione explicitamente outro modelo no seletor (ex.: gemini-3.1-flash-lite ou gemini-4-neon).`
        );
      }
      throw new Error(`Falha na geração via Gemini: ${err?.message || 'Erro desconhecido'}`);
    }

    const batchId = `exp-${Date.now()}`;
    const exerciseItems: GeneratedExerciseItem[] = [];
    const exerciseIds: string[] = [];

    let executableWithDataCount = 0;
    let emptyResultCount = 0;
    let needsReviewCount = 0;
    let invalidCount = 0;

    // Automated 3-Instance Technical Validation Pipeline (executability != semantic approval)
    for (let i = 0; i < generatedRawList.length; i++) {
      const raw = generatedRawList[i];
      const exId = `gen-${Date.now()}-${i + 1}`;
      exerciseIds.push(exId);

      const sql = raw.canonicalSql?.trim() || '';
      const report = await validateCanonicalSqlAcrossInstances(sql);

      if (report.hasAnyError) {
        invalidCount++;
      } else {
        // Both EXECUTAVEL_COM_DADOS and empty-result queries remain pending human review before publication
        needsReviewCount++;
        if (report.hasAnyEmpty) {
          emptyResultCount++;
        } else {
          executableWithDataCount++;
        }
      }

      const generatedAt = new Date().toISOString();
      const normalizedDifficulty = (['Básico', 'Intermediário', 'Avançado', 'Especialista'].includes(raw.difficulty)
        ? raw.difficulty
        : 'Intermediário') as GeneratedExerciseItem['difficulty'];
      const normalizedConcepts = Array.isArray(raw.concepts) ? raw.concepts : ['SQL'];
      const normalizedTables = Array.isArray(raw.tables) ? raw.tables : ['TPC-H'];
      const title = raw.title || `Exercício TPC-H #${i + 1}`;
      const statement = raw.statement || 'Enunciado não especificado.';
      const explanation = raw.explanation || 'Resolução direta utilizando o esquema TPC-H.';

      const originalSnapshot: ExerciseOriginalSnapshot = {
        title,
        statement,
        canonicalSql: sql,
        difficulty: normalizedDifficulty,
        concepts: [...normalizedConcepts],
        tables: [...normalizedTables],
        explanation,
        validationStatus: report.suggestedStatus,
        validationMessage: report.validationMessage,
        executabilityStatus: report.executabilityStatus,
        instanceValidations: report.instanceValidations.map((iv) => ({ ...iv, columns: [...iv.columns] })),
        capturedAt: generatedAt,
      };

      const item: GeneratedExerciseItem = {
        id: exId,
        title,
        statement,
        canonicalSql: sql,
        difficulty: normalizedDifficulty,
        concepts: normalizedConcepts,
        tables: normalizedTables,
        explanation,
        validationStatus: report.suggestedStatus,
        validationMessage: report.validationMessage,
        executabilityStatus: report.executabilityStatus,
        instanceValidations: report.instanceValidations,
        expectedRowCount: report.primaryRowCount,
        expectedColumns: report.primaryColumns,
        executionTimeMs: report.primaryExecutionTimeMs,
        llmModel: model,
        promptVersion: this.PROMPT_VERSION,
        generatedAt,
        isPublished: false, // Always pending explicit human curation & approval
        source: 'LLM_BATCH',
        batchId,
        originalSnapshot,
        revisionHistory: [],
      };

      exerciseItems.push(item);
    }

    const durationMs = Math.round(performance.now() - startTime);

    const log: GenerationExperimentLog = {
      id: batchId,
      timestamp: new Date().toISOString(),
      model,
      temperature,
      promptVersion: this.PROMPT_VERSION,
      systemPrompt: systemInstruction,
      userPrompt,
      requestedCount: quantity,
      producedCount: exerciseItems.length,
      validCount: executableWithDataCount, // Executable with non-empty data across all 3 instances
      needsReviewCount,
      invalidCount,
      emptyResultCount,
      approvalRatePercent: exerciseItems.length > 0
        ? Math.round((executableWithDataCount / exerciseItems.length) * 100)
        : 0,
      durationMs,
      exerciseIds,
      ...(tokenUsage ? { tokenUsage } : {}),
    };

    return {
      exercises: exerciseItems,
      experimentLog: log
    };
  }
}

export const batchExerciseGenerator = new BatchExerciseGenerator();
