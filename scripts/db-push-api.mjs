#!/usr/bin/env node
// Applies supabase/migrations to a hosted project over HTTPS (Management API SQL endpoint), for machines
// that cannot reach Postgres directly (ports 5432/6543 blocked). Records each file in the same history
// table `supabase db push` uses, so either tool can be used afterwards.
//   SUPABASE_ACCESS_TOKEN=... node scripts/db-push-api.mjs <project-ref>
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const ref = process.argv[2];
const token = process.env.SUPABASE_ACCESS_TOKEN;
if (!ref || !token) {
  console.error('usage: SUPABASE_ACCESS_TOKEN=... node scripts/db-push-api.mjs <project-ref>');
  process.exit(1);
}

async function sql(query) {
  const res = await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query }),
  });
  const body = await res.text();
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${body}`);
  return JSON.parse(body);
}

const lit = (s) => `'${s.replaceAll("'", "''")}'`;

await sql(`create schema if not exists supabase_migrations;
create table if not exists supabase_migrations.schema_migrations (version text primary key, statements text[], name text);`);
const applied = new Set(
  (await sql('select version from supabase_migrations.schema_migrations')).map((r) => r.version),
);

const dir = new URL('../supabase/migrations/', import.meta.url).pathname;
const files = readdirSync(dir)
  .filter((f) => /^\d+_.+\.sql$/.test(f))
  .sort();
let count = 0;
for (const file of files) {
  const [version, ...rest] = file.replace(/\.sql$/, '').split('_');
  if (applied.has(version)) continue;
  const body = readFileSync(join(dir, file), 'utf8');
  // One request = one implicit transaction: the file and its history row commit together or not at all.
  await sql(`${body}
;insert into supabase_migrations.schema_migrations (version, statements, name)
values (${lit(version)}, array[${lit(body)}], ${lit(rest.join('_'))});`);
  console.log(`applied ${file}`);
  count++;
}
console.log(count ? `${count} migration(s) applied to ${ref}.` : `${ref} is up to date.`);
