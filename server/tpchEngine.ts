import initSqlJs, { Database } from 'sql.js';
import { Worker } from 'node:worker_threads';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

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

export interface QueryExecutionResult {
  columns: string[];
  values: any[][];
  rowCount: number;
  executionTimeMs: number;
  error?: string;
  timedOut?: boolean;
  truncated?: boolean;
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

export interface TpchInstance {
  id: string;
  name: string;
  description: string;
  seed: number;
  differencesSummary: string;
  edgeCases: string[];
  db: Database;
  exportedBytes: Uint8Array;
}

export const TPCH_DATASET_NOTICE =
  'Dados sintéticos determinísticos gerados via PRNG (LCG) em SQLite para fins educacionais e experimentais. NÃO são provenientes do utilitário oficial dbgen do TPC-H. As 3 instâncias possuem sementes fixas (101, 202, 303) e devem permanecer congeladas durante toda a coleta experimental do TCC.';

export const TPCH_SCHEMA: TableMeta[] = [
  {
    name: 'REGION',
    description: 'Regiões geográficas globais do benchmark',
    primaryKey: ['r_regionkey'],
    columns: [
      { name: 'r_regionkey', type: 'INTEGER', isPk: true, description: 'Identificador único da região' },
      { name: 'r_name', type: 'VARCHAR(25)', description: 'Nome da região (ex: AMERICA, EUROPE, ASIA)' },
      { name: 'r_comment', type: 'VARCHAR(152)', description: 'Comentários e descrições da região' }
    ],
    foreignKeys: []
  },
  {
    name: 'NATION',
    description: 'Nações vinculadas a cada região',
    primaryKey: ['n_nationkey'],
    columns: [
      { name: 'n_nationkey', type: 'INTEGER', isPk: true, description: 'Identificador único da nação' },
      { name: 'n_name', type: 'VARCHAR(25)', description: 'Nome da nação (ex: BRAZIL, UNITED STATES)' },
      { name: 'n_regionkey', type: 'INTEGER', isFk: true, fkTarget: 'REGION.r_regionkey', description: 'Chave estrangeira para REGION' },
      { name: 'n_comment', type: 'VARCHAR(152)', description: 'Comentários sobre a nação' }
    ],
    foreignKeys: [
      { column: 'n_regionkey', refTable: 'REGION', refColumn: 'r_regionkey' }
    ]
  },
  {
    name: 'SUPPLIER',
    description: 'Fornecedores de peças e componentes',
    primaryKey: ['s_suppkey'],
    columns: [
      { name: 's_suppkey', type: 'INTEGER', isPk: true, description: 'Identificador único do fornecedor' },
      { name: 's_name', type: 'VARCHAR(25)', description: 'Nome comercial do fornecedor' },
      { name: 's_address', type: 'VARCHAR(40)', description: 'Endereço físico' },
      { name: 's_nationkey', type: 'INTEGER', isFk: true, fkTarget: 'NATION.n_nationkey', description: 'Nação do fornecedor' },
      { name: 's_phone', type: 'VARCHAR(15)', description: 'Telefone de contato' },
      { name: 's_acctbal', type: 'DECIMAL(15,2)', description: 'Saldo da conta do fornecedor' },
      { name: 's_comment', type: 'VARCHAR(101)', description: 'Observações do fornecedor' }
    ],
    foreignKeys: [
      { column: 's_nationkey', refTable: 'NATION', refColumn: 'n_nationkey' }
    ]
  },
  {
    name: 'CUSTOMER',
    description: 'Clientes comerciais cadastrados',
    primaryKey: ['c_custkey'],
    columns: [
      { name: 'c_custkey', type: 'INTEGER', isPk: true, description: 'Identificador único do cliente' },
      { name: 'c_name', type: 'VARCHAR(25)', description: 'Nome do cliente' },
      { name: 'c_address', type: 'VARCHAR(40)', description: 'Endereço físico' },
      { name: 'c_nationkey', type: 'INTEGER', isFk: true, fkTarget: 'NATION.n_nationkey', description: 'Nação de residência' },
      { name: 'c_phone', type: 'VARCHAR(15)', description: 'Telefone do cliente' },
      { name: 'c_acctbal', type: 'DECIMAL(15,2)', description: 'Saldo da conta do cliente' },
      { name: 'c_mktsegment', type: 'VARCHAR(10)', description: 'Segmento de mercado (AUTOMOBILE, BUILDING, etc)' },
      { name: 'c_comment', type: 'VARCHAR(117)', description: 'Comentários sobre o cliente' }
    ],
    foreignKeys: [
      { column: 'c_nationkey', refTable: 'NATION', refColumn: 'n_nationkey' }
    ]
  },
  {
    name: 'PART',
    description: 'Catálogo de peças e produtos industriais',
    primaryKey: ['p_partkey'],
    columns: [
      { name: 'p_partkey', type: 'INTEGER', isPk: true, description: 'Identificador da peça' },
      { name: 'p_name', type: 'VARCHAR(55)', description: 'Nome da peça' },
      { name: 'p_mfgr', type: 'VARCHAR(25)', description: 'Fabricante da peça' },
      { name: 'p_brand', type: 'VARCHAR(10)', description: 'Marca da peça' },
      { name: 'p_type', type: 'VARCHAR(25)', description: 'Tipo da peça (ex: PROMO POLISHED BRASS)' },
      { name: 'p_size', type: 'INTEGER', description: 'Tamanho da peça (1 a 50)' },
      { name: 'p_container', type: 'VARCHAR(10)', description: 'Tipo de recipiente (JUMBO BOX, SM CASE)' },
      { name: 'p_retailprice', type: 'DECIMAL(15,2)', description: 'Preço de tabela no varejo' },
      { name: 'p_comment', type: 'VARCHAR(23)', description: 'Comentários da peça' }
    ],
    foreignKeys: []
  },
  {
    name: 'PARTSUPP',
    description: 'Relacionamento n:n entre peças e fornecedores com estoque e custo',
    primaryKey: ['ps_partkey', 'ps_suppkey'],
    columns: [
      { name: 'ps_partkey', type: 'INTEGER', isPk: true, isFk: true, fkTarget: 'PART.p_partkey', description: 'Chave da peça' },
      { name: 'ps_suppkey', type: 'INTEGER', isPk: true, isFk: true, fkTarget: 'SUPPLIER.s_suppkey', description: 'Chave do fornecedor' },
      { name: 'ps_availqty', type: 'INTEGER', description: 'Quantidade disponível em estoque' },
      { name: 'ps_supplycost', type: 'DECIMAL(15,2)', description: 'Custo unitário de fornecimento' },
      { name: 'ps_comment', type: 'VARCHAR(199)', description: 'Comentários de estoque' }
    ],
    foreignKeys: [
      { column: 'ps_partkey', refTable: 'PART', refColumn: 'p_partkey' },
      { column: 'ps_suppkey', refTable: 'SUPPLIER', refColumn: 's_suppkey' }
    ]
  },
  {
    name: 'ORDERS',
    description: 'Pedidos de compra realizados pelos clientes',
    primaryKey: ['o_orderkey'],
    columns: [
      { name: 'o_orderkey', type: 'INTEGER', isPk: true, description: 'Identificador do pedido' },
      { name: 'o_custkey', type: 'INTEGER', isFk: true, fkTarget: 'CUSTOMER.c_custkey', description: 'Chave do cliente' },
      { name: 'o_orderstatus', type: 'CHAR(1)', description: 'Status do pedido (O: Aberto, F: Finalizado, P: Pendente)' },
      { name: 'o_totalprice', type: 'DECIMAL(15,2)', description: 'Valor total do pedido' },
      { name: 'o_orderdate', type: 'DATE', description: 'Data do pedido (YYYY-MM-DD)' },
      { name: 'o_orderpriority', type: 'VARCHAR(15)', description: 'Prioridade (1-URGENT, 2-HIGH, 3-MEDIUM, 4-NOT SPECIFIED, 5-LOW)' },
      { name: 'o_clerk', type: 'VARCHAR(15)', description: 'Atendente que registrou o pedido' },
      { name: 'o_shippriority', type: 'INTEGER', description: 'Prioridade de envio (0)' },
      { name: 'o_comment', type: 'VARCHAR(79)', description: 'Comentários do pedido' }
    ],
    foreignKeys: [
      { column: 'o_custkey', refTable: 'CUSTOMER', refColumn: 'c_custkey' }
    ]
  },
  {
    name: 'LINEITEM',
    description: 'Itens de cada pedido, detalhes de entrega e faturamento',
    primaryKey: ['l_orderkey', 'l_linenumber'],
    columns: [
      { name: 'l_orderkey', type: 'INTEGER', isPk: true, isFk: true, fkTarget: 'ORDERS.o_orderkey', description: 'Identificador do pedido' },
      { name: 'l_partkey', type: 'INTEGER', isFk: true, fkTarget: 'PART.p_partkey', description: 'Identificador da peça' },
      { name: 'l_suppkey', type: 'INTEGER', isFk: true, fkTarget: 'SUPPLIER.s_suppkey', description: 'Identificador do fornecedor' },
      { name: 'l_linenumber', type: 'INTEGER', isPk: true, description: 'Número do item dentro do pedido' },
      { name: 'l_quantity', type: 'DECIMAL(15,2)', description: 'Quantidade encomendada' },
      { name: 'l_extendedprice', type: 'DECIMAL(15,2)', description: 'Preço total do item (quantidade * preço unitário)' },
      { name: 'l_discount', type: 'DECIMAL(15,2)', description: 'Desconto aplicado (ex: 0.05 = 5%)' },
      { name: 'l_tax', type: 'DECIMAL(15,2)', description: 'Taxa / Imposto (ex: 0.08 = 8%)' },
      { name: 'l_returnflag', type: 'CHAR(1)', description: 'Flag de devolução (R: Devolvido, A: Aceito, N: Não devolvido)' },
      { name: 'l_linestatus', type: 'CHAR(1)', description: 'Status da linha (O: Aberto, F: Finalizado)' },
      { name: 'l_shipdate', type: 'DATE', description: 'Data de envio' },
      { name: 'l_commitdate', type: 'DATE', description: 'Data de compromisso' },
      { name: 'l_receiptdate', type: 'DATE', description: 'Data de recebimento' },
      { name: 'l_shipinstruct', type: 'VARCHAR(25)', description: 'Instruções de envio (DELIVER IN PERSON, TAKE BACK RETURN)' },
      { name: 'l_shipmode', type: 'VARCHAR(10)', description: 'Modo de envio (AIR, SHIP, TRUCK, MAIL, REG AIR, FOB, RAIL)' },
      { name: 'l_comment', type: 'VARCHAR(44)', description: 'Comentários do item' }
    ],
    foreignKeys: [
      { column: 'l_orderkey', refTable: 'ORDERS', refColumn: 'o_orderkey' },
      { column: 'l_partkey', refTable: 'PART', refColumn: 'p_partkey' },
      { column: 'l_suppkey', refTable: 'SUPPLIER', refColumn: 's_suppkey' }
    ]
  }
];

/**
 * Strips SQL comments (-- and block comments) and replaces string literal contents
 * with empty quotes ('') while preserving structural SQL tokens, identifiers, and parentheses.
 * Returns { codeOnly, hasUnclosedBlockComment, hasUnclosedString }.
 */
export function stripSqlCommentsAndStrings(sql: string): {
  codeOnly: string;
  hasUnclosedBlockComment: boolean;
  hasUnclosedString: boolean;
} {
  let out = '';
  let i = 0;
  const n = sql.length;
  let hasUnclosedBlockComment = false;
  let hasUnclosedString = false;

  while (i < n) {
    const ch = sql[i];
    const next = i + 1 < n ? sql[i + 1] : '';

    // Line comment -- ... \n
    if (ch === '-' && next === '-') {
      i += 2;
      while (i < n && sql[i] !== '\n') i++;
      out += ' ';
      continue;
    }

    // Block comment /* ... */
    if (ch === '/' && next === '*') {
      i += 2;
      let closed = false;
      while (i < n) {
        if (sql[i] === '*' && i + 1 < n && sql[i + 1] === '/') {
          i += 2;
          closed = true;
          break;
        }
        i++;
      }
      if (!closed) hasUnclosedBlockComment = true;
      out += ' ';
      continue;
    }

    // Single-quoted string literal '...'
    if (ch === "'") {
      i++;
      let closed = false;
      while (i < n) {
        if (sql[i] === "'") {
          if (i + 1 < n && sql[i + 1] === "'") {
            i += 2; // escaped quote
            continue;
          }
          i++;
          closed = true;
          break;
        }
        i++;
      }
      if (!closed) hasUnclosedString = true;
      out += "''";
      continue;
    }

    // Double-quoted identifier "..."
    if (ch === '"') {
      let ident = '"';
      i++;
      let closed = false;
      while (i < n) {
        if (sql[i] === '"') {
          ident += '"';
          if (i + 1 < n && sql[i + 1] === '"') {
            ident += '"';
            i += 2;
            continue;
          }
          i++;
          closed = true;
          break;
        }
        ident += sql[i];
        i++;
      }
      if (!closed) hasUnclosedString = true;
      out += ident;
      continue;
    }

    out += ch;
    i++;
  }

  return { codeOnly: out, hasUnclosedBlockComment, hasUnclosedString };
}

class TpchEngineManager {
  private SQL: any = null;
  private instances: Map<string, TpchInstance> = new Map();
  private initialized = false;

  // Isolated read-only worker thread state
  private worker: Worker | null = null;
  private workerReadyPromise: Promise<void> | null = null;
  private requestCounter = 0;
  private execQueue: Promise<any> = Promise.resolve();
  private readonly DEFAULT_TIMEOUT_MS = 2000;
  private readonly DEFAULT_MAX_ROWS = 5000;

  async init() {
    if (this.initialized) return;
    this.SQL = await initSqlJs();

    // Create 3 deterministic benchmark instances (preserved seeds: 101, 202, 303)
    const inst1 = this.createInstance(
      'inst-1',
      'TPC-H Instância 1 (Padrão)',
      'Base de dados sintética principal (seed 101) com distribuição equilibrada, 5 clientes sem pedidos e saldo negativo de fronteira.',
      101,
      'Distribuição padrão (seed 101); 5 clientes sem pedidos (c_custkey 36–40); saldo negativo de fronteira em CUSTOMER.',
      [
        '5 clientes sem pedidos vinculados em ORDERS (c_custkey 36–40) para testar LEFT JOIN e NOT EXISTS',
        'Saldo negativo explícito (c_acctbal = -500.00 em c_custkey = 37)'
      ]
    );
    this.instances.set('inst-1', inst1);

    const inst2 = this.createInstance(
      'inst-2',
      'TPC-H Instância 2 (Alternativa)',
      'Base sintética alternativa (seed 202) com datas e volumes variados, 7 clientes sem pedidos, empate de saldos e valor NULL em comentário.',
      202,
      'Distribuição alternativa (seed 202); 7 clientes sem pedidos (c_custkey 34–40); empate exato em SUPPLIER.s_acctbal (2500.00); comentário NULL em CUSTOMER; data de fronteira 1995-03-15.',
      [
        '7 clientes sem pedidos vinculados em ORDERS (c_custkey 34–40)',
        'Empate exato em SUPPLIER.s_acctbal = 2500.00 (fornecedores 19 e 20) para testar ordenação com empates',
        'Atributo c_comment = NULL em c_custkey = 36 para testar tratamento de NULL',
        'Data exata de fronteira o_orderdate = 1995-03-15 no pedido 15'
      ]
    );
    this.instances.set('inst-2', inst2);

    const inst3 = this.createInstance(
      'inst-3',
      'TPC-H Instância 3 (Casos de Borda)',
      'Base sintética de estresse (seed 303) com 9 clientes sem pedidos, descontos/impostos zerados, valores NULL, multiplicidades e empates de preço.',
      303,
      'Base de casos de borda (seed 303); 9 clientes sem pedidos (c_custkey 32–40); c_acctbal = 0.00; comentários NULL em CUSTOMER e LINEITEM; empates em PART.p_retailprice (1500.00); itens unitários com desconto e imposto 0.0.',
      [
        '9 clientes sem pedidos vinculados em ORDERS (c_custkey 32–40)',
        'Valor de fronteira c_acctbal = 0.00 em c_custkey = 38 e c_comment = NULL em c_custkey 38 e 39',
        'Empate exato em PART (p_retailprice = 1500.00 e p_size = 25 em p_partkey 28 e 29) para testar multiplicidades e empates',
        'Itens com l_quantity = 1, l_discount = 0.0 e l_tax = 0.0 (l_linenumber = 1) e l_comment = NULL (l_linenumber = 2)'
      ]
    );
    this.instances.set('inst-3', inst3);

    this.initialized = true;
  }

  private createInstance(
    id: string,
    name: string,
    description: string,
    seed: number,
    differencesSummary: string,
    edgeCases: string[]
  ): TpchInstance {
    const db = new this.SQL.Database();

    // Enable strict foreign key enforcement during creation & seeding
    db.run('PRAGMA foreign_keys = ON;');

    // Create official 8 TPC-H tables with standard s_nationkey / c_nationkey naming
    db.run(`
      CREATE TABLE REGION (
        r_regionkey INTEGER PRIMARY KEY,
        r_name TEXT NOT NULL,
        r_comment TEXT
      );

      CREATE TABLE NATION (
        n_nationkey INTEGER PRIMARY KEY,
        n_name TEXT NOT NULL,
        n_regionkey INTEGER NOT NULL,
        n_comment TEXT,
        FOREIGN KEY (n_regionkey) REFERENCES REGION(r_regionkey)
      );

      CREATE TABLE SUPPLIER (
        s_suppkey INTEGER PRIMARY KEY,
        s_name TEXT NOT NULL,
        s_address TEXT,
        s_nationkey INTEGER NOT NULL,
        s_phone TEXT,
        s_acctbal REAL,
        s_comment TEXT,
        FOREIGN KEY (s_nationkey) REFERENCES NATION(n_nationkey)
      );

      CREATE TABLE CUSTOMER (
        c_custkey INTEGER PRIMARY KEY,
        c_name TEXT NOT NULL,
        c_address TEXT,
        c_nationkey INTEGER NOT NULL,
        c_phone TEXT,
        c_acctbal REAL,
        c_mktsegment TEXT,
        c_comment TEXT,
        FOREIGN KEY (c_nationkey) REFERENCES NATION(n_nationkey)
      );

      CREATE TABLE PART (
        p_partkey INTEGER PRIMARY KEY,
        p_name TEXT NOT NULL,
        p_mfgr TEXT,
        p_brand TEXT,
        p_type TEXT,
        p_size INTEGER,
        p_container TEXT,
        p_retailprice REAL,
        p_comment TEXT
      );

      CREATE TABLE PARTSUPP (
        ps_partkey INTEGER NOT NULL,
        ps_suppkey INTEGER NOT NULL,
        ps_availqty INTEGER,
        ps_supplycost REAL,
        ps_comment TEXT,
        PRIMARY KEY (ps_partkey, ps_suppkey),
        FOREIGN KEY (ps_partkey) REFERENCES PART(p_partkey),
        FOREIGN KEY (ps_suppkey) REFERENCES SUPPLIER(s_suppkey)
      );

      CREATE TABLE ORDERS (
        o_orderkey INTEGER PRIMARY KEY,
        o_custkey INTEGER NOT NULL,
        o_orderstatus TEXT,
        o_totalprice REAL,
        o_orderdate TEXT,
        o_orderpriority TEXT,
        o_clerk TEXT,
        o_shippriority INTEGER,
        o_comment TEXT,
        FOREIGN KEY (o_custkey) REFERENCES CUSTOMER(c_custkey)
      );

      CREATE TABLE LINEITEM (
        l_orderkey INTEGER NOT NULL,
        l_partkey INTEGER NOT NULL,
        l_suppkey INTEGER NOT NULL,
        l_linenumber INTEGER NOT NULL,
        l_quantity REAL,
        l_extendedprice REAL,
        l_discount REAL,
        l_tax REAL,
        l_returnflag TEXT,
        l_linestatus TEXT,
        l_shipdate TEXT,
        l_commitdate TEXT,
        l_receiptdate TEXT,
        l_shipinstruct TEXT,
        l_shipmode TEXT,
        l_comment TEXT,
        PRIMARY KEY (l_orderkey, l_linenumber),
        FOREIGN KEY (l_orderkey) REFERENCES ORDERS(o_orderkey),
        FOREIGN KEY (l_partkey) REFERENCES PART(p_partkey),
        FOREIGN KEY (l_suppkey) REFERENCES SUPPLIER(s_suppkey)
      );
    `);

    // Seed synthetic data deterministically based on seed
    this.populateData(db, seed);

    // Verify referential integrity after seeding
    const fkCheck = db.exec('PRAGMA foreign_key_check;');
    if (fkCheck.length > 0 && fkCheck[0].values.length > 0) {
      throw new Error(`Violação de integridade referencial detectada na instância ${id} (seed ${seed}).`);
    }

    const exportedBytes = db.export();
    return { id, name, description, seed, differencesSummary, edgeCases, db, exportedBytes };
  }

  private populateData(db: Database, seed: number) {
    // 5 Regions
    db.run(`
      INSERT INTO REGION VALUES 
      (0, 'AFRICA', 'larghly regular requests according to the'),
      (1, 'AMERICA', 'hs use ironic, even requests. s'),
      (2, 'ASIA', 'ges. thinly even pinto beans wake silent, regular id'),
      (3, 'EUROPE', 'ly final courts cajole furiously blithely blithely bold dependencies!'),
      (4, 'MIDDLE EAST', 'uickly unusual, regular packages care slyly');
    `);

    // 25 Nations
    db.run(`
      INSERT INTO NATION VALUES
      (0, 'ALGERIA', 0, ' haggle. carefully final white horse'),
      (1, 'ARGENTINA', 1, 'al foxes promise slyly according to the regular accounts'),
      (2, 'BRAZIL', 1, 'y alongside of the pending deposits. carefully special packages'),
      (3, 'CANADA', 1, 'eas hang fly сле regular, regular pack'),
      (4, 'EGYPT', 4, 'y above the carefully unusual theodolites. regular foxes'),
      (5, 'ETHIOPIA', 0, 'ven packages wake quickly. ev'),
      (6, 'FRANCE', 3, 'refully final requests. slyly elite accounts'),
      (7, 'GERMANY', 3, 'l platelets. regular accounts x-ray: unusual, regular flagships'),
      (8, 'INDIA', 2, 'ss excuses cajole slyly across the packages'),
      (9, 'INDONESIA', 2, 'slyly express excuses. furiously ironic dolphins'),
      (10, 'IRAN', 4, 'carefully express accounts wake blithely'),
      (11, 'IRAQ', 4, 'packages boost carefully special deposits'),
      (12, 'JAPAN', 2, 'bold instructions detect quickly blithely pending accounts'),
      (13, 'JORDAN', 4, 'furiously pending packages cajole blithely special deposits'),
      (14, 'KENYA', 0, 'pending accounts sleep slyly regular requests'),
      (15, 'MOROCCO', 0, 'carefully special packages detect requests'),
      (16, 'MOZAMBIQUE', 0, 'slyly express foxes boost carefully regular courts'),
      (17, 'PERU', 1, 'deposits sleep slyly unusual foxes. bold instructions'),
      (18, 'CHINA', 2, 'cajole furiously blithely regular, express dependencies'),
      (19, 'ROMANIA', 3, 'regular, regular requests sleep quickly'),
      (20, 'SAUDI ARABIA', 4, 'ts. silent requests boost slyly pending packages'),
      (21, 'VIETNAM', 2, 'furiously regular requests detect blithely pending requests'),
      (22, 'RUSSIA', 3, 'unusual requests detect quickly blithely bold deposits'),
      (23, 'UNITED KINGDOM', 3, 'carefully express instructions wake express'),
      (24, 'UNITED STATES', 1, 'express excuses cajole slyly across the even packages');
    `);

    // Deterministic LCG PRNG (synthetic, NOT official dbgen)
    let s = seed;
    const rnd = () => {
      s = (s * 9301 + 49297) % 233280;
      return s / 233280;
    };

    const mktSegments = ['AUTOMOBILE', 'BUILDING', 'HOUSEHOLD', 'MACHINERY', 'FURNITURE'];
    const priorities = ['1-URGENT', '2-HIGH', '3-MEDIUM', '4-NOT SPECIFIED', '5-LOW'];
    const shipModes = ['AIR', 'SHIP', 'TRUCK', 'MAIL', 'REG AIR', 'FOB', 'RAIL'];
    const orderStatuses = ['O', 'F', 'P'];
    const containers = ['SM CASE', 'SM BOX', 'SM BAG', 'MED BAG', 'MED BOX', 'JUMBO BOX', 'JUMBO CASE'];
    const types = ['STANDARD POLISHED BRASS', 'SMALL BRUSHED COPPER', 'PROMO BURNISHED TIN', 'LARGE ANODIZED STEEL', 'ECONOMY PLATED NICKEL'];

    // 20 Suppliers
    for (let i = 1; i <= 20; i++) {
      const nationKey = Math.floor(rnd() * 25);
      let acctbal = Number((rnd() * 10000 - 1500).toFixed(2));
      const phone = `55-11-9${Math.floor(10000000 + rnd() * 89999999)}`;

      // Edge case (inst-2): exact tie on s_acctbal for suppliers 19 & 20
      if (seed === 202 && (i === 19 || i === 20)) {
        acctbal = 2500.0;
      }

      db.run(
        `INSERT INTO SUPPLIER VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [i, `Supplier#0000000${i}`, `${100 + i} Industrial Avenue, Sector ${i % 5}`, nationKey, phone, acctbal, `Reliable supplier tier ${i % 3 + 1}`]
      );
    }

    // 30 Parts
    for (let i = 1; i <= 30; i++) {
      const type = types[i % types.length];
      const container = containers[i % containers.length];
      let size = Math.floor(rnd() * 50) + 1;
      let price = Number((900 + rnd() * 1100).toFixed(2));

      // Edge case (inst-3): exact tie on p_retailprice & p_size for parts 28 & 29
      if (seed === 303 && (i === 28 || i === 29)) {
        price = 1500.0;
        size = 25;
      }

      db.run(
        `INSERT INTO PART VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [i, `Part description for #${i}`, `Manufacturer#${(i % 5) + 1}`, `Brand#${(i % 5) + 1}`, type, size, container, price, `High grade component`]
      );
    }

    // PARTSUPP: each part with 2 suppliers
    for (let p = 1; p <= 30; p++) {
      const numSupp = 2;
      for (let j = 0; j < numSupp; j++) {
        const suppKey = ((p + j) % 20) + 1;
        const availQty = Math.floor(rnd() * 800) + 50;
        const supplyCost = Number((400 + rnd() * 500).toFixed(2));
        try {
          db.run(
            `INSERT INTO PARTSUPP VALUES (?, ?, ?, ?, ?)`,
            [p, suppKey, availQty, supplyCost, `Stock available in regional hub`]
          );
        } catch {
          // ignore duplicate pk
        }
      }
    }

    // 40 Customers
    for (let i = 1; i <= 40; i++) {
      const nationKey = (i * 3 + seed) % 25;
      const mkt = mktSegments[i % mktSegments.length];
      let acctbal = Number((rnd() * 9500 - 1000).toFixed(2));
      const phone = `1${nationKey}-800-${Math.floor(100000 + rnd() * 899999)}`;
      let comment: string | null = `Enterprise account segment ${mkt}`;

      // Controlled boundary values & NULLs on non-AUTOMOBILE accounts (preserves AUTOMOBILE distribution for tc-seed-2)
      if (seed === 101 && i === 37) {
        acctbal = -500.0;
      } else if (seed === 202 && i === 36) {
        comment = null;
      } else if (seed === 303 && i === 38) {
        acctbal = 0.0;
        comment = null;
      } else if (seed === 303 && i === 39) {
        comment = null;
      }

      db.run(
        `INSERT INTO CUSTOMER VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [i, `Customer#0000000${i}`, `${i * 12} Harbor St, Suite ${i}`, nationKey, phone, acctbal, mkt, comment]
      );
    }

    // 70 Orders
    // Reserve upper customer keys without orders (orphan customers) to test LEFT JOIN / NOT EXISTS:
    // inst-1: 36..40 (5 orphans), inst-2: 34..40 (7 orphans), inst-3: 32..40 (9 orphans)
    const maxOrderCustKey = seed === 101 ? 35 : seed === 202 ? 33 : 31;

    for (let o = 1; o <= 70; o++) {
      const custKey = Math.floor(rnd() * maxOrderCustKey) + 1;
      const status = orderStatuses[o % orderStatuses.length];
      const prio = priorities[o % priorities.length];
      const year = 1993 + (o % 6);
      const month = String(1 + (o % 12)).padStart(2, '0');
      const day = String(1 + ((o * 7 + seed) % 28)).padStart(2, '0');
      const orderDate = seed === 202 && o === 15 ? '1995-03-15' : `${year}-${month}-${day}`;
      const clerk = `Clerk#00000000${(o % 9) + 1}`;

      db.run(
        `INSERT INTO ORDERS VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [o, custKey, status, 0.0, orderDate, prio, clerk, 0, `Order notes for invoice ${o}`]
      );

      // 1 to 3 Lineitems per order
      const lineCount = (o % 3) + 1;
      let orderTotal = 0;
      for (let l = 1; l <= lineCount; l++) {
        const partKey = ((o + l) % 30) + 1;
        const suppKey = ((partKey + l) % 20) + 1;
        const qty = seed === 303 && l === 1 ? 1 : Math.floor(rnd() * 45) + 5;
        const unitPrice = 900 + (partKey * 15);
        const extPrice = Number((qty * unitPrice).toFixed(2));
        const discount = seed === 303 && l === 1 ? 0.0 : Number((Math.floor(rnd() * 10) / 100).toFixed(2));
        const tax = seed === 303 && l === 1 ? 0.0 : Number((Math.floor(rnd() * 8) / 100).toFixed(2));
        const returnFlag = (o + l) % 7 === 0 ? 'R' : (o + l) % 2 === 0 ? 'A' : 'N';
        const lineStatus = status === 'F' ? 'F' : 'O';

        const shipDay = Math.min(28, Number(day) + 5);
        const shipDate = `${year}-${month}-${String(shipDay).padStart(2, '0')}`;
        const commitDate = `${year}-${month}-${String(Math.min(28, shipDay + 10)).padStart(2, '0')}`;
        const receiptDate = `${year}-${month}-${String(Math.min(28, shipDay + 15)).padStart(2, '0')}`;
        const mode = shipModes[(o + l) % shipModes.length];
        const lineComment: string | null = seed === 303 && l === 2 ? null : `Item #${l} tracking`;

        const lineNet = extPrice * (1 - discount) * (1 + tax);
        orderTotal += lineNet;

        db.run(
          `INSERT INTO LINEITEM VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            o, partKey, suppKey, l, qty, extPrice, discount, tax,
            returnFlag, lineStatus, shipDate, commitDate, receiptDate,
            'DELIVER IN PERSON', mode, lineComment
          ]
        );
      }

      db.run(
        `UPDATE ORDERS SET o_totalprice = ? WHERE o_orderkey = ?`,
        [Number(orderTotal.toFixed(2)), o]
      );
    }
  }

  private getRowCountsForDb(db: Database): Record<string, number> {
    const counts: Record<string, number> = {};
    for (const t of TPCH_SCHEMA) {
      try {
        const res = db.exec(`SELECT COUNT(*) FROM ${t.name}`);
        counts[t.name] = Number(res[0]?.values[0]?.[0] ?? 0);
      } catch {
        counts[t.name] = 0;
      }
    }
    return counts;
  }

  getInstances(): TpchInstanceInfo[] {
    return Array.from(this.instances.values()).map(inst => ({
      id: inst.id,
      name: inst.name,
      description: inst.description,
      seed: inst.seed,
      isSynthetic: true,
      dataOrigin: 'PRNG sintético determinístico (LCG) — não proveniente do dbgen oficial TPC-H',
      differencesSummary: inst.differencesSummary,
      edgeCases: inst.edgeCases,
      rowCounts: this.getRowCountsForDb(inst.db),
    }));
  }

  getInstance(id = 'inst-1'): TpchInstance {
    const inst = this.instances.get(id);
    if (!inst) {
      return this.instances.get('inst-1')!;
    }
    return inst;
  }

  getSchema(): TableMeta[] {
    const inst1 = this.getInstance('inst-1');
    return TPCH_SCHEMA.map(table => {
      try {
        const res = inst1.db.exec(`SELECT COUNT(*) as count FROM ${table.name}`);
        const count = res[0]?.values[0]?.[0] as number;
        return { ...table, rowCount: count ?? 0 };
      } catch {
        return { ...table, rowCount: 0 };
      }
    });
  }

  async getTableSample(tableName: string, instanceId = 'inst-1', limit = 10): Promise<QueryExecutionResult> {
    const safeTable = tableName.toUpperCase().replace(/[^A-Z_]/g, '');
    const valid = TPCH_SCHEMA.some(t => t.name === safeTable);
    if (!valid) {
      return { columns: [], values: [], rowCount: 0, executionTimeMs: 0, error: `Tabela inválida: ${tableName}` };
    }
    return this.executeQuery(`SELECT * FROM ${safeTable} LIMIT ${limit}`, instanceId);
  }

  /**
   * Security validator:
   * - Strips leading & inline SQL comments (-- and block comments) and string literal contents before lexical inspection.
   * - Accepts valid queries starting with SQL comments followed by SELECT or WITH.
   * - Rejects multi-statement SQL (any semicolon followed by another statement).
   * - Blocks DML/DDL/administrative keywords outside string literals and comments.
   */
  validateQuerySecurity(sql: string): { valid: boolean; reason?: string } {
    const trimmed = sql.trim();
    if (!trimmed) {
      return { valid: false, reason: 'Consulta SQL não pode estar vazia.' };
    }

    if (trimmed.length > 5000) {
      return { valid: false, reason: 'Consulta SQL excede o limite máximo permitido (5.000 caracteres).' };
    }

    const { codeOnly, hasUnclosedBlockComment } = stripSqlCommentsAndStrings(trimmed);

    if (hasUnclosedBlockComment) {
      return { valid: false, reason: 'Comentário de bloco SQL (/* ... */) não foi fechado.' };
    }

    const cleanedCode = codeOnly.trim();
    if (!cleanedCode) {
      return { valid: false, reason: 'Consulta SQL contém apenas comentários, sem nenhuma instrução executável.' };
    }

    // Enforce single statement: remove at most one trailing semicolon, then reject any remaining semicolon
    const withoutTrailingSemi = cleanedCode.replace(/;\s*$/, '');
    if (withoutTrailingSemi.includes(';')) {
      return {
        valid: false,
        reason: 'Apenas uma única instrução SQL de leitura é permitida por execução (múltiplos comandos separados por ";" foram bloqueados).'
      };
    }

    // Check destructive/administrative commands ONLY in code (outside strings and comments)
    const forbiddenKeywords = [
      /\bINSERT\b/i,
      /\bUPDATE\b/i,
      /\bDELETE\b/i,
      /\bDROP\b/i,
      /\bALTER\b/i,
      /\bTRUNCATE\b/i,
      /\bCREATE\b/i,
      /\bREPLACE\b/i,
      /\bATTACH\b/i,
      /\bDETACH\b/i,
      /\bREINDEX\b/i,
      /\bVACUUM\b/i,
      /\bPRAGMA\b/i,
      /\bEXEC\b/i,
      /\bGRANT\b/i,
      /\bREVOKE\b/i,
      /\bBEGIN\b/i,
      /\bCOMMIT\b/i,
      /\bROLLBACK\b/i,
      /\bSAVEPOINT\b/i,
      /\bRELEASE\b/i,
    ];

    for (const kw of forbiddenKeywords) {
      if (kw.test(withoutTrailingSemi)) {
        return {
          valid: false,
          reason: `Comando não permitido por segurança educacional: ${kw.source.replace(/\\b/g, '')}. Apenas uma única consulta de leitura (SELECT / WITH) é autorizada.`
        };
      }
    }

    // Query (after stripping comments) must start with SELECT or WITH
    const upperStart = withoutTrailingSemi.toUpperCase();
    if (!/^(SELECT|WITH)\b/.test(upperStart)) {
      return {
        valid: false,
        reason: 'A consulta deve ser exclusivamente de leitura, iniciando com SELECT ou WITH (CTE).'
      };
    }

    return { valid: true };
  }

  private async ensureWorker(): Promise<Worker> {
    if (this.worker && this.workerReadyPromise) {
      await this.workerReadyPromise;
      return this.worker;
    }

    const buffers: Record<string, Uint8Array> = {};
    for (const [id, inst] of this.instances.entries()) {
      buffers[id] = inst.exportedBytes;
    }

    const workerPath = path.resolve(__dirname, 'sqlWorker.mjs');
    const worker = new Worker(workerPath, {
      workerData: { buffers },
    });

    this.worker = worker;
    this.workerReadyPromise = new Promise<void>((resolve, reject) => {
      const onMessage = (msg: any) => {
        if (msg?.type === 'ready') {
          worker.off('message', onMessage);
          worker.off('error', onError);
          resolve();
        }
      };
      const onError = (err: Error) => {
        worker.off('message', onMessage);
        this.worker = null;
        this.workerReadyPromise = null;
        reject(err);
      };
      worker.on('message', onMessage);
      worker.on('error', onError);
    });

    worker.on('exit', () => {
      if (this.worker === worker) {
        this.worker = null;
        this.workerReadyPromise = null;
      }
    });

    await this.workerReadyPromise;
    return worker;
  }

  /**
   * Executes a validated read-only single-statement SQL query inside an isolated
   * worker thread (with PRAGMA query_only = ON) subject to a hard timeout.
   */
  executeQuery(
    sql: string,
    instanceId = 'inst-1',
    options?: { timeoutMs?: number; maxRows?: number }
  ): Promise<QueryExecutionResult> {
    const sec = this.validateQuerySecurity(sql);
    if (!sec.valid) {
      return Promise.resolve({
        columns: [],
        values: [],
        rowCount: 0,
        executionTimeMs: 0,
        error: sec.reason
      });
    }

    const timeoutMs = options?.timeoutMs ?? this.DEFAULT_TIMEOUT_MS;
    const maxRows = options?.maxRows ?? this.DEFAULT_MAX_ROWS;

    const runTask = async (): Promise<QueryExecutionResult> => {
      const worker = await this.ensureWorker();
      const requestId = ++this.requestCounter;
      const start = performance.now();

      return new Promise<QueryExecutionResult>((resolve) => {
        let settled = false;

        const cleanup = () => {
          clearTimeout(timer);
          worker.off('message', onMessage);
          worker.off('error', onError);
        };

        const onMessage = (msg: any) => {
          if (msg?.type === 'result' && msg.requestId === requestId && !settled) {
            settled = true;
            cleanup();
            resolve(msg.result);
          }
        };

        const onError = (err: Error) => {
          if (!settled) {
            settled = true;
            cleanup();
            this.worker = null;
            this.workerReadyPromise = null;
            resolve({
              columns: [],
              values: [],
              rowCount: 0,
              executionTimeMs: Number((performance.now() - start).toFixed(2)),
              error: `Erro no worker isolado de execução SQL: ${err.message}`,
            });
          }
        };

        const timer = setTimeout(async () => {
          if (!settled) {
            settled = true;
            cleanup();
            if (this.worker === worker) {
              this.worker = null;
              this.workerReadyPromise = null;
            }
            try {
              await worker.terminate();
            } catch {
              // ignore terminate errors
            }
            resolve({
              columns: [],
              values: [],
              rowCount: 0,
              executionTimeMs: Number((performance.now() - start).toFixed(2)),
              timedOut: true,
              error: `Tempo limite de execução excedido (${timeoutMs} ms). A consulta foi interrompida por isolamento de recursos.`,
            });
          }
        }, timeoutMs);

        worker.on('message', onMessage);
        worker.on('error', onError);
        worker.postMessage({ requestId, instanceId, sql, maxRows });
      });
    };

    const next = this.execQueue.then(runTask, runTask);
    this.execQueue = next.catch(() => {});
    return next;
  }

  async shutdown() {
    if (this.worker) {
      const w = this.worker;
      this.worker = null;
      this.workerReadyPromise = null;
      await w.terminate();
    }
  }
}

export const tpchEngine = new TpchEngineManager();
