const form = document.getElementById('item-form');
const submitBtn = document.getElementById('submit-btn');
const refreshBtn = document.getElementById('refresh-btn');
const feedbackEl = document.getElementById('form-feedback');
const tbody = document.getElementById('items-tbody');
const summaryCountEl = document.getElementById('summary-count');
const summaryValueEl = document.getElementById('summary-value');
const healthPill = document.getElementById('health-pill');
const healthText = document.getElementById('health-text');

function formatCurrency(value) {
  return `$${Number(value || 0).toFixed(2)}`;
}

function showFeedback(message, type) {
  feedbackEl.textContent = message;
  feedbackEl.className = `feedback is-${type}`;
  feedbackEl.hidden = false;
}

function clearFeedback() {
  feedbackEl.hidden = true;
  feedbackEl.textContent = '';
}

function createStatusBadge(status) {
  const badge = document.createElement('span');
  badge.textContent = status;

  if (status === 'In Stock') {
    badge.className = 'badge badge-in';
  } else if (status === 'Low Stock') {
    badge.className = 'badge badge-low';
  } else {
    badge.className = 'badge badge-out';
  }

  return badge;
}

function renderItems(data) {
  summaryCountEl.textContent = String(data.count ?? 0);
  summaryValueEl.textContent = formatCurrency(data.totalInventoryValue);

  tbody.replaceChildren();

  if (!data.items || data.items.length === 0) {
    const row = document.createElement('tr');
    const cell = document.createElement('td');
    cell.colSpan = 6;
    cell.className = 'empty-state';
    cell.textContent = 'No items saved yet. Add your first item using the form.';
    row.appendChild(cell);
    tbody.appendChild(row);
    return;
  }

  for (const item of data.items) {
    const row = document.createElement('tr');

    const nameCell = document.createElement('td');
    nameCell.textContent = item.name;

    const categoryCell = document.createElement('td');
    categoryCell.textContent = item.category || 'General';

    const qtyCell = document.createElement('td');
    qtyCell.className = 'num';
    qtyCell.textContent = String(item.quantity);

    const priceCell = document.createElement('td');
    priceCell.className = 'num';
    priceCell.textContent = formatCurrency(item.price);

    const totalCell = document.createElement('td');
    totalCell.className = 'num';
    totalCell.textContent = formatCurrency(item.totalValue);

    const statusCell = document.createElement('td');
    statusCell.appendChild(createStatusBadge(item.stockStatus));

    row.append(nameCell, categoryCell, qtyCell, priceCell, totalCell, statusCell);
    tbody.appendChild(row);
  }
}

async function loadHealth() {
  try {
    const response = await fetch('/api/health');
    const data = await response.json();
    const isConnected = response.ok && data.database === 'connected';
    healthPill.className = `status-pill ${isConnected ? 'is-ok' : 'is-error'}`;
    healthText.textContent = `API: ${data.status} | DB: ${data.database}`;
  } catch {
    healthPill.className = 'status-pill is-error';
    healthText.textContent = 'Service unreachable';
  }
}

async function loadItems() {
  try {
    const response = await fetch('/api/items');
    if (!response.ok) {
      throw new Error('Failed to fetch items');
    }
    const data = await response.json();
    renderItems(data);
  } catch {
    tbody.replaceChildren();
    const row = document.createElement('tr');
    const cell = document.createElement('td');
    cell.colSpan = 6;
    cell.className = 'empty-state';
    cell.textContent = 'Could not load items from the server.';
    row.appendChild(cell);
    tbody.appendChild(row);
  }
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  clearFeedback();

  const formData = new FormData(form);
  const payload = {
    name: String(formData.get('name') || ''),
    category: String(formData.get('category') || ''),
    quantity: formData.get('quantity'),
    price: formData.get('price')
  };

  submitBtn.disabled = true;

  try {
    const response = await fetch('/api/items', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    const data = await response.json();

    if (!response.ok) {
      const detailText = Array.isArray(data.details)
        ? data.details.join(' ')
        : data.error || 'Request failed.';
      showFeedback(detailText, 'error');
      return;
    }

    form.reset();
    showFeedback(`Saved "${data.item.name}" (${data.item.stockStatus}).`, 'success');
    await loadItems();
  } catch {
    showFeedback('Network error while saving item.', 'error');
  } finally {
    submitBtn.disabled = false;
  }
});

refreshBtn.addEventListener('click', () => {
  loadHealth();
  loadItems();
});

loadHealth();
loadItems();
