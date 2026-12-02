import { readFileSync } from 'node:fs';
import { createMemoryRepo } from './memoryRepo.js';

export async function createRepo(dataSource) {
  if (dataSource === 'memory') {
    const dataset = JSON.parse(readFileSync(new URL('../../../src/data/samplecohort.json', import.meta.url), 'utf8'));
    console.log('[repo] using in-memory data seeded from src/data/samplecohort.json');
    return createMemoryRepo({ dataset });
  }
  const { createPrismaRepo } = await import('./prismaRepo.js');
  console.log('[repo] using PostgreSQL through Prisma');
  return createPrismaRepo();
}
