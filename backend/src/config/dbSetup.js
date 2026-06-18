// backend/src/config/dbSetup.js
// Rode com: npm run db:setup
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import bcrypt from 'bcryptjs';
import sqlite3 from 'sqlite3';
import dotenv from 'dotenv';

dotenv.config();

// Obter o caminho do banco de dados (usar o mesmo do db.js)
let dbPath;
if (process.env.VERCEL) {
  dbPath = join('/tmp', 'hioapp.db');
} else {
  const __dirname = dirname(fileURLToPath(import.meta.url));
  dbPath = join(__dirname, '../../hioapp.db');
}

async function initializeDatabase() {
  const db = new sqlite3.Database(dbPath);
  console.log('🗄️  Inicializando banco de dados...');

  try {
    // Verificar se a tabela usuarios já existe
    const tableExists = await new Promise((resolve, reject) => {
      db.get(
        "SELECT name FROM sqlite_master WHERE type='table' AND name='usuarios'",
        (err, row) => {
          if (err) reject(err);
          else resolve(!!row);
        }
      );
    });

    if (!tableExists) {
      console.log('📦 Criando tabelas...');
      const __dirname = dirname(fileURLToPath(import.meta.url));
      const schemaPath = join(__dirname, '../../../database/schema.sql');
      const schema = readFileSync(schemaPath, 'utf-8');

      // Dividir o schema em comandos separados
      const statements = schema.split(';').filter(s => s.trim());

      for (const stmt of statements) {
        await new Promise((resolve, reject) => {
          db.run(stmt, (err) => {
            if (err) reject(err);
            else resolve();
          });
        });
      }

      console.log('   ✅ Tabelas criadas com sucesso!');

      // Criar usuário administrador
      console.log('👤 Criando usuário administrador...');
      const senhaHash = await bcrypt.hash('Mat@2913', 10);

      await new Promise((resolve, reject) => {
        db.run(
          `INSERT OR REPLACE INTO usuarios (nome, email, senha_hash, perfil) VALUES (?, ?, ?, ?)`,
          ['Administrador', 'palaciomatheus22@gmail.com', senhaHash, 'administrador'],
          (err) => {
            if (err) reject(err);
            else resolve();
          }
        );
      });

      console.log('   ✅ Admin criado!');
      console.log('   📧 E-mail: palaciomatheus22@gmail.com');
      console.log('   🔑 Senha:  Mat@2913');
    } else {
      console.log('✅ Banco já inicializado, pulando criação de tabelas');
    }

    console.log('✅ Banco de dados pronto!');
  } catch (err) {
    console.error('❌ Erro ao inicializar banco:', err);
  } finally {
    // Não fechar o banco aqui, pois o server.js vai usá-lo
  }
}

// Para rodar standalone
async function setup() {
  console.log('\n🌸 Configurando HioApp...\n');
  await initializeDatabase();
  console.log('👉 Agora rode: npm run dev\n');
  process.exit(0);
}

// Se o arquivo for executado diretamente (não importado)
if (import.meta.url === `file://${process.argv[1]}`) {
  setup().catch(err => {
    console.error('\n❌ Erro ao configurar banco:', err.message);
    process.exit(1);
  });
}

export { initializeDatabase };
