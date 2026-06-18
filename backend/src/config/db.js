// backend/src/config/db.js
import sqlite3 from 'sqlite3';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import dotenv from 'dotenv';

dotenv.config();

// Usar /tmp para Vercel, e caminho local para desenvolvimento
let dbPath;
if (process.env.VERCEL) {
  dbPath = join('/tmp', 'hioapp.db');
} else {
  const __dirname = dirname(fileURLToPath(import.meta.url));
  dbPath = join(__dirname, '../../hioapp.db');
}

// Criar conexão com SQLite
const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('❌ Erro ao conectar ao SQLite:', err.message);
  } else {
    console.log('✅ SQLite conectado com sucesso');
  }
});

// Helper para queries (simula a API do pg)
export const query = async (text, params = []) => {
  return new Promise((resolve, reject) => {
    // Converter placeholders de $1, $2 para ?
    let sql = text;
    for (let i = 0; i < params.length; i++) {
      sql = sql.replace(`$${i + 1}`, '?');
    }
    
    // Se for INSERT, UPDATE ou DELETE, executar e depois buscar o último ID
    const isWrite = sql.trim().toUpperCase().startsWith('INSERT') || 
                    sql.trim().toUpperCase().startsWith('UPDATE') || 
                    sql.trim().toUpperCase().startsWith('DELETE');
    
    if (isWrite) {
      db.run(sql, params, function(err) {
        if (err) {
          reject(err);
        } else {
          // Para INSERT, tentar buscar o último registro inserido
          if (sql.trim().toUpperCase().startsWith('INSERT')) {
            const tableMatch = sql.match(/INTO\s+(\w+)/i);
            if (tableMatch) {
              const table = tableMatch[1];
              db.all(`SELECT * FROM ${table} WHERE rowid = ?`, [this.lastID], (err, rows) => {
                if (err) reject(err);
                else resolve({ rows });
              });
            } else {
              resolve({ rows: [], lastID: this.lastID });
            }
          } else {
            resolve({ rows: [], changes: this.changes });
          }
        }
      });
    } else {
      db.all(sql, params, (err, rows) => {
        if (err) {
          reject(err);
        } else {
          resolve({ rows });
        }
      });
    }
  });
};

// Helper para transações
export const transaction = async (callback) => {
  return new Promise((resolve, reject) => {
    db.serialize(() => {
      db.run('BEGIN TRANSACTION', async (err) => {
        if (err) return reject(err);
        
        try {
          const result = await callback(db);
          db.run('COMMIT', (err) => {
            if (err) reject(err);
            else resolve(result);
          });
        } catch (err) {
          db.run('ROLLBACK', () => reject(err));
        }
      });
    });
  });
};

export default db;
