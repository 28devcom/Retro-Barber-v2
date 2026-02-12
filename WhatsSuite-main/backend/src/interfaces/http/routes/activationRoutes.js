import { Router } from 'express';
import { authorize } from '../middlewares/authMiddleware.js';
import validateRequest from '../middlewares/validateRequest.js';
import { ROLES } from '../../../domain/user/user.js';
import {
  createActivationController,
  resendActivationController,
  listActivationsController,
  getActivationController,
  verifyActivationController,
  finalizeActivationController,
  getActivationMetricsController,
} from '../controllers/activationController.js';
import {
  createActivationValidator,
  resendActivationValidator,
  listActivationsValidator,
  getActivationValidator,
  verifyActivationValidator,
  finalizeActivationValidator,
} from '../validators/activationValidators.js';

const router = Router();

// Admin-only endpoints
router.post(
  '/clients/:id/activate',
  authorize(ROLES.ADMIN, ROLES.SUPERVISOR),
  createActivationValidator,
  validateRequest,
  createActivationController
);

router.post(
  '/:id/resend',
  authorize(ROLES.ADMIN, ROLES.SUPERVISOR),
  resendActivationValidator,
  validateRequest,
  resendActivationController
);

router.get(
  '/',
  authorize(ROLES.ADMIN, ROLES.SUPERVISOR),
  listActivationsValidator,
  validateRequest,
  listActivationsController
);

router.get(
  '/metrics',
  authorize(ROLES.ADMIN, ROLES.SUPERVISOR),
  getActivationMetricsController
);

router.get(
  '/:id',
  authorize(ROLES.ADMIN, ROLES.SUPERVISOR),
  getActivationValidator,
  validateRequest,
  getActivationController
);

// Public endpoints (no auth required)
router.get(
  '/verify/:code',
  verifyActivationValidator,
  validateRequest,
  verifyActivationController
);

router.post(
  '/activate/:code',
  finalizeActivationValidator,
  validateRequest,
  finalizeActivationController
);

export default router;
