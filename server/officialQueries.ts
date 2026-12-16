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

export const OFFICIAL_TPCH_QUERIES: OfficialTpchQuery[] = [
  {
    number: 1,
    id: 'Q1',
    name: 'Pricing Summary Report Query',
    businessQuestion: 'Relatório resumido de faturamento e devoluções para todas as linhas despachadas antes de uma data de corte especificada, agrupando por returnflag e linestatus.',
    sql: `SELECT 
    l_returnflag,
    l_linestatus,
    ROUND(SUM(l_quantity), 2) AS sum_qty,
    ROUND(SUM(l_extendedprice), 2) AS sum_base_price,
    ROUND(SUM(l_extendedprice * (1 - l_discount)), 2) AS sum_disc_price,
    ROUND(SUM(l_extendedprice * (1 - l_discount) * (1 + l_tax)), 2) AS sum_charge,
    ROUND(AVG(l_quantity), 2) AS avg_qty,
    ROUND(AVG(l_extendedprice), 2) AS avg_price,
    ROUND(AVG(l_discount), 2) AS avg_disc,
    COUNT(*) AS count_order
FROM LINEITEM
WHERE l_shipdate <= '1998-12-01'
GROUP BY l_returnflag, l_linestatus
ORDER BY l_returnflag, l_linestatus;`,
    tables: ['LINEITEM'],
    concepts: ['GROUP BY', 'SUM', 'AVG', 'COUNT', 'ORDER BY', 'Operações Aritméticas'],
    complexity: 'Intermediário',
    benchmarkSignificance: 'Verifica a capacidade de agregação volumosa sobre a maior tabela do benchmark sem necessidade de JOINs.'
  },
  {
    number: 2,
    id: 'Q2',
    name: 'Minimum Cost Supplier Query',
    businessQuestion: 'Localiza o fornecedor de menor custo de uma determinada região para peças com especificações de tamanho e tipo selecionadas.',
    sql: `SELECT 
    s_acctbal,
    s_name,
    n_name,
    p_partkey,
    p_mfgr,
    s_address,
    s_phone,
    s_comment
FROM PART, SUPPLIER, PARTSUPP, NATION, REGION
WHERE p_partkey = ps_partkey
  AND s_suppkey = ps_suppkey
  AND s_nationkey = n_nationkey
  AND n_regionkey = r_regionkey
  AND r_name = 'EUROPE'
  AND ps_supplycost = (
      SELECT MIN(ps_supplycost)
      FROM PARTSUPP, SUPPLIER, NATION, REGION
      WHERE p_partkey = ps_partkey
        AND s_suppkey = ps_suppkey
        AND s_nationkey = n_nationkey
        AND n_regionkey = r_regionkey
        AND r_name = 'EUROPE'
  )
ORDER BY s_acctbal DESC, n_name, s_name, p_partkey
LIMIT 10;`,
    tables: ['PART', 'SUPPLIER', 'PARTSUPP', 'NATION', 'REGION'],
    concepts: ['Múltiplos JOINs', 'Subconsultas Correlacionadas', 'MIN', 'ORDER BY', 'LIMIT'],
    complexity: 'Avançado',
    benchmarkSignificance: 'Avalia a otimização de subconsultas correlacionadas com múltiplos JOINs e predicados em cascata.'
  },
  {
    number: 3,
    id: 'Q3',
    name: 'Shipping Priority Query',
    businessQuestion: 'Determina os 10 pedidos pendentes com maior receita em um segmento de mercado específico.',
    sql: `SELECT 
    l_orderkey,
    ROUND(SUM(l_extendedprice * (1 - l_discount)), 2) AS revenue,
    o_orderdate,
    o_shippriority
FROM CUSTOMER, ORDERS, LINEITEM
WHERE c_mktsegment = 'BUILDING'
  AND c_custkey = o_custkey
  AND l_orderkey = o_orderkey
  AND o_orderdate < '1995-03-15'
  AND l_shipdate > '1995-03-15'
GROUP BY l_orderkey, o_orderdate, o_shippriority
ORDER BY revenue DESC, o_orderdate
LIMIT 10;`,
    tables: ['CUSTOMER', 'ORDERS', 'LINEITEM'],
    concepts: ['JOIN', 'GROUP BY', 'SUM', 'ORDER BY', 'LIMIT', 'Filtro de Datas'],
    complexity: 'Intermediário',
    benchmarkSignificance: 'Mede a eficácia de índices ou filtros combinados de data em junções de 3 vias.'
  },
  {
    number: 4,
    id: 'Q4',
    name: 'Order Priority Checking Query',
    businessQuestion: 'Determina a eficiência do sistema de despacho analisando quantos pedidos foram recebidos pelo cliente após a data de compromisso em cada nível de prioridade.',
    sql: `SELECT 
    o_orderpriority,
    COUNT(*) AS order_count
FROM ORDERS
WHERE o_orderdate >= '1993-07-01'
  AND o_orderdate < '1993-10-01'
  AND EXISTS (
      SELECT 1
      FROM LINEITEM
      WHERE l_orderkey = o_orderkey
        AND l_commitdate < l_receiptdate
  )
GROUP BY o_orderpriority
ORDER BY o_orderpriority;`,
    tables: ['ORDERS', 'LINEITEM'],
    concepts: ['EXISTS', 'Subconsultas Correlacionadas', 'GROUP BY', 'COUNT', 'ORDER BY'],
    complexity: 'Intermediário',
    benchmarkSignificance: 'Testa a capacidade do otimizador de converter EXISTS correlacionado em semi-join eficiente.'
  },
  {
    number: 5,
    id: 'Q5',
    name: 'Local Supplier Volume Query',
    businessQuestion: 'Lista a receita de vendas por nação em uma região geográfica específica onde cliente e fornecedor pertencem à mesma nação.',
    sql: `SELECT 
    n_name,
    ROUND(SUM(l_extendedprice * (1 - l_discount)), 2) AS revenue
FROM CUSTOMER, ORDERS, LINEITEM, SUPPLIER, NATION, REGION
WHERE c_custkey = o_custkey
  AND l_orderkey = o_orderkey
  AND l_suppkey = s_suppkey
  AND c_nationkey = s_nationkey
  AND s_nationkey = n_nationkey
  AND n_regionkey = r_regionkey
  AND r_name = 'ASIA'
  AND o_orderdate >= '1994-01-01'
  AND o_orderdate < '1995-01-01'
GROUP BY n_name
ORDER BY revenue DESC;`,
    tables: ['CUSTOMER', 'ORDERS', 'LINEITEM', 'SUPPLIER', 'NATION', 'REGION'],
    concepts: ['Múltiplos JOINs (6 tabelas)', 'GROUP BY', 'SUM', 'ORDER BY'],
    complexity: 'Avançado',
    benchmarkSignificance: 'Consulta clássica de DW com junção em estrela / floco de neve de seis tabelas.'
  },
  {
    number: 6,
    id: 'Q6',
    name: 'Forecasting Revenue Change Query',
    businessQuestion: 'Quantifica a receita adicional potencial caso um desconto específico não tivesse sido concedido em itens despachados dentro de uma faixa de datas e quantidades.',
    sql: `SELECT 
    ROUND(SUM(l_extendedprice * l_discount), 2) AS revenue
FROM LINEITEM
WHERE l_shipdate >= '1994-01-01'
  AND l_shipdate < '1995-01-01'
  AND l_discount BETWEEN 0.05 AND 0.07
  AND l_quantity < 24;`,
    tables: ['LINEITEM'],
    concepts: ['SUM', 'WHERE', 'BETWEEN', 'Filtros Compostos'],
    complexity: 'Básico',
    benchmarkSignificance: 'Mede a velocidade de escaneamento seqüencial com múltiplos predicados na tabela de fatos.'
  },
  {
    number: 7,
    id: 'Q7',
    name: 'Volume Shipping Query',
    businessQuestion: 'Determina o valor do comércio bilateral entre duas nações específicas ao longo do tempo.',
    sql: `SELECT 
    supp_nation,
    cust_nation,
    l_year,
    ROUND(SUM(volume), 2) AS revenue
FROM (
    SELECT 
        n1.n_name AS supp_nation,
        n2.n_name AS cust_nation,
        SUBSTR(l_shipdate, 1, 4) AS l_year,
        l_extendedprice * (1 - l_discount) AS volume
    FROM SUPPLIER, LINEITEM, ORDERS, CUSTOMER, NATION n1, NATION n2
    WHERE s_suppkey = l_suppkey
      AND o_orderkey = l_orderkey
      AND c_custkey = o_custkey
      AND s_nationkey = n1.n_nationkey
      AND c_nationkey = n2.n_nationkey
      AND (
          (n1.n_name = 'FRANCE' AND n2.n_name = 'GERMANY')
          OR (n1.n_name = 'GERMANY' AND n2.n_name = 'FRANCE')
      )
      AND l_shipdate BETWEEN '1995-01-01' AND '1996-12-31'
) shipping
GROUP BY supp_nation, cust_nation, l_year
ORDER BY supp_nation, cust_nation, l_year;`,
    tables: ['SUPPLIER', 'LINEITEM', 'ORDERS', 'CUSTOMER', 'NATION'],
    concepts: ['Subconsultas FROM', 'Múltiplos JOINs', 'Auto-Junção / Aliases', 'GROUP BY', 'SUBSTR'],
    complexity: 'Avançado',
    benchmarkSignificance: 'Mede o desempenho de múltiplas instâncias da mesma tabela (NATION n1, NATION n2) em junções complexas.'
  },
  {
    number: 8,
    id: 'Q8',
    name: 'National Market Share Query',
    businessQuestion: 'Calcula a participação de mercado de uma nação em uma região para determinado tipo de peça.',
    sql: `SELECT 
    o_year,
    ROUND(
        SUM(CASE WHEN nation = 'BRAZIL' THEN volume ELSE 0 END) / 
        NULLIF(SUM(volume), 0), 4
    ) AS mkt_share
FROM (
    SELECT 
        SUBSTR(o_orderdate, 1, 4) AS o_year,
        l_extendedprice * (1 - l_discount) AS volume,
        n2.n_name AS nation
    FROM PART, SUPPLIER, LINEITEM, ORDERS, CUSTOMER, NATION n1, NATION n2, REGION
    WHERE p_partkey = l_partkey
      AND s_suppkey = l_suppkey
      AND l_orderkey = o_orderkey
      AND o_custkey = c_custkey
      AND c_nationkey = n1.n_nationkey
      AND n1.n_regionkey = r_regionkey
      AND r_name = 'AMERICA'
      AND s_nationkey = n2.n_nationkey
      AND o_orderdate BETWEEN '1995-01-01' AND '1996-12-31'
      AND p_type LIKE '%BRASS%'
) all_nations
GROUP BY o_year
ORDER BY o_year;`,
    tables: ['PART', 'SUPPLIER', 'LINEITEM', 'ORDERS', 'CUSTOMER', 'NATION', 'REGION'],
    concepts: ['CASE Condicional', 'Junções de 8 tabelas', 'Cálculo de Market Share', 'GROUP BY'],
    complexity: 'Especialista',
    benchmarkSignificance: 'Consulta analítica de alta complexidade relacionando 8 tabelas com pivoteamento condicional via CASE.'
  },
  {
    number: 9,
    id: 'Q9',
    name: 'Product Type Profit Measure Query',
    businessQuestion: 'Determina quanto lucro foi obtido em cada linha de peças por fornecedor, nação e ano.',
    sql: `SELECT 
    nation,
    o_year,
    ROUND(SUM(amount), 2) AS sum_profit
FROM (
    SELECT 
        n_name AS nation,
        SUBSTR(o_orderdate, 1, 4) AS o_year,
        l_extendedprice * (1 - l_discount) - ps_supplycost * l_quantity AS amount
    FROM PART, SUPPLIER, LINEITEM, PARTSUPP, ORDERS, NATION
    WHERE s_suppkey = l_suppkey
      AND ps_suppkey = l_suppkey
      AND ps_partkey = l_partkey
      AND p_partkey = l_partkey
      AND o_orderkey = l_orderkey
      AND s_nationkey = n_nationkey
      AND p_name LIKE '%green%'
) profit
GROUP BY nation, o_year
ORDER BY nation, o_year DESC;`,
    tables: ['PART', 'SUPPLIER', 'LINEITEM', 'PARTSUPP', 'ORDERS', 'NATION'],
    concepts: ['Múltiplos JOINs', 'LIKE', 'Cálculo de Margem de Lucro', 'SUBSTR', 'GROUP BY'],
    complexity: 'Avançado',
    benchmarkSignificance: 'Mede a junção da tabela PARTSUPP com chaves compostas e cálculo de margem operacional.'
  },
  {
    number: 10,
    id: 'Q10',
    name: 'Returned Item Reporting Query',
    businessQuestion: 'Identifica clientes que sofreram problemas de entrega e devolveram peças nos três meses após determinada data para tomada de ação no relacionamento.',
    sql: `SELECT 
    c_custkey,
    c_name,
    ROUND(SUM(l_extendedprice * (1 - l_discount)), 2) AS revenue,
    c_acctbal,
    n_name,
    c_address,
    c_phone,
    c_comment
FROM CUSTOMER, ORDERS, LINEITEM, NATION
WHERE c_custkey = o_custkey
  AND l_orderkey = o_orderkey
  AND o_orderdate >= '1993-10-01'
  AND o_orderdate < '1994-01-01'
  AND l_returnflag = 'R'
  AND c_nationkey = n_nationkey
GROUP BY c_custkey, c_name, c_acctbal, c_phone, n_name, c_address, c_comment
ORDER BY revenue DESC
LIMIT 20;`,
    tables: ['CUSTOMER', 'ORDERS', 'LINEITEM', 'NATION'],
    concepts: ['JOIN', 'GROUP BY com múltiplos atributos', 'SUM', 'ORDER BY', 'LIMIT'],
    complexity: 'Intermediário',
    benchmarkSignificance: 'Verifica a agregação em muitas colunas de dimensão com filtro de devoluções.'
  },
  {
    number: 11,
    id: 'Q11',
    name: 'Important Stock Identification Query',
    businessQuestion: 'Localiza as peças que representam uma porcentagem significativa do valor total do inventário em uma determinada nação.',
    sql: `SELECT 
    ps_partkey,
    ROUND(SUM(ps_supplycost * ps_availqty), 2) AS value
FROM PARTSUPP, SUPPLIER, NATION
WHERE ps_suppkey = s_suppkey
  AND s_nationkey = n_nationkey
  AND n_name = 'GERMANY'
GROUP BY ps_partkey
HAVING SUM(ps_supplycost * ps_availqty) > (
    SELECT SUM(ps_supplycost * ps_availqty) * 0.0001
    FROM PARTSUPP, SUPPLIER, NATION
    WHERE ps_suppkey = s_suppkey
      AND s_nationkey = n_nationkey
      AND n_name = 'GERMANY'
)
ORDER BY value DESC;`,
    tables: ['PARTSUPP', 'SUPPLIER', 'NATION'],
    concepts: ['HAVING com Subconsulta', 'GROUP BY', 'SUM', 'ORDER BY'],
    complexity: 'Avançado',
    benchmarkSignificance: 'Mede o suporte a cláusulas HAVING contendo subconsultas agregadas calculando percentual relativo.'
  },
  {
    number: 12,
    id: 'Q12',
    name: 'Shipping Modes and Order Priority Query',
    businessQuestion: 'Verifica se a seleção de modos de envio mais baratos afeta a pontualidade dos pedidos prioritários em relação aos não-prioritários.',
    sql: `SELECT 
    l_shipmode,
    SUM(CASE WHEN o_orderpriority = '1-URGENT' OR o_orderpriority = '2-HIGH' THEN 1 ELSE 0 END) AS high_line_count,
    SUM(CASE WHEN o_orderpriority <> '1-URGENT' AND o_orderpriority <> '2-HIGH' THEN 1 ELSE 0 END) AS low_line_count
FROM ORDERS, LINEITEM
WHERE o_orderkey = l_orderkey
  AND l_shipmode IN ('MAIL', 'SHIP')
  AND l_commitdate < l_receiptdate
  AND l_shipdate < l_commitdate
  AND l_receiptdate >= '1994-01-01'
  AND l_receiptdate < '1995-01-01'
GROUP BY l_shipmode
ORDER BY l_shipmode;`,
    tables: ['ORDERS', 'LINEITEM'],
    concepts: ['CASE condicional', 'IN', 'JOIN', 'GROUP BY', 'Contagem Condicional'],
    complexity: 'Intermediário',
    benchmarkSignificance: 'Mede a junção e o uso de contagens binárias pivotadas com predicados cronológicos.'
  },
  {
    number: 13,
    id: 'Q13',
    name: 'Customer Distribution Query',
    businessQuestion: 'Determina a distribuição de clientes pelo número de pedidos efetuados, excluindo pedidos com certos comentários.',
    sql: `SELECT 
    c_count,
    COUNT(*) AS custdist
FROM (
    SELECT 
        c_custkey,
        COUNT(o_orderkey) AS c_count
    FROM CUSTOMER 
    LEFT OUTER JOIN ORDERS ON c_custkey = o_custkey AND o_comment NOT LIKE '%special%requests%'
    GROUP BY c_custkey
) c_orders
GROUP BY c_count
ORDER BY custdist DESC, c_count DESC;`,
    tables: ['CUSTOMER', 'ORDERS'],
    concepts: ['LEFT OUTER JOIN', 'Agregação Aninhada', 'NOT LIKE', 'GROUP BY duplo'],
    complexity: 'Avançado',
    benchmarkSignificance: 'Testa junção externa (LEFT JOIN) combinada com predicado não-equi e agregação de histograma.'
  },
  {
    number: 14,
    id: 'Q14',
    name: 'Promotion Effect Query',
    businessQuestion: 'Calcula o impacto percentual de itens promocionais na receita total em um intervalo mensal.',
    sql: `SELECT 
    ROUND(
        100.00 * SUM(CASE WHEN p_type LIKE 'PROMO%' THEN l_extendedprice * (1 - l_discount) ELSE 0 END) /
        NULLIF(SUM(l_extendedprice * (1 - l_discount)), 0), 2
    ) AS promo_revenue
FROM LINEITEM, PART
WHERE l_partkey = p_partkey
  AND l_shipdate >= '1995-09-01'
  AND l_shipdate < '1995-10-01';`,
    tables: ['LINEITEM', 'PART'],
    concepts: ['CASE Condicional', 'LIKE', 'Cálculo Percentual', 'JOIN'],
    complexity: 'Intermediário',
    benchmarkSignificance: 'Mede o cálculo de métricas de marketing (market impact) combinando faturamento promocional.'
  },
  {
    number: 15,
    id: 'Q15',
    name: 'Top Supplier Query',
    businessQuestion: 'Identifica o principal fornecedor que mais contribuiu para a receita em um trimestre especificado.',
    sql: `WITH revenue0 AS (
    SELECT 
        l_suppkey AS supplier_no,
        SUM(l_extendedprice * (1 - l_discount)) AS total_revenue
    FROM LINEITEM
    WHERE l_shipdate >= '1996-01-01'
      AND l_shipdate < '1996-04-01'
    GROUP BY l_suppkey
)
SELECT 
    s_suppkey,
    s_name,
    s_address,
    s_phone,
    ROUND(total_revenue, 2) AS total_revenue
FROM SUPPLIER, revenue0
WHERE s_suppkey = supplier_no
  AND total_revenue = (
      SELECT MAX(total_revenue)
      FROM revenue0
  )
ORDER BY s_suppkey;`,
    tables: ['SUPPLIER', 'LINEITEM'],
    concepts: ['WITH (CTE)', 'MAX Subconsulta', 'JOIN', 'SUM'],
    complexity: 'Avançado',
    benchmarkSignificance: 'Avalia a reutilização de Common Table Expressions (CTE) e busca de valores extremos.'
  },
  {
    number: 16,
    id: 'Q16',
    name: 'Parts/Supplier Relationship Query',
    businessQuestion: 'Descobre quantos fornecedores podem abastecer peças com tamanho e marca específicos, excluindo fornecedores com comentários sobre reclamações.',
    sql: `SELECT 
    p_brand,
    p_type,
    p_size,
    COUNT(DISTINCT ps_suppkey) AS supplier_cnt
FROM PARTSUPP, PART
WHERE p_partkey = ps_partkey
  AND p_brand <> 'Brand#45'
  AND p_type NOT LIKE 'MEDIUM POLISHED%'
  AND p_size IN (49, 14, 23, 45, 19, 3, 36, 9)
  AND ps_suppkey NOT IN (
      SELECT s_suppkey
      FROM SUPPLIER
      WHERE s_comment LIKE '%Customer%Complaints%'
  )
GROUP BY p_brand, p_type, p_size
ORDER BY supplier_cnt DESC, p_brand, p_type, p_size;`,
    tables: ['PARTSUPP', 'PART', 'SUPPLIER'],
    concepts: ['COUNT(DISTINCT)', 'NOT IN Subconsulta', 'NOT LIKE', 'GROUP BY', 'IN'],
    complexity: 'Avançado',
    benchmarkSignificance: 'Mede a capacidade de processar agregação com DISTINCT e anti-semi-join via NOT IN.'
  },
  {
    number: 17,
    id: 'Q17',
    name: 'Small-Quantity-Order Revenue Query',
    businessQuestion: 'Determina a receita anual média perdida caso pedidos de pequenos lotes fossem cancelados.',
    sql: `SELECT 
    ROUND(SUM(l_extendedprice) / 7.0, 2) AS avg_yearly
FROM LINEITEM, PART
WHERE p_partkey = l_partkey
  AND p_brand = 'Brand#23'
  AND p_container = 'MED BOX'
  AND l_quantity < (
      SELECT 0.2 * AVG(l_quantity)
      FROM LINEITEM
      WHERE l_partkey = p_partkey
  );`,
    tables: ['LINEITEM', 'PART'],
    concepts: ['Subconsulta Correlacionada', 'AVG', 'SUM', 'JOIN'],
    complexity: 'Avançado',
    benchmarkSignificance: 'Subconsulta correlacionada na cláusula WHERE que requer agregação dinâmica por peça.'
  },
  {
    number: 18,
    id: 'Q18',
    name: 'Large Volume Customer Query',
    businessQuestion: 'Classifica clientes que fizeram pedidos com quantidade total de peças superior a um valor de corte.',
    sql: `SELECT 
    c_name,
    c_custkey,
    o_orderkey,
    o_orderdate,
    o_totalprice,
    SUM(l_quantity) AS total_quantity
FROM CUSTOMER, ORDERS, LINEITEM
WHERE o_orderkey IN (
    SELECT l_orderkey
    FROM LINEITEM
    GROUP BY l_orderkey
    HAVING SUM(l_quantity) > 50
)
  AND c_custkey = o_custkey
  AND o_orderkey = l_orderkey
GROUP BY c_name, c_custkey, o_orderkey, o_orderdate, o_totalprice
ORDER BY o_totalprice DESC, o_orderdate
LIMIT 10;`,
    tables: ['CUSTOMER', 'ORDERS', 'LINEITEM'],
    concepts: ['IN com HAVING', 'Múltiplos JOINs', 'GROUP BY', 'SUM', 'ORDER BY', 'LIMIT'],
    complexity: 'Avançado',
    benchmarkSignificance: 'Avalia a capacidade de pré-filtrar grandes volumes usando subconsulta não correlacionada com HAVING.'
  },
  {
    number: 19,
    id: 'Q19',
    name: 'Discounted Revenue Query',
    businessQuestion: 'Calcula o faturamento com desconto de pedidos que atendem a um conjunto de regras disjuntivas de frete e tamanho de peça.',
    sql: `SELECT 
    ROUND(SUM(l_extendedprice * (1 - l_discount)), 2) AS revenue
FROM LINEITEM, PART
WHERE (
    p_partkey = l_partkey
    AND p_brand = 'Brand#12'
    AND p_container IN ('SM CASE', 'SM BOX', 'SM PACK', 'SM PKG')
    AND l_quantity >= 1 AND l_quantity <= 11
    AND p_size BETWEEN 1 AND 5
    AND l_shipmode IN ('AIR', 'REG AIR')
    AND l_shipinstruct = 'DELIVER IN PERSON'
) OR (
    p_partkey = l_partkey
    AND p_brand = 'Brand#23'
    AND p_container IN ('MED BAG', 'MED BOX', 'MED PKG', 'MED PACK')
    AND l_quantity >= 10 AND l_quantity <= 20
    AND p_size BETWEEN 1 AND 10
    AND l_shipmode IN ('AIR', 'REG AIR')
    AND l_shipinstruct = 'DELIVER IN PERSON'
);`,
    tables: ['LINEITEM', 'PART'],
    concepts: ['Disjunção Lógica (OR complexo)', 'BETWEEN', 'IN', 'JOIN', 'SUM'],
    complexity: 'Intermediário',
    benchmarkSignificance: 'Avalia a capacidade do otimizador de lidar com predicados complexos disjuntivos (OR).'
  },
  {
    number: 20,
    id: 'Q20',
    name: 'Potential Part Promotion Query',
    businessQuestion: 'Identifica fornecedores em determinada nação com excesso de estoque para peças que correspondem a um critério de nome.',
    sql: `SELECT 
    s_name,
    s_address
FROM SUPPLIER, NATION
WHERE s_suppkey IN (
    SELECT ps_suppkey
    FROM PARTSUPP
    WHERE ps_partkey IN (
        SELECT p_partkey
        FROM PART
        WHERE p_name LIKE 'forest%'
    )
    AND ps_availqty > (
        SELECT 0.5 * SUM(l_quantity)
        FROM LINEITEM
        WHERE l_partkey = ps_partkey
          AND l_suppkey = ps_suppkey
          AND l_shipdate >= '1994-01-01'
          AND l_shipdate < '1995-01-01'
    )
)
  AND s_nationkey = n_nationkey
  AND n_name = 'CANADA'
ORDER BY s_name;`,
    tables: ['SUPPLIER', 'NATION', 'PARTSUPP', 'PART', 'LINEITEM'],
    concepts: ['Subconsultas Aninhadas 3 Níveis', 'IN', 'LIKE', 'SUM', 'ORDER BY'],
    complexity: 'Especialista',
    benchmarkSignificance: 'Testa desaninhamento de subconsultas profundas com predicados agregados correlacionados.'
  },
  {
    number: 21,
    id: 'Q21',
    name: 'Suppliers Who Kept Orders Waiting Query',
    businessQuestion: 'Identifica fornecedores que foram os únicos responsáveis pelo atraso na entrega de pedidos com múltiplos itens.',
    sql: `SELECT 
    s_name,
    COUNT(*) AS numwait
FROM SUPPLIER, LINEITEM l1, ORDERS, NATION
WHERE s_suppkey = l1.l_suppkey
  AND o_orderkey = l1.l_orderkey
  AND o_orderstatus = 'F'
  AND l1.l_receiptdate > l1.l_commitdate
  AND EXISTS (
      SELECT 1
      FROM LINEITEM l2
      WHERE l2.l_orderkey = l1.l_orderkey
        AND l2.l_suppkey <> l1.l_suppkey
  )
  AND NOT EXISTS (
      SELECT 1
      FROM LINEITEM l3
      WHERE l3.l_orderkey = l1.l_orderkey
        AND l3.l_suppkey <> l1.l_suppkey
        AND l3.l_receiptdate > l3.l_commitdate
  )
  AND s_nationkey = n_nationkey
  AND n_name = 'SAUDI ARABIA'
GROUP BY s_name
ORDER BY numwait DESC, s_name
LIMIT 10;`,
    tables: ['SUPPLIER', 'LINEITEM', 'ORDERS', 'NATION'],
    concepts: ['EXISTS e NOT EXISTS combinados', 'Auto-Junção de 3 Vias', 'GROUP BY', 'COUNT'],
    complexity: 'Especialista',
    benchmarkSignificance: 'Mede semi-join e anti-semi-join simultâneos sobre a mesma tabela de fatos.'
  },
  {
    number: 22,
    id: 'Q22',
    name: 'Global Sales Opportunity Query',
    businessQuestion: 'Identifica clientes em áreas geográficas específicas que não realizaram pedidos nos últimos 7 anos, mas possuem saldo bancário acima da média.',
    sql: `SELECT 
    cntrycode,
    COUNT(*) AS numcust,
    ROUND(SUM(c_acctbal), 2) AS totacctbal
FROM (
    SELECT 
        SUBSTR(c_phone, 1, 2) AS cntrycode,
        c_acctbal
    FROM CUSTOMER
    WHERE SUBSTR(c_phone, 1, 2) IN ('13', '31', '23', '29', '30', '18', '17')
      AND c_acctbal > (
          SELECT AVG(c_acctbal)
          FROM CUSTOMER
          WHERE c_acctbal > 0.00
            AND SUBSTR(c_phone, 1, 2) IN ('13', '31', '23', '29', '30', '18', '17')
      )
      AND NOT EXISTS (
          SELECT 1
          FROM ORDERS
          WHERE o_custkey = c_custkey
      )
) custsale
GROUP BY cntrycode
ORDER BY cntrycode;`,
    tables: ['CUSTOMER', 'ORDERS'],
    concepts: ['NOT EXISTS', 'Subconsulta com AVG', 'SUBSTR', 'GROUP BY', 'COUNT', 'SUM'],
    complexity: 'Avançado',
    benchmarkSignificance: 'Avalia a detecção de oportunidades de vendas não atendidas com anti-join e filtro por substrings.'
  }
];
