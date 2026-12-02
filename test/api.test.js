const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');

const { createApp } = require('../src/app');

function createInMemoryStore() {
  const records = [];
  let nextId = 1;

  return {
    async listItems() {
      return [...records].reverse();
    },
    async createItem(data) {
      const created = {
        _id: String(nextId++),
        ...data,
        createdAt: new Date().toISOString()
      };
      records.push(created);
      return created;
    }
  };
}

async function withTestServer(run) {
  const store = createInMemoryStore();
  const app = createApp({
    itemStore: store,
    getDbStatus: () => 'connected'
  });

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));

  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    await run(baseUrl);
  } finally {
    await new Promise((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve()))
    );
  }
}

test('GET /api/health returns 200 OK with service and DB status', async () => {
  await withTestServer(async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/health`);
    const body = await res.json();

    assert.equal(res.status, 200);
    assert.equal(body.status, 'ok');
    assert.equal(body.database, 'connected');
  });
});

test('POST /api/items returns 201 Created and computes totalValue and stockStatus', async () => {
  await withTestServer(async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/items`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Mechanical Keyboard',
        category: 'Peripherals',
        quantity: 4,
        price: 75.5
      })
    });
    const body = await res.json();

    assert.equal(res.status, 201);
    assert.equal(body.item.name, 'Mechanical Keyboard');
    assert.equal(body.item.totalValue, 302);
    assert.equal(body.item.stockStatus, 'Low Stock');

    const listRes = await fetch(`${baseUrl}/api/items`);
    const listBody = await listRes.json();

    assert.equal(listRes.status, 200);
    assert.equal(listBody.count, 1);
    assert.equal(listBody.totalInventoryValue, 302);
    assert.equal(listBody.items[0].name, 'Mechanical Keyboard');
  });
});

test('POST /api/items returns 400 Bad Request on invalid payload', async () => {
  await withTestServer(async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/items`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: '',
        quantity: -3,
        price: 'abc'
      })
    });
    const body = await res.json();

    assert.equal(res.status, 400);
    assert.equal(body.error, 'Validation failed');
    assert.equal(body.details.length, 3);
  });
});

test('POST /api/items enforces max quantity limit of 10000', async () => {
  await withTestServer(async (baseUrl) => {
    const validRes = await fetch(`${baseUrl}/api/items`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Bond Paper (Ream)',
        category: 'Office Supplies',
        quantity: 10000,
        price: 220
      })
    });
    assert.equal(validRes.status, 201);

    const overLimitRes = await fetch(`${baseUrl}/api/items`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Bond Paper (Ream)',
        category: 'Office Supplies',
        quantity: 10001,
        price: 220
      })
    });
    const overLimitBody = await overLimitRes.json();

    assert.equal(overLimitRes.status, 400);
    assert.equal(overLimitBody.error, 'Validation failed');
  });
});

test('POST /api/items returns 400 Bad Request on malformed JSON', async () => {
  await withTestServer(async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/items`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{"name": "Broken"'
    });
    const body = await res.json();

    assert.equal(res.status, 400);
    assert.equal(body.error, 'Invalid JSON payload');
  });
});
