import {after, before, describe, it} from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtempSync, rmSync} from 'node:fs';
import {createServer} from 'node:net';
import {DatabaseSync} from 'node:sqlite';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

const rootDir = fileURLToPath(new URL('..', import.meta.url));

function getFreePort() {
  return new Promise((resolve, reject) => {
    const probe = createServer();
    probe.on('error', reject);
    probe.listen(0, '127.0.0.1', () => {
      const {port} = probe.address();
      probe.close(() => resolve(port));
    });
  });
}

async function startTestApp(dbFilePath) {
  const tempDir = mkdtempSync(join(tmpdir(), 'laundry-test-'));
  const dbPath = dbFilePath || join(tempDir, 'test.db');
  const port = await getFreePort();
  const baseUrl = `http://127.0.0.1:${port}`;
  const child = spawn(process.execPath, ['server.js'], {
    cwd: rootDir,
    env: {...process.env, PORT: String(port), DB_PATH: dbPath},
    stdio: 'ignore',
  });

  const deadline = Date.now() + 5000;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${baseUrl}/api/orders`);
      if (res.ok) break;
    } catch {
      await new Promise((r) => setTimeout(r, 50));
    }
  }

  const api = async (path, options = {}) => {
    const res = await fetch(`${baseUrl}${path}`, {
      headers: {'content-type': 'application/json', ...options.headers},
      ...options,
    });
    return {status: res.status, body: await res.json()};
  };

  const stop = async () => {
    if (child.exitCode === null) {
      await new Promise((resolve) => {
        child.once('exit', resolve);
        child.kill();
      });
    }
    rmSync(tempDir, {recursive: true, force: true});
  };

  return {api, stop};
}

describe('Laundry shop API - existing behavior & bug #7', () => {
  let app;
  before(async () => {
    app = await startTestApp();
  });
  after(async () => {
    await app.stop();
  });

  it('reproduces bug #7: applies 10% discount when weight is exactly 5 kg', async () => {
    const cases = [
      {service: 'wash_dry', weight: 5, expectedTotal: 90000},
      {service: 'wash', weight: 5, expectedTotal: 67500},
      {service: 'wash_iron', weight: 5, expectedTotal: 135000},
    ];

    for (const c of cases) {
      const res = await app.api('/api/orders', {
        method: 'POST',
        body: JSON.stringify({
          customer: `Khách 5kg ${c.service}`,
          phone: '0901222333',
          service: c.service,
          weight: c.weight,
        }),
      });
      assert.equal(res.status, 201);
      assert.equal(res.body.total, c.expectedTotal);
    }
  });

  it('does not apply discount below 5 kg and applies 10% above 5 kg', async () => {
    const under = await app.api('/api/orders', {
      method: 'POST',
      body: JSON.stringify({customer: 'Khách dưới 5kg', phone: '0901222334', service: 'wash_dry', weight: 4}),
    });
    assert.equal(under.status, 201);
    assert.equal(under.body.total, 80000);

    const over = await app.api('/api/orders', {
      method: 'POST',
      body: JSON.stringify({customer: 'Khách trên 5kg', phone: '0901222335', service: 'wash_dry', weight: 7}),
    });
    assert.equal(over.status, 201);
    assert.equal(over.body.total, 126000);
  });

  it('validates fields and handles status lifecycle & daily report', async () => {
    const badPhone = await app.api('/api/orders', {
      method: 'POST',
      body: JSON.stringify({customer: 'Khách A', phone: '123', service: 'wash', weight: 2}),
    });
    assert.equal(badPhone.status, 400);

    const created = await app.api('/api/orders', {
      method: 'POST',
      body: JSON.stringify({customer: 'Khách Luồng', phone: '0901999888', service: 'wash', weight: 2}),
    });
    assert.equal(created.status, 201);
    assert.equal(created.body.status, 'received');

    const washing = await app.api(`/api/orders/${created.body.id}/status`, {
      method: 'POST',
      body: JSON.stringify({status: 'washing'}),
    });
    assert.equal(washing.status, 200);
    assert.equal(washing.body.status, 'washing');

    const invalidCancel = await app.api(`/api/orders/${created.body.id}/status`, {
      method: 'POST',
      body: JSON.stringify({status: 'cancelled'}),
    });
    assert.equal(invalidCancel.status, 409);

    const ready = await app.api(`/api/orders/${created.body.id}/status`, {
      method: 'POST',
      body: JSON.stringify({status: 'ready'}),
    });
    assert.equal(ready.status, 200);

    const delivered = await app.api(`/api/orders/${created.body.id}/status`, {
      method: 'POST',
      body: JSON.stringify({status: 'delivered'}),
    });
    assert.equal(delivered.status, 200);
    assert.equal(delivered.body.status, 'delivered');
    assert.ok(delivered.body.deliveredDate);

    const report = await app.api('/api/report');
    assert.equal(report.status, 200);
    assert.ok(report.body.count >= 2);
    assert.ok(report.body.revenue >= 75000);
  });

  it('supports express orders: +30% after discount and same-day pickupDate', async () => {
    const express3kg = await app.api('/api/orders', {
      method: 'POST',
      body: JSON.stringify({
        customer: 'Khách Gấp 3kg',
        phone: '0901777001',
        service: 'wash_dry',
        weight: 3,
        express: true,
      }),
    });
    assert.equal(express3kg.status, 201);
    assert.equal(express3kg.body.total, 78000);
    assert.equal(express3kg.body.express, true);
    assert.equal(express3kg.body.pickupDate, express3kg.body.receivedDate);

    const express5kg = await app.api('/api/orders', {
      method: 'POST',
      body: JSON.stringify({
        customer: 'Khách Gấp 5kg',
        phone: '0901777002',
        service: 'wash_dry',
        weight: 5,
        express: true,
      }),
    });
    assert.equal(express5kg.status, 201);
    assert.equal(express5kg.body.total, 117000);
    assert.equal(express5kg.body.express, true);
    assert.equal(express5kg.body.pickupDate, express5kg.body.receivedDate);

    const regular = await app.api('/api/orders', {
      method: 'POST',
      body: JSON.stringify({
        customer: 'Khách Thường',
        phone: '0901777003',
        service: 'wash_dry',
        weight: 3,
        express: false,
      }),
    });
    assert.equal(regular.status, 201);
    assert.equal(regular.body.total, 60000);
    assert.equal(regular.body.express, false);
    const expectedRegularPickup = new Date(`${regular.body.receivedDate}T00:00:00`);
    expectedRegularPickup.setDate(expectedRegularPickup.getDate() + 2);
    const expectedDateStr = `${expectedRegularPickup.getFullYear()}-${String(expectedRegularPickup.getMonth() + 1).padStart(2, '0')}-${String(expectedRegularPickup.getDate()).padStart(2, '0')}`;
    assert.equal(regular.body.pickupDate, expectedDateStr);

    const invalidExpress = await app.api('/api/orders', {
      method: 'POST',
      body: JSON.stringify({
        customer: 'Khách Sai Kiểu',
        phone: '0901777004',
        service: 'wash_dry',
        weight: 3,
        express: 'true',
      }),
    });
    assert.equal(invalidExpress.status, 400);
  });

  it('migrates legacy shop.db without express column and preserves old orders untouched', async () => {
    const legacyDir = mkdtempSync(join(tmpdir(), 'laundry-legacy-'));
    const legacyDbPath = join(legacyDir, 'legacy.db');
    const legacyDb = new DatabaseSync(legacyDbPath);
    legacyDb.exec(`CREATE TABLE orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      customer TEXT, phone TEXT, service TEXT, weight REAL, total INTEGER,
      status TEXT, received_date TEXT, pickup_date TEXT, delivered_date TEXT
    )`);
    legacyDb
      .prepare(
        'INSERT INTO orders (customer,phone,service,weight,total,status,received_date,pickup_date,delivered_date) VALUES (?,?,?,?,?,?,?,?,?)',
      )
      .run('Phiếu Cũ', '0901888999', 'wash_dry', 5, 100000, 'received', '2026-12-20', '2026-12-22', null);
    legacyDb.close();

    const migratedApp = await startTestApp(legacyDbPath);
    try {
      const listRes = await migratedApp.api('/api/orders');
      assert.equal(listRes.status, 200);
      const oldOrder = listRes.body.find((o) => o.customer === 'Phiếu Cũ');
      assert.ok(oldOrder);
      assert.equal(oldOrder.total, 100000);
      assert.equal(oldOrder.pickupDate, '2026-12-22');
      assert.equal(oldOrder.express, false);

      const newExpress = await migratedApp.api('/api/orders', {
        method: 'POST',
        body: JSON.stringify({
          customer: 'Phiếu Mới Gấp',
          phone: '0901888000',
          service: 'wash_dry',
          weight: 5,
          express: true,
        }),
      });
      assert.equal(newExpress.status, 201);
      assert.equal(newExpress.body.total, 117000);
      assert.equal(newExpress.body.express, true);
    } finally {
      await migratedApp.stop();
      rmSync(legacyDir, {recursive: true, force: true});
    }
  });
});
