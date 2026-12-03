const CATALOG_BY_CATEGORY = {
  Peripherals: [
    'Wireless Mouse',
    'Mechanical Keyboard',
    'USB-C Hub',
    'Webcam',
    'Mouse Pad'
  ],
  'Computers & Monitors': [
    '24-inch IPS Monitor',
    'Laptop Stand',
    'Docking Station',
    'Laptop Cooling Pad'
  ],
  Networking: [
    'Cat6 LAN Cable',
    'Wi-Fi Router',
    'Gigabit Switch',
    'USB Wi-Fi Adapter'
  ],
  Storage: [
    '1TB External SSD',
    '64GB USB Flash Drive',
    'SD Card Reader'
  ],
  'Audio & Video': [
    'Noise-Canceling Headset',
    'Desktop Microphone',
    'HDMI Cable'
  ],
  'Office Supplies': [
    'Bond Paper (Ream)',
    'Whiteboard Marker Set',
    'Surge Protector'
  ]
};

const CUSTOM_OPTION_VALUE = '__custom__';

const form = document.getElementById('item-form');
const formHeading = document.getElementById('add-item-heading');
const categorySelect = document.getElementById('item-category');
const itemNameSelect = document.getElementById('item-name-select');
const customNameGroup = document.getElementById('custom-name-group');
const customNameInput = document.getElementById('custom-item-name');
const quantityInput = document.getElementById('item-quantity');
const priceInput = document.getElementById('item-price');
const submitBtn = document.getElementById('submit-btn');
const cancelEditBtn = document.getElementById('cancel-edit-btn');
const refreshBtn = document.getElementById('refresh-btn');
const feedbackEl = document.getElementById('form-feedback');
const tbody = document.getElementById('items-tbody');
const summaryCountEl = document.getElementById('summary-count');
const summaryValueEl = document.getElementById('summary-value');
const healthPill = document.getElementById('health-pill');
const healthText = document.getElementById('health-text');

let editingItemId = null;

function formatCurrency(value) {
  const amount = Number(value || 0);
  return `\u20B1${amount.toLocaleString('en-PH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`;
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

function populateCategories(extraCategory) {
  categorySelect.replaceChildren();
  const categories = Object.keys(CATALOG_BY_CATEGORY);
  if (extraCategory && !categories.includes(extraCategory)) {
    categories.push(extraCategory);
  }

  for (const category of categories) {
    const option = document.createElement('option');
    option.value = category;
    option.textContent = category;
    categorySelect.appendChild(option);
  }
}

function toggleCustomNameField(show) {
  customNameGroup.hidden = !show;
  customNameInput.required = show;
  if (!show) {
    customNameInput.value = '';
  }
}

function populateItemsForCategory(category) {
  const items = CATALOG_BY_CATEGORY[category] || [];
  itemNameSelect.replaceChildren();

  for (const itemName of items) {
    const option = document.createElement('option');
    option.value = itemName;
    option.textContent = itemName;
    itemNameSelect.appendChild(option);
  }

  const customOption = document.createElement('option');
  customOption.value = CUSTOM_OPTION_VALUE;
  customOption.textContent = 'Other (Custom item)...';
  itemNameSelect.appendChild(customOption);

  toggleCustomNameField(false);
}

function enterEditMode(item) {
  editingItemId = item._id;
  clearFeedback();

  const category = item.category || 'Peripherals';
  populateCategories(category);
  categorySelect.value = category;
  populateItemsForCategory(category);

  const catalogItems = CATALOG_BY_CATEGORY[category] || [];
  if (catalogItems.includes(item.name)) {
    itemNameSelect.value = item.name;
    toggleCustomNameField(false);
  } else {
    itemNameSelect.value = CUSTOM_OPTION_VALUE;
    toggleCustomNameField(true);
    customNameInput.value = item.name;
  }

  quantityInput.value = String(item.quantity);
  priceInput.value = String(item.price);

  formHeading.textContent = 'Edit Inventory Item';
  submitBtn.textContent = 'Update Item';
  cancelEditBtn.hidden = false;
  form.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function exitEditMode() {
  editingItemId = null;
  form.reset();
  populateCategories();
  populateItemsForCategory(categorySelect.value);
  formHeading.textContent = 'Add Inventory Item';
  submitBtn.textContent = 'Save to Cloud Database';
  cancelEditBtn.hidden = true;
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

async function handleDeleteItem(item) {
  const confirmed = window.confirm(`Delete "${item.name}" from inventory?`);
  if (!confirmed) {
    return;
  }

  clearFeedback();

  try {
    const response = await fetch(`/api/items/${encodeURIComponent(item._id)}`, {
      method: 'DELETE'
    });
    const data = await response.json();

    if (!response.ok) {
      showFeedback(data.error || 'Could not delete item.', 'error');
      return;
    }

    if (editingItemId === item._id) {
      exitEditMode();
    }

    showFeedback(`Deleted "${item.name}".`, 'success');
    await loadItems();
  } catch {
    showFeedback('Network error while deleting item.', 'error');
  }
}

function renderItems(data) {
  summaryCountEl.textContent = String(data.count ?? 0);
  summaryValueEl.textContent = formatCurrency(data.totalInventoryValue);

  tbody.replaceChildren();

  if (!data.items || data.items.length === 0) {
    const row = document.createElement('tr');
    const cell = document.createElement('td');
    cell.colSpan = 7;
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
    qtyCell.textContent = Number(item.quantity).toLocaleString('en-PH');

    const priceCell = document.createElement('td');
    priceCell.className = 'num';
    priceCell.textContent = formatCurrency(item.price);

    const totalCell = document.createElement('td');
    totalCell.className = 'num';
    totalCell.textContent = formatCurrency(item.totalValue);

    const statusCell = document.createElement('td');
    statusCell.appendChild(createStatusBadge(item.stockStatus));

    const actionsCell = document.createElement('td');
    actionsCell.className = 'actions-cell';

    const editBtn = document.createElement('button');
    editBtn.type = 'button';
    editBtn.className = 'btn-action btn-edit';
    editBtn.textContent = 'Edit';
    editBtn.addEventListener('click', () => enterEditMode(item));

    const deleteBtn = document.createElement('button');
    deleteBtn.type = 'button';
    deleteBtn.className = 'btn-action btn-delete';
    deleteBtn.textContent = 'Delete';
    deleteBtn.addEventListener('click', () => handleDeleteItem(item));

    actionsCell.append(editBtn, deleteBtn);
    row.append(nameCell, categoryCell, qtyCell, priceCell, totalCell, statusCell, actionsCell);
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
    cell.colSpan = 7;
    cell.className = 'empty-state';
    cell.textContent = 'Could not load items from the server.';
    row.appendChild(cell);
    tbody.appendChild(row);
  }
}

categorySelect.addEventListener('change', () => {
  populateItemsForCategory(categorySelect.value);
});

itemNameSelect.addEventListener('change', () => {
  const isCustom = itemNameSelect.value === CUSTOM_OPTION_VALUE;
  toggleCustomNameField(isCustom);
  if (isCustom) {
    customNameInput.focus();
  }
});

cancelEditBtn.addEventListener('click', () => {
  clearFeedback();
  exitEditMode();
});

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  clearFeedback();

  const formData = new FormData(form);
  const selectedItem = String(formData.get('itemSelect') || '');
  const resolvedName =
    selectedItem === CUSTOM_OPTION_VALUE
      ? String(formData.get('customName') || '').trim()
      : selectedItem;

  const payload = {
    name: resolvedName,
    category: String(formData.get('category') || ''),
    quantity: formData.get('quantity'),
    price: formData.get('price')
  };

  const isEditing = Boolean(editingItemId);
  const url = isEditing
    ? `/api/items/${encodeURIComponent(editingItemId)}`
    : '/api/items';
  const method = isEditing ? 'PUT' : 'POST';

  submitBtn.disabled = true;

  try {
    const response = await fetch(url, {
      method,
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

    exitEditMode();
    showFeedback(
      `${isEditing ? 'Updated' : 'Saved'} "${data.item.name}" (${data.item.stockStatus}).`,
      'success'
    );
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

populateCategories();
populateItemsForCategory(categorySelect.value);
loadHealth();
loadItems();
