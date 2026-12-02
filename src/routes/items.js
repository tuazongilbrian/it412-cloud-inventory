const express = require('express');
const { Item, validateItemPayload } = require('../models/Item');

/**
 * Default MongoDB-backed item store adapter.
 */
const defaultItemStore = {
  async listItems() {
    return Item.find().sort({ createdAt: -1 }).lean();
  },
  async createItem(data) {
    const created = await Item.create(data);
    return created.toObject();
  }
};

/**
 * Create Express router for /api/items endpoints.
 */
function createItemsRouter(itemStore = defaultItemStore) {
  const router = express.Router();

  // GET /api/items -> 200 OK with persisted records and computed inventory totals
  router.get('/', async (_req, res, next) => {
    try {
      const items = await itemStore.listItems();
      const totalInventoryValue = Number(
        items.reduce((sum, item) => sum + (Number(item.totalValue) || 0), 0).toFixed(2)
      );

      res.status(200).json({
        count: items.length,
        totalInventoryValue,
        items
      });
    } catch (error) {
      next(error);
    }
  });

  // POST /api/items -> 201 Created on valid payload, 400 Bad Request on invalid payload
  router.post('/', async (req, res, next) => {
    try {
      const validation = validateItemPayload(req.body);
      if (!validation.valid) {
        return res.status(400).json({
          error: 'Validation failed',
          details: validation.errors
        });
      }

      const createdItem = await itemStore.createItem(validation.data);
      return res.status(201).json({
        message: 'Item created successfully',
        item: createdItem
      });
    } catch (error) {
      next(error);
    }
  });

  return router;
}

module.exports = {
  createItemsRouter,
  defaultItemStore
};
