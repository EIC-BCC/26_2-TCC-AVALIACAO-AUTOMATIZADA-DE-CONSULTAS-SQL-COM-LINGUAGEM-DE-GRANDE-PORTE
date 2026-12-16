import { parentPort, workerData } from 'node:worker_threads';
import initSqlJs from 'sql.js';

if (!parentPort) {
  throw new Error('sqlWorker.mjs must be executed as a worker thread.');
}

const SQL = await initSqlJs();
const dbs = new Map();

for (const [id, bytes] of Object.entries(workerData.buffers || {})) {
  const db = new SQL.Database(new Uint8Array(bytes));
  // Enforce read-only mode at the SQLite engine level inside the isolated worker
  db.run('PRAGMA query_only = ON;');
  dbs.set(id, db);
}

parentPort.postMessage({ type: 'ready' });

parentPort.on('message', (msg) => {
  const { requestId, instanceId, sql, maxRows = 5000 } = msg;
  const db = dbs.get(instanceId) || dbs.get('inst-1');
  const start = performance.now();

  try {
    if (!db) {
      throw new Error(`Instância SQLite não disponível no worker: ${instanceId}`);
    }

    const stmt = db.prepare(sql);
    const columns = stmt.getColumnNames();
    const values = [];
    let truncated = false;

    try {
      while (stmt.step()) {
        if (values.length >= maxRows) {
          truncated = true;
          break;
        }
        values.push(stmt.get());
      }
    } finally {
      stmt.free();
    }

    const executionTimeMs = Number((performance.now() - start).toFixed(2));
    parentPort.postMessage({
      type: 'result',
      requestId,
      result: {
        columns,
        values,
        rowCount: values.length,
        executionTimeMs,
        ...(truncated ? { truncated: true } : {}),
      },
    });
  } catch (err) {
    const executionTimeMs = Number((performance.now() - start).toFixed(2));
    parentPort.postMessage({
      type: 'result',
      requestId,
      result: {
        columns: [],
        values: [],
        rowCount: 0,
        executionTimeMs,
        error: err?.message || 'Erro durante a execução da consulta SQL no TPC-H.',
      },
    });
  }
});
