import { execSync } from 'node:child_process';
import { config } from 'dotenv';
import pg from 'pg';

config({ path: '.env.test' });

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
    throw new Error('DATABASE_URL não foi definida para os testes e2e');
}

const parsedUrl = new URL(databaseUrl);
const databaseName = decodeURIComponent(parsedUrl.pathname.replace(/^\//, ''));

if (!databaseName) {
    throw new Error('DATABASE_URL precisa informar o nome do banco de teste');
}

parsedUrl.pathname = '/postgres';

const client = new pg.Client({
    connectionString: parsedUrl.toString(),
});

await client.connect();

const existing = await client.query<{ exists: boolean }>(
    'SELECT EXISTS(SELECT 1 FROM pg_database WHERE datname = $1) AS exists',
    [databaseName],
);

if (!existing.rows[0]?.exists) {
    await client.query(`CREATE DATABASE "${databaseName.replaceAll('"', '')}"`);
}

await client.end();

execSync('npx prisma migrate deploy', {
    stdio: 'inherit',
    env: {
        ...process.env,
        DATABASE_URL: databaseUrl,
    },
});
