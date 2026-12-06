import assert from 'node:assert/strict';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? 'playwright');
const origin = new URL(process.env.ACCEPTANCE_ORIGIN ?? 'http://localhost:3000');
assert.ok(['localhost', '127.0.0.1'].includes(origin.hostname), 'Use a local fixture build');
const userId = '11111111-1111-4111-8111-111111111111';
const fixtureHost = 'career-journey-fixture.supabase.co';
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: ['--no-sandbox'] });
try {
  const context = await browser.newContext({ viewport: { width: 320, height: 800 } });
  const page = await context.newPage();
  const now = new Date().toISOString();
  const board = { id: 'board-1', employer_name: 'Synthetic Systems', provider: 'greenhouse', board_token: 'synthetic', enabled: true };
  let synced = false;
  let boardEnabled = false;
  let failInitialLoad = true;
  let rows = [];
  const vacancy = {
    id: 'vacancy-1', employer_name: board.employer_name, title: 'Lead Technical BA',
    provider: board.provider, external_id: 'role-1', location: 'London', workplace_type: 'remote',
    description: 'Own SQL mapping and APIs.', canonical_url: 'https://example.invalid/role-1',
    retrieved_at: now, review_status: 'new',
  };
  const onsite = { ...vacancy, id: 'vacancy-2', title: 'On-site Analyst', description: 'Business Analyst and Product Owner experience, requirements and APIs.', external_id: 'role-2', workplace_type: 'onsite' };
  const failures = [];
  page.on('pageerror', error => failures.push(error.message));
  await context.route('**/*', async route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin === origin.origin) return route.continue();
    if (url.hostname !== fixtureHost) return route.abort();
    const method = request.method();
    const respond = json => route.fulfill({ status: 200, json });
    if (url.pathname === '/functions/v1/sync-employer-jobs') {
      synced = true;
      return respond({ total: 2, boards: [{ employer: board.employer_name, count: 2 }, { employer: 'Unavailable board', count: 0, error: 'fixture failure' }] });
    }
    assert.equal(url.searchParams.get('user_id') ?? 'eq.' + request.postDataJSON()?.user_id, 'eq.' + userId);
    if (url.pathname === '/rest/v1/employer_boards') {
      if (method === 'PATCH') {
        boardEnabled = request.postDataJSON().enabled;
        return route.fulfill({ status: 204 });
      }
      return respond([{ ...board, enabled: boardEnabled }]);
    }
    if (url.pathname === '/rest/v1/imported_vacancies') {
      if (method === 'PATCH') {
        vacancy.review_status = request.postDataJSON().review_status;
        return route.fulfill({ status: 204 });
      }
      if (failInitialLoad) {
        return route.fulfill({ status: 400, json: { message: 'Synthetic load failure' } });
      }
      return respond(synced ? [vacancy, onsite] : []);
    }
    if (url.pathname === '/rest/v1/opportunities') {
      if (method === 'POST') {
        const row = request.postDataJSON();
        rows.push({ ...row, created_at: row.updated_at });
        return route.fulfill({ status: 201 });
      }
      const id = url.searchParams.get('id')?.slice(3);
      const externalId = url.searchParams.get('external_id')?.slice(3);
      return respond(rows.filter(row => (!id || id === row.id) && (!externalId || externalId === row.external_id)));
    }
    throw new Error('Unexpected fixture request: ' + url.pathname);
  });
  await page.addInitScript(({ fixtureHost, userId }) => {
    const expires = Math.floor(Date.now() / 1000) + 3600;
    const payload = btoa(JSON.stringify({ sub: userId, exp: expires }));
    localStorage.setItem('sb-' + fixtureHost.split('.')[0] + '-auth-token', JSON.stringify({
      access_token: 'e30.' + payload + '.fixture', refresh_token: 'fixture', expires_at: expires,
      user: { id: userId, aud: 'authenticated', email: 'fixture@example.invalid' },
    }));
  }, { fixtureHost, userId });
  await page.goto(origin.href);
  await page.getByRole('button', { name: 'Discover jobs', exact: true }).first().click();
  await page.getByRole('heading', { name: "Couldn't load job discovery" }).waitFor();
  failInitialLoad = false;
  await page.getByRole('button', { name: 'Try loading again' }).click();
  const refresh = page.getByRole('button', { name: 'Refresh listings' });
  await refresh.waitFor();
  assert.equal(await refresh.isDisabled(), true);
  await page.getByRole('checkbox', { name: 'Enabled' }).click();
  await refresh.click();
  await page.getByRole('status').getByText(/Unavailable board/).waitFor();
  await page.getByRole('heading', { name: 'Lead Technical BA' }).waitFor();
  assert.equal(await page.getByRole('heading', { name: 'On-site Analyst' }).count(), 0);
  await page.getByRole('combobox').filter({ has: page.getByRole('option', { name: 'Target job titles' }) }).selectOption('all');
  await page.getByRole('heading', { name: 'On-site Analyst' }).waitFor();
  await page.getByLabel('Work arrangement').selectOption('remote');
  assert.equal(await page.getByRole('heading', { name: 'On-site Analyst' }).count(), 0);
  await page.getByLabel('Search imported vacancies').fill('SQL London Technical');
  await page.getByRole('heading', { name: 'Lead Technical BA' }).waitFor();
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.getByRole('button', { name: 'Save to opportunities' }).click();
  await page.getByRole('status').getByText(/Confirmed in My opportunities/).waitFor();
  await page.getByLabel('Review status').selectOption('saved');
  await page.getByRole('button', { name: 'Verify / save again' }).click();
  await page.getByRole('status').getByText(/Confirmed in My opportunities/).waitFor();
  assert.equal(rows.length, 1);
  assert.equal(rows[0].source_url, vacancy.canonical_url);
  assert.deepEqual(failures, []);
  console.log('Passed 320 px discovery, mixed refresh outcomes, save, and re-save with synthetic API responses.');
} finally {
  await browser.close();
}
