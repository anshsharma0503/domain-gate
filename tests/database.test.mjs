import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { after, before, test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { DOMAIN_ERROR } from '../utils/domainValidator.js';

// Disposable PostgreSQL. Only the Supabase-owned auth schema and request claims
// are fixtures. All application functions, grants and RLS come from setup.sql.
const db = new PGlite();
const id = '00000000-0000-4000-8000-000000000001';
const other = '00000000-0000-4000-8000-000000000002';
const query = async (sql, params) => (await db.query(sql, params)).rows;
async function asUser(userId = id, method = 'oauth') {
  await db.exec('reset role');
  const claims = { sub: userId, amr: [{ method }] };
  await query("select set_config('request.jwt.claims', $1, false)", [JSON.stringify(claims)]);
  await db.exec('set role authenticated');
}

before(async () => {
  await db.exec(`
    create role anon; create role authenticated; create role supabase_auth_admin;
    create schema auth;
    create table auth.users (id uuid primary key, email text, email_confirmed_at timestamptz, banned_until timestamptz);
    create table auth.identities (user_id uuid, provider text, identity_data jsonb);
    create function auth.jwt() returns jsonb language sql stable as
      $$ select nullif(current_setting('request.jwt.claims', true), '')::jsonb $$;
    create function auth.uid() returns uuid language sql stable as $$ select (auth.jwt()->>'sub')::uuid $$;
    grant usage on schema auth to authenticated;
  `);
  const setup = await readFile(new URL('../supabase/setup.sql', import.meta.url), 'utf8');
  await db.exec(setup);
  await db.exec(setup);
  for (const [userId, email] of [[id, 'Member@HBPLUS.FIT'], [other, 'other@hbplus.fit']]) {
    await query('insert into auth.users values ($1, $2, now(), null)', [userId, email]);
    await query('insert into auth.identities values ($1, $2, $3)', [
      userId, 'google', { email: email.toLowerCase(), email_verified: true, full_name: 'Workspace Member' },
    ]);
  }
});
after(() => db.close());

test('the auth hook admits Google members and returns the exact denial for other signups', async () => {
  await db.exec('reset role; set role supabase_auth_admin');
  const hook = async (email, provider) => (await query('select public.before_user_created($1) as result', [
    { user: { email, app_metadata: { provider } } },
  ]))[0].result;
  assert.deepEqual(await hook('Member@HBPLUS.FIT', 'google'), {});
  for (const [email, provider] of [['a@gmail.com', 'google'], ['a@x.hbplus.fit', 'google'],
    ['a@hbplus.fit', 'email'], ['a@@hbplus.fit', 'google'], [null, 'google']]) {
    assert.deepEqual((await hook(email, provider)).error, { http_code: 403, message: DOMAIN_ERROR });
  }
});

test('repeat sign-ins preserve one profile, creation time and a server-assigned role', async () => {
  await asUser();
  const [first] = await query('select * from public.open_workspace()');
  assert.equal(first.role, 'User');
  assert.equal(first.email, 'member@hbplus.fit');
  assert.equal(first.name, 'Workspace Member');
  assert.deepEqual(await query('select * from public.open_workspace()'), [first]);
  await db.exec('reset role');
  await query("update public.profiles set role = 'Admin' where id = $1", [id]);
  await asUser();
  const [admin] = await query('select * from public.open_workspace()');
  assert.deepEqual(admin, { ...first, role: 'Admin' });
  assert.equal((await query('select * from public.admin_notices')).length, 1);
});

test('a second member can read only their own profile and cannot write roles or read admin notices', async () => {
  await asUser(other);
  await query('select * from public.open_workspace()');
  assert.deepEqual(await query('select id from public.profiles'), [{ id: other }]);
  assert.deepEqual(await query('select * from public.admin_notices'), []);
  for (const sql of ["update public.profiles set role = 'Admin'", 'delete from public.profiles',
    'insert into public.profiles default values', 'delete from public.admin_notices',
    "select public.before_user_created('{}')"]) await assert.rejects(query(sql), { code: '42501' });
});

test('an existing admin loses access when current account or provider evidence changes', async () => {
  for (const mutation of [
    "update auth.users set email = 'old@gmail.com'",
    "update auth.users set email = 'different@hbplus.fit'",
    'update auth.users set email_confirmed_at = null',
    "update auth.users set banned_until = now() + interval '1 day'",
    "update auth.identities set provider = 'email'",
    "update auth.identities set identity_data = identity_data || '{\"email_verified\": false}'::jsonb",
  ]) {
    await db.exec('reset role; begin');
    try {
      await db.exec(mutation);
      await asUser();
      assert.deepEqual(await query('select * from public.profiles'), []);
      assert.deepEqual(await query('select * from public.admin_notices'), []);
      await assert.rejects(query('select * from public.open_workspace()'), { code: '42501', message: DOMAIN_ERROR });
    } finally {
      await db.exec('rollback');
    }
  }
});

test('a non-OAuth session and an anonymous request cannot read workspace data', async () => {
  await asUser(id, 'password');
  assert.deepEqual(await query('select * from public.profiles'), []);
  await assert.rejects(query('select * from public.open_workspace()'), { code: '42501' });
  await db.exec('reset role; set role anon');
  for (const sql of ['select * from public.profiles', 'select * from public.admin_notices',
    'select * from public.open_workspace()']) await assert.rejects(query(sql), { code: '42501' });
});
