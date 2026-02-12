import { body, param, query } from 'express-validator';

const isValidTime = (value) => {
  if (!value) return true;
  return /^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/.test(value);
};

const isValidDate = (value) => {
  if (!value) return true;
  return !isNaN(Date.parse(value));
};

const isValidPhone = (value) => {
  if (!value) return false;
  // Brazilian phone number format: +55XXYYYYYYYY or XXYYYYYYYY
  const cleaned = value.replace(/\D/g, '');
  return cleaned.length >= 10 && cleaned.length <= 13;
};

// Create waitlist entry validator
export const createWaitlistValidator = [
  body('clientPhone')
    .notEmpty()
    .withMessage('Client phone is required')
    .custom(isValidPhone)
    .withMessage('Invalid phone number format'),

  body('clientName')
    .optional()
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage('Client name must be between 2 and 100 characters'),

  body('preferredService')
    .optional()
    .trim()
    .isLength({ max: 100 })
    .withMessage('Service name must not exceed 100 characters'),

  body('preferredBarberId')
    .optional()
    .isString()
    .isLength({ min: 1, max: 50 })
    .withMessage('Invalid barber ID format'),

  body('preferredDate')
    .optional()
    .custom(isValidDate)
    .withMessage('Invalid date format'),

  body('preferredTimeStart')
    .optional()
    .custom(isValidTime)
    .withMessage('Invalid time format (HH:MM)'),

  body('preferredTimeEnd')
    .optional()
    .custom(isValidTime)
    .withMessage('Invalid time format (HH:MM)'),

  body('urgency')
    .optional()
    .isIn(['low', 'normal', 'high'])
    .withMessage('Urgency must be one of: low, normal, high'),

  body('notes')
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage('Notes must not exceed 500 characters'),

  body('source')
    .optional()
    .isIn(['manual', 'website', 'whatsapp', 'system'])
    .withMessage('Source must be one of: manual, website, whatsapp, system'),
];

// Update waitlist entry validator
export const updateWaitlistValidator = [
  param('id')
    .notEmpty()
    .withMessage('Entry ID is required')
    .isString()
    .isLength({ min: 1, max: 50 })
    .withMessage('Invalid entry ID format'),

  body('clientPhone')
    .optional()
    .custom(isValidPhone)
    .withMessage('Invalid phone number format'),

  body('clientName')
    .optional()
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage('Client name must be between 2 and 100 characters'),

  body('preferredService')
    .optional()
    .trim()
    .isLength({ max: 100 })
    .withMessage('Service name must not exceed 100 characters'),

  body('preferredBarberId')
    .optional()
    .isString()
    .isLength({ min: 1, max: 50 })
    .withMessage('Invalid barber ID format'),

  body('preferredDate')
    .optional()
    .custom(isValidDate)
    .withMessage('Invalid date format'),

  body('preferredTimeStart')
    .optional()
    .custom(isValidTime)
    .withMessage('Invalid time format (HH:MM)'),

  body('preferredTimeEnd')
    .optional()
    .custom(isValidTime)
    .withMessage('Invalid time format (HH:MM)'),

  body('urgency')
    .optional()
    .isIn(['low', 'normal', 'high'])
    .withMessage('Urgency must be one of: low, normal, high'),

  body('notes')
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage('Notes must not exceed 500 characters'),

  body('status')
    .optional()
    .isIn(['waiting', 'notified', 'converted', 'expired', 'cancelled'])
    .withMessage(
      'Status must be one of: waiting, notified, converted, expired, cancelled'
    ),
];

// List waitlist entries validator
export const listWaitlistValidator = [
  query('status')
    .optional()
    .isIn(['waiting', 'notified', 'converted', 'expired', 'cancelled'])
    .withMessage(
      'Status must be one of: waiting, notified, converted, expired, cancelled'
    ),

  query('urgency')
    .optional()
    .isIn(['low', 'normal', 'high'])
    .withMessage('Urgency must be one of: low, normal, high'),

  query('preferredDate')
    .optional()
    .custom(isValidDate)
    .withMessage('Invalid date format'),

  query('limit')
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage('Limit must be between 1 and 100')
    .toInt(),

  query('offset')
    .optional()
    .isInt({ min: 0 })
    .withMessage('Offset must be a non-negative integer')
    .toInt(),
];

// Get waitlist entry validator
export const getWaitlistValidator = [
  param('id')
    .notEmpty()
    .withMessage('Entry ID is required')
    .isString()
    .isLength({ min: 1, max: 50 })
    .withMessage('Invalid entry ID format'),
];

// Notify waitlist entry validator
export const notifyWaitlistValidator = [
  param('id')
    .notEmpty()
    .withMessage('Entry ID is required')
    .isString()
    .isLength({ min: 1, max: 50 })
    .withMessage('Invalid entry ID format'),
];

// Convert waitlist entry validator
export const convertWaitlistValidator = [
  param('id')
    .notEmpty()
    .withMessage('Entry ID is required')
    .isString()
    .isLength({ min: 1, max: 50 })
    .withMessage('Invalid entry ID format'),

  body('appointmentId')
    .notEmpty()
    .withMessage('Appointment ID is required')
    .isString()
    .isLength({ min: 1, max: 50 })
    .withMessage('Invalid appointment ID format'),
];
