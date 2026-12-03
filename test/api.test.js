const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');

const { createApp } = require('../src/app');

function createInMemoryStore() {
  const records = [];
  let nextId = 1;

  return {
    isValidId(id) {
      return /^\d+$/.test(id);
    },
    async listItems() {
      return [...records].reverse();
    },
    async findById(id) {
      return records.find((item) => item._id === id) || null;
    },
    async findByName(name, excludeId) {
      const normalized = name.trim().toLowerCase();
      return (
        records.find(
          (item) =>
            item._id !== excludeId && item.name.trim().toLowerCase() === normalized
        ) || null
      );
    },
    async createItem(data) {
      const created = {
        _id: String(nextId++),
        ...data,
        createdAt: new Date().toISOString()
      };
      records.push(created);
      return created;
    },
    async updateItem(id, data) {
      const index = records.findIndex((item) => item._id === id);
      if (index === -1) {
        return null;
      }
      records[index] = {
        ...records[index],
        ...data,
        updatedAt: new Date().toISOString()
      };
      return records[index];
    },
    async deleteItem(id) {
      const index = records.findIndex((item) => item._id === id);
      if (index === -1) {
        return null;
      }
      const [removed] = records.splice(index, 1);
      return removed;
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

test('PUT /api/items/:id updates an existing item and handles invalid/missing IDs', async () => {
  await withTestServer(async (baseUrl) => {
    const createdRes = await fetch(`${baseUrl}/api/items`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Wireless Mouse',
        category: 'Peripherals',
        quantity: 3,
        price: 650
      })
    });
    const { item } = await createdRes.json();

    const updateRes = await fetch(`${baseUrl}/api/items/${item._id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Wireless Mouse',
        category: 'Peripherals',
        quantity: 12,
        price: 650
      })
    });
    const updatedBody = await updateRes.json();

    assert.equal(updateRes.status, 200);
    assert.equal(updatedBody.item.quantity, 12);
    assert.equal(updatedBody.item.totalValue, 7800);
    assert.equal(updatedBody.item.stockStatus, 'In Stock');

    const badIdRes = await fetch(`${baseUrl}/api/items/not-an-id`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Wireless Mouse',
        category: 'Peripherals',
        quantity: 1,
        price: 650
      })
    });
    assert.equal(badIdRes.status, 400);

    const missingRes = await fetch(`${baseUrl}/api/items/999`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Wireless Mouse',
        category: 'Peripherals',
        quantity: 1,
        price: 650
      })
    });
    assert.equal(missingRes.status, 404);
  });
});

test('DELETE /api/items/:id deletes an existing item and handles invalid/missing IDs', async () => {
  await withTestServer(async (baseUrl) => {
    const createdRes = await fetch(`${baseUrl}/api/items`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Cat6 LAN Cable',
        category: 'Networking',
        quantity: 5,
        price: 150
      })
    });
    const { item } = await createdRes.json();

    const deleteRes = await fetch(`${baseUrl}/api/items/${item._id}`, {
      method: 'DELETE'
    });
    const deleteBody = await deleteRes.json();

    assert.equal(deleteRes.status, 200);
    assert.equal(deleteBody.item._id, item._id);

    const listRes = await fetch(`${baseUrl}/api/items`);
    const listBody = await listRes.json();
    assert.equal(listBody.count, 0);

    const missingRes = await fetch(`${baseUrl}/api/items/${item._id}`, {
      method: 'DELETE'
    });
    assert.equal(missingRes.status, 404);

    const badIdRes = await fetch(`${baseUrl}/api/items/not-an-id`, {
      method: 'DELETE'
    });
    assert.equal(badIdRes.status, 400);
  });
});

test('POST and PUT reject duplicate item names case-insensitively with 400 Bad Request', async () => {
  await withTestServer(async (baseUrl) => {
    const firstRes = await fetch(`${baseUrl}/api/items`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Wireless Mouse',
        category: 'Peripherals',
        quantity: 5,
        price: 650
      })
    });
    assert.equal(firstRes.status, 201);

    const dupRes = await fetch(`${baseUrl}/api/items`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'wireless mouse',
        category: 'Peripherals',
        quantity: 10,
        price: 700
      })
    });
    const dupBody = await dupRes.json();
    assert.equal(dupRes.status, 400);
    assert.equal(dupBody.error, 'Duplicate item name');

    const secondRes = await fetch(`${baseUrl}/api/items`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Webcam',
        category: 'Peripherals',
        quantity: 4,
        price: 1200
      })
    });
    const { item: webcam } = await secondRes.json();

    const renameConflictRes = await fetch(`${baseUrl}/api/items/${webcam._id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Wireless Mouse',
        category: 'Peripherals',
        quantity: 4,
        price: 1200
      })
    });
    assert.equal(renameConflictRes.status, 400);
  });
});
