import { Router } from 'express';
import {
  listWaitlistController,
  createWaitlistController,
  getWaitlistController,
  updateWaitlistController,
  removeWaitlistController,
  notifyWaitlistController,
  convertWaitlistController,
  getWaitlistMetricsController,
} from '../controllers/waitlistController.js';
import {
  createWaitlistValidator,
  updateWaitlistValidator,
  listWaitlistValidator,
  getWaitlistValidator,
  notifyWaitlistValidator,
  convertWaitlistValidator,
} from '../validators/waitlistValidators.js';
import { validate } from '../middleware/validate.js';

const router = Router();

// List waitlist entries with filters
router.get('/', listWaitlistValidator, validate, listWaitlistController);

// Create new waitlist entry
router.post('/', createWaitlistValidator, validate, createWaitlistController);

// Get waitlist metrics
router.get('/metrics', getWaitlistMetricsController);

// Get specific waitlist entry
router.get('/:id', getWaitlistValidator, validate, getWaitlistController);

// Update waitlist entry
router.put('/:id', updateWaitlistValidator, validate, updateWaitlistController);

// Remove from waitlist
router.delete('/:id', getWaitlistValidator, validate, removeWaitlistController);

// Send notification to waitlist entry
router.post('/:id/notify', notifyWaitlistValidator, validate, notifyWaitlistController);

// Convert waitlist entry to appointment
router.post('/:id/convert', convertWaitlistValidator, validate, convertWaitlistController);

export default router;
