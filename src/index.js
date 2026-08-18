import { eq } from 'drizzle-orm';
import { db, pool } from './db/db.js';
import { matches, commentary } from './db/schema.js';

async function seedData() {
  try {
    console.log('Starting database seed...');

    // 1. Create a Match
    const [newMatch] = await db
      .insert(matches)
      .values({
        sport: 'Cricket',
        homeTeam: 'India',
        awayTeam: 'Australia',
        status: 'live',
        homeScore: 120,
        awayScore: 115,
        startTime: new Date(),
      })
      .returning();

    if (!newMatch) {
      throw new Error('Failed to create match');
    }
    
    console.log('✅ Seed Match created:', newMatch.id);

    // 2. Add Commentary
    const [newCommentary] = await db
      .insert(commentary)
      .values({
        matchId: newMatch.id,
        minute: 15,
        sequence: 1,
        period: 1,
        eventType: 'boundary',
        actor: 'Virat Kohli',
        team: 'India',
        message: 'Virat Kohli smashes a glorious cover drive for four!',
        tags: ['boundary', 'four', 'highlights'],
      })
      .returning();
      
    console.log('✅ Seed Commentary created:', newCommentary.id);

    console.log('\nSeed operations completed successfully.');
  } catch (error) {
    console.error('❌ Error seeding database:', error);
  } finally {
    // If the pool exists, end it to close the connection
    if (pool) {
      await pool.end();
      console.log('Database pool closed.');
    }
  }
}

seedData();
