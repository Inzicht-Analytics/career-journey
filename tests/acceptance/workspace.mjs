import assert from 'node:assert/strict';

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? 'playwright');
const origin = new URL(process.env.ACCEPTANCE_ORIGIN ?? 'http://localhost:3000');
assert.ok(['localhost', '127.0.0.1'].includes(origin.hostname), 'Use a local fixture build');

const fixtureHost = 'career-journey-fixture.supabase.co';
const userId = '11111111-1111-4111-8111-111111111111';
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ['--no-sandbox'],
});

try {
  const context = await browser.newContext({ viewport: { width: 375, height: 812 }, timezoneId: 'Africa/Johannesburg' });
  const page = await context.newPage();
  const rows = new Map();
  const documents = new Map();
  let rejectNextStatus = false;
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));

  await context.route('**/*', async route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin === origin.origin) return route.continue();
    if (url.hostname !== fixtureHost) return route.abort();

    const id = url.searchParams.get('id')?.slice(3);
    const verb = request.method();
    const respond = (json, status = 200) => route.fulfill({ status, json });
    if (url.pathname === '/rest/v1/application_drafts') {
      if (verb === 'GET') {
        assert.equal(url.searchParams.get('user_id'), 'eq.' + userId);
        return respond([...documents.values()]);
      }
      const body = request.postDataJSON();
      if (verb === 'POST') {
        assert.equal(body.user_id, userId);
        documents.set(body.document_key, body);
      } else {
        assert.equal(verb, 'PATCH');
        const key = url.searchParams.get('document_key').slice(3);
        const previous = documents.get(key);
        assert.equal(url.searchParams.get('revision'), 'eq.' + previous.revision);
        documents.set(key, { ...previous, ...body });
      }
      return respond({ revision: body.revision });
    }
    if (url.pathname !== '/rest/v1/opportunities') {
      throw new Error('Unexpected fixture request: ' + url.pathname);
    }
    switch (verb) {
      case 'GET':
        assert.equal(url.searchParams.get('user_id'), 'eq.' + userId);
        assert.match(url.searchParams.get('select'), /\bfollow_up_at\b/);
        return respond([...rows.values()]);
      case 'POST': {
        const body = request.postDataJSON();
        assert.equal(body.user_id, userId);
        rows.set(body.id, { ...rows.get(body.id), ...body, created_at: body.updated_at });
        return route.fulfill({ status: 201 });
      }
      case 'PATCH': {
        assert.equal(url.searchParams.get('user_id'), 'eq.' + userId);
        const body = request.postDataJSON();
        assert.deepEqual(Object.keys(body).sort(), ['status', 'updated_at']);
        if (rejectNextStatus) {
          rejectNextStatus = false;
          return respond({ message: 'Synthetic write failure' }, 400);
        }
        rows.set(id, { ...rows.get(id), ...body });
        return respond([{ id }]);
      }
      case 'DELETE':
        rows.delete(id);
        return route.fulfill({ status: 204 });
      default:
        throw new Error('Unexpected fixture method: ' + verb);
    }
  });

  await page.addInitScript(({ fixtureHost, userId }) => {
    const user = { id: userId, aud: 'authenticated', email: 'fixture@example.invalid' };
    const payload = btoa(JSON.stringify({ sub: userId, exp: Math.floor(Date.now() / 1000) + 3600 }));
    const key = 'sb-' + fixtureHost.split('.')[0] + '-auth-token';
    localStorage.setItem(key, JSON.stringify({
      access_token: 'e30.' + payload + '.fixture',
      refresh_token: 'fixture',
      token_type: 'bearer',
      expires_at: Math.floor(Date.now() / 1000) + 3600,
      user,
    }));
  }, { fixtureHost, userId });

  await page.clock.setFixedTime(new Date('2026-12-02T10:00:00Z'));
  await page.goto(origin.href);
  await page.getByRole('button', { name: 'Add opportunity', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Save & assess fit' }).click();
  await dialog.getByRole('alert').getByText('Please add the job title.').waitFor();
  await dialog.getByLabel('Job title').fill('Synthetic Technical BA');
  await dialog.getByLabel('Job description').fill('Own SQL data mapping and API requirements.');
  await dialog.getByLabel('Follow-up date and time').fill('2026-12-01T15:30');
  await dialog.getByRole('button', { name: 'Save & assess fit' }).click();
  await page.getByText('0 today · 1 overdue').waitFor();
  await page.getByRole('button', { name: 'View follow-ups' }).click();
  await page.getByText('Follow-up overdue', { exact: false }).waitFor();
  assert.equal([...rows.values()][0].follow_up_at, '2026-12-01T13:30:00.000Z');

  await page.getByRole('button', { name: 'Tailor CV & cover letter' }).click();
  const editor = page.getByRole('dialog', { name: 'Application drafts' });
  await editor.getByLabel('Master CV').fill('Example Candidate\nExperience\nOwned SQL mapping and API requirements for a client.');
  await editor.getByRole('button', { name: 'Save master CV' }).click();
  await editor.getByText('Master CV saved to your account.').waitFor();
  await editor.getByRole('button', { name: 'Suggest examples from my CV' }).click();
  await editor.getByRole('button', { name: 'Create drafts' }).click();
  await editor.getByRole('textbox', { name: 'Cover letter', exact: true }).fill('An edited fixture letter.');
  await editor.getByRole('button', { name: 'Save both drafts' }).click();
  await editor.getByRole('button', { name: 'Both drafts saved ✓' }).waitFor();
  assert.match(await editor.getByRole('status').innerText(), /Reopen this vacancy/);
  await page.reload();
  await page.getByRole('button', { name: 'Tailor CV & cover letter' }).first().click();
  await editor.getByRole('textbox', { name: 'Cover letter', exact: true }).waitFor();
  assert.equal(await editor.getByRole('textbox', { name: 'Cover letter', exact: true }).inputValue(), 'An edited fixture letter.');
  await editor.getByRole('textbox', { name: 'Cover letter', exact: true }).fill('Second saved edit.');
  await editor.getByRole('button', { name: 'Save both drafts' }).click();
  await editor.getByRole('button', { name: 'Both drafts saved ✓' }).waitFor();
  assert.ok([...documents.values()].some(document => document.letter === 'Second saved edit.'));
  await editor.getByRole('button', { name: 'Close' }).click();
  await page.getByRole('button', { name: 'View follow-ups' }).click();

  const status = page.getByRole('combobox', { name: 'Application status' });
  rejectNextStatus = true;
  await status.selectOption('preparing');
  await page.getByRole('alert').waitFor();
  await page.waitForFunction(() => {
    const status = document.querySelector('[aria-label="Application status"]');
    return status?.value === 'saved' && !status.disabled;
  });
  await status.selectOption('preparing');
  await page.waitForFunction(() => {
    const status = document.querySelector('[aria-label="Application status"]');
    return status?.value === 'preparing' && !status.disabled;
  });
  assert.equal([...rows.values()][0].status, 'ready_to_apply');

  await page.reload();
  await page.getByRole('button', { name: 'View follow-ups' }).click();
  assert.equal(await status.inputValue(), 'preparing');
  await page.getByRole('button', { name: 'Edit details' }).click();
  assert.equal(await dialog.getByLabel('Follow-up date and time').inputValue(), '2026-12-01T15:30');
  await dialog.getByLabel('Follow-up date and time').fill('');
  await dialog.getByRole('button', { name: 'Save changes' }).click();
  await dialog.waitFor({ state: 'hidden' });
  assert.equal([...rows.values()][0].follow_up_at, null);
  await page.getByRole('combobox', { name: 'Filter opportunities' }).selectOption('active');

  page.once('dialog', confirmation => confirmation.accept());
  await page.getByRole('button', { name: 'Delete opportunity' }).click();
  await page.getByRole('heading', { name: 'Your shortlist starts here' }).waitFor();
  assert.equal(rows.size, 0);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  assert.deepEqual(errors, []);
  console.log('Passed mobile workspace acceptance with a synthetic Supabase fixture.');
} finally {
  await browser.close();
}
