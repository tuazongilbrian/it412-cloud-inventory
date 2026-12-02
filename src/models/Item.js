const mongoose = require('mongoose');

const MAX_QUANTITY = 10000;

/**
 * Derive business logic fields (totalValue and stockStatus) from validated item input.
 */
function computeItemMetrics({ name, quantity, price, category }) {
  const normalizedName = name.trim();
  const normalizedCategory =
    typeof category === 'string' && category.trim() ? category.trim() : 'General';
  const totalValue = Number((quantity * price).toFixed(2));

  let stockStatus = 'In Stock';
  if (quantity === 0) {
    stockStatus = 'Out of Stock';
  } else if (quantity <= 5) {
    stockStatus = 'Low Stock';
  }

  return {
    name: normalizedName,
    category: normalizedCategory,
    quantity,
    price: Number(price.toFixed(2)),
    totalValue,
    stockStatus
  };
}

/**
 * Validate raw request payload for creating an inventory item.
 * Returns { valid, errors, data }.
 */
function validateItemPayload(payload) {
  const errors = [];

  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return {
      valid: false,
      errors: ['Request body must be a JSON object.'],
      data: null
    };
  }

  const { name, quantity, price, category } = payload;

  if (typeof name !== 'string' || name.trim().length === 0) {
    errors.push('Field "name" is required and must be a non-empty string.');
  } else if (name.trim().length > 100) {
    errors.push('Field "name" must be 100 characters or fewer.');
  }

  const parsedQuantity = Number(quantity);
  if (
    quantity === undefined ||
    quantity === null ||
    quantity === '' ||
    !Number.isInteger(parsedQuantity) ||
    parsedQuantity < 0 ||
    parsedQuantity > MAX_QUANTITY
  ) {
    errors.push(
      `Field "quantity" is required and must be an integer between 0 and ${MAX_QUANTITY}.`
    );
  }

  const parsedPrice = Number(price);
  if (
    price === undefined ||
    price === null ||
    price === '' ||
    !Number.isFinite(parsedPrice) ||
    parsedPrice < 0
  ) {
    errors.push('Field "price" is required and must be a non-negative number.');
  }

  if (category !== undefined && typeof category !== 'string') {
    errors.push('Field "category" must be a string if provided.');
  }

  if (errors.length > 0) {
    return { valid: false, errors, data: null };
  }

  return {
    valid: true,
    errors: [],
    data: computeItemMetrics({
      name,
      quantity: parsedQuantity,
      price: parsedPrice,
      category
    })
  };
}

const itemSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100
    },
    category: {
      type: String,
      default: 'General',
      trim: true,
      maxlength: 50
    },
    quantity: {
      type: Number,
      required: true,
      min: 0,
      max: MAX_QUANTITY
    },
    price: {
      type: Number,
      required: true,
      min: 0
    },
    totalValue: {
      type: Number,
      required: true,
      min: 0
    },
    stockStatus: {
      type: String,
      enum: ['In Stock', 'Low Stock', 'Out of Stock'],
      required: true
    }
  },
  {
    timestamps: true
  }
);

const Item = mongoose.model('Item', itemSchema);

module.exports = {
  Item,
  MAX_QUANTITY,
  computeItemMetrics,
  validateItemPayload
};
