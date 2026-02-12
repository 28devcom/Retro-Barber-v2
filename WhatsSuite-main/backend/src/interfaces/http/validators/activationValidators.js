import { body, param, query } from 'express-validator';

const phoneRule = (field) =>
  field
    .isString()
    .trim()
    .isLength({ min: 6, max: 32 })
    .withMessage('Teléfono inválido');

const uuidRule = (field) =>
  field
    .isUUID()
    .withMessage('ID inválido');

export const createActivationValidator = [
  phoneRule(body('phone')),
  body('name')
    .optional({ nullable: true })
    .isString()
    .trim()
    .isLength({ min: 1, max: 255 })
    .withMessage('Nome inválido'),
  body('source')
    .optional({ nullable: true })
    .isString()
    .trim()
    .isIn(['manual', 'auto', 'import', 'api'])
    .withMessage('Fonte inválida'),
  body('sessionName')
    .optional({ nullable: true })
    .isString()
    .trim()
    .isLength({ max: 100 })
    .withMessage('Nome da sessão inválido'),
];

export const resendActivationValidator = [
  uuidRule(param('id')),
  body('sessionName')
    .optional({ nullable: true })
    .isString()
    .trim()
    .isLength({ max: 100 })
    .withMessage('Nome da sessão inválido'),
];

export const getActivationValidator = [
  uuidRule(param('id')),
];

export const listActivationsValidator = [
  query('status')
    .optional({ nullable: true })
    .isString()
    .isIn(['pending', 'sent', 'responded', 'activated', 'expired', 'failed'])
    .withMessage('Status inválido'),
  query('source')
    .optional({ nullable: true })
    .isString()
    .withMessage('Fonte inválida'),
  query('limit')
    .optional({ nullable: true })
    .isInt({ min: 1, max: 1000 })
    .withMessage('Limite deve ser entre 1 e 1000'),
  query('offset')
    .optional({ nullable: true })
    .isInt({ min: 0 })
    .withMessage('Offset deve ser maior ou igual a 0'),
];

export const verifyActivationValidator = [
  param('code')
    .isString()
    .trim()
    .isLength({ min: 4, max: 32 })
    .withMessage('Código de ativação inválido'),
];

export const finalizeActivationValidator = [
  param('code')
    .isString()
    .trim()
    .isLength({ min: 4, max: 32 })
    .withMessage('Código de ativação inválido'),
];
