import { sql } from 'drizzle-orm';
import { db, pool } from '../src/db/db.js';

async function main() {
  try {
    await db.execute(sql`DROP TABLE IF EXISTS demo_users;`);
    console.log('Dropped demo_users table');
  } catch(e) {
    console.error(e);
  } finally {
    if (pool) await pool.end();
  }
}
main();
