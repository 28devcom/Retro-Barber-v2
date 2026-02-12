import httpStatus from 'http-status';
import {
  createActivation,
  sendInvitation,
  getActivationById,
  getActivationByCode,
  verifyActivationToken,
  finalizeActivation,
  listActivations,
} from '../../../services/clientActivationService.js';

const ok = (data, message = 'OK', code = 'OK') => ({ success: true, data, message, code });

/**
 * Create and send activation for a client (admin only)
 * POST /api/v1/clients/:id/activate
 */
export const createActivationController = async (req, res, next) => {
  try {
    const { id: clientId } = req.params;
    const { phone, name, source = 'admin' } = req.body || {};
    const tenantId = req.user?.tenantId || req.tenantId;

    // Create activation record
    const activation = await createActivation(tenantId, {
      clientPhone: phone,
      clientName: name,
      source,
      metadata: {
        clientId,
        createdBy: req.user?.id,
      },
    });

    // Send invitation via WhatsApp
    const activationWithInvitation = await sendInvitation(tenantId, activation.id, {
      sessionName: req.body?.sessionName,
    });

    res.status(httpStatus.CREATED).json(ok(activationWithInvitation, 'Activation created and invitation sent', 'CREATED'));
  } catch (err) {
    next(err);
  }
};

/**
 * Resend activation invitation (admin only)
 * POST /api/v1/activations/:id/resend
 */
export const resendActivationController = async (req, res, next) => {
  try {
    const { id: activationId } = req.params;
    const tenantId = req.user?.tenantId || req.tenantId;

    const activation = await sendInvitation(tenantId, activationId, {
      sessionName: req.body?.sessionName,
    });

    res.status(httpStatus.OK).json(ok(activation, 'Invitation resent', 'RESENT'));
  } catch (err) {
    next(err);
  }
};

/**
 * List activations (admin only)
 * GET /api/v1/activations
 */
export const listActivationsController = async (req, res, next) => {
  try {
    const tenantId = req.user?.tenantId || req.tenantId;
    const { status, source, limit = 50, offset = 0 } = req.query;

    const activations = await listActivations(tenantId, {
      status,
      source,
      limit: parseInt(limit, 10),
      offset: parseInt(offset, 10),
    });

    res.status(httpStatus.OK).json(ok(activations));
  } catch (err) {
    next(err);
  }
};

/**
 * Get activation by ID (admin only)
 * GET /api/v1/activations/:id
 */
export const getActivationController = async (req, res, next) => {
  try {
    const { id: activationId } = req.params;
    const tenantId = req.user?.tenantId || req.tenantId;

    const activation = await getActivationById(tenantId, activationId);

    if (!activation) {
      return res.status(httpStatus.NOT_FOUND).json({
        success: false,
        message: 'Activation not found',
        code: 'NOT_FOUND',
      });
    }

    res.status(httpStatus.OK).json(ok(activation));
  } catch (err) {
    next(err);
  }
};

/**
 * Verify activation token (public)
 * GET /api/v1/activations/verify/:code
 */
export const verifyActivationController = async (req, res, next) => {
  try {
    const { code: activationCode } = req.params;

    const verification = await verifyActivationToken(activationCode);

    if (!verification.valid) {
      return res.status(httpStatus.BAD_REQUEST).json({
        success: false,
        message: verification.reason,
        code: 'VERIFICATION_FAILED',
        activation: verification.activation,
      });
    }

    res.status(httpStatus.OK).json(ok({
      valid: true,
      activation: verification.activation,
    }, 'Token valid', 'VALID'));
  } catch (err) {
    next(err);
  }
};

/**
 * Finalize activation (public)
 * POST /api/v1/activations/activate/:code
 */
export const finalizeActivationController = async (req, res, next) => {
  try {
    const { code: activationCode } = req.params;

    const result = await finalizeActivation(activationCode);

    res.status(httpStatus.OK).json(ok(result, 'Activation successful', 'ACTIVATED'));
  } catch (err) {
    // Handle specific error cases
    if (err.message?.includes('expirado')) {
      return res.status(httpStatus.GONE).json({
        success: false,
        message: err.message,
        code: 'ACTIVATION_EXPIRED',
      });
    }
    if (err.message?.includes('já foi ativado')) {
      return res.status(httpStatus.CONFLICT).json({
        success: false,
        message: err.message,
        code: 'ALREADY_ACTIVATED',
      });
    }
    next(err);
  }
};

/**
 * Get activation metrics (admin only)
 * GET /api/v1/activations/metrics
 */
export const getActivationMetricsController = async (req, res, next) => {
  try {
    const tenantId = req.user?.tenantId || req.tenantId;

    const activations = await listActivations(tenantId, { limit: 10000 });

    const total = activations.length;
    const sent = activations.filter(a => a.status === 'sent').length;
    const activated = activations.filter(a => a.status === 'activated').length;
    const expired = activations.filter(a => a.status === 'expired').length;
    const pending = activations.filter(a => a.status === 'pending').length;

    // Calculate activation rate
    const activationRate = total > 0 ? Math.round((activated / total) * 100) : 0;

    // Calculate average time to activate (in hours)
    let totalHours = 0;
    let activatedCount = 0;
    activations.forEach(a => {
      if (a.status === 'activated' && a.invitationSentAt && a.activatedAt) {
        const sent = new Date(a.invitationSentAt);
        const activated = new Date(a.activatedAt);
        const hours = (activated - sent) / (1000 * 60 * 60);
        totalHours += hours;
        activatedCount++;
      }
    });
    const avgTimeToActivate = activatedCount > 0 ? Math.round(totalHours / activatedCount) : 0;

    res.status(httpStatus.OK).json(ok({
      total,
      sent,
      activated,
      expired,
      pending,
      activationRate,
      avgTimeToActivate,
    }));
  } catch (err) {
    next(err);
  }
};
