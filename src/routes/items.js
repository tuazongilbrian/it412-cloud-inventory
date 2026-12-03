const express = require('express');
const mongoose = require('mongoose');
const { Item, validateItemPayload } = require('../models/Item');

/**
 * Default MongoDB-backed item store adapter.
 */
const defaultItemStore = {
  isValidId(id) {
    return mongoose.Types.ObjectId.isValid(id);
  },
  async listItems() {
    return Item.find().sort({ createdAt: -1 }).lean();
  },
  async createItem(data) {
    const created = await Item.create(data);
    return created.toObject();
  },
  async updateItem(id, data) {
    return Item.findByIdAndUpdate(id, data, {
      new: true,
      runValidators: true
    }).lean();
  },
  async deleteItem(id) {
    return Item.findByIdAndDelete(id).lean();
  }
};

function isItemIdValid(itemStore, id) {
  if (typeof itemStore.isValidId === 'function') {
    return itemStore.isValidId(id);
  }
  return Boolean(id);
}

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

  // PUT /api/items/:id -> 200 OK on update, 400 Bad Request on invalid ID/body, 404 if missing
  router.put('/:id', async (req, res, next) => {
    try {
      const { id } = req.params;
      if (!isItemIdValid(itemStore, id)) {
        return res.status(400).json({
          error: 'Invalid item ID'
        });
      }

      const validation = validateItemPayload(req.body);
      if (!validation.valid) {
        return res.status(400).json({
          error: 'Validation failed',
          details: validation.errors
        });
      }

      const updatedItem = await itemStore.updateItem(id, validation.data);
      if (!updatedItem) {
        return res.status(404).json({
          error: 'Item not found'
        });
      }

      return res.status(200).json({
        message: 'Item updated successfully',
        item: updatedItem
      });
    } catch (error) {
      next(error);
    }
  });

  // DELETE /api/items/:id -> 200 OK on deletion, 400 Bad Request on invalid ID, 404 if missing
  router.delete('/:id', async (req, res, next) => {
    try {
      const { id } = req.params;
      if (!isItemIdValid(itemStore, id)) {
        return res.status(400).json({
          error: 'Invalid item ID'
        });
      }

      const deletedItem = await itemStore.deleteItem(id);
      if (!deletedItem) {
        return res.status(404).json({
          error: 'Item not found'
        });
      }

      return res.status(200).json({
        message: 'Item deleted successfully',
        item: deletedItem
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
