import {
  listWaitlistEntries,
  createWaitlistEntry,
  getWaitlistEntryById,
  updateWaitlistEntry,
  notifyWaitlistEntry,
  convertWaitlistEntry,
  cancelWaitlistEntry,
} from '../../../services/clientActivationService.js';
import { getAlertTemplateByType } from '../../../services/alertTemplateService.js';
import { sendAlert } from '../../../services/alertService.js';
import { getTenantContext } from '../../../utils/tenantContext.js';

// List waitlist entries with filters
export const listWaitlistController = async (req, res, next) => {
  try {
    const tenantId = getTenantContext(req);
    const { status, urgency, preferredDate, limit = 50, offset = 0 } = req.query;

    const filters = {
      status,
      urgency,
      preferredDate,
      limit: parseInt(limit, 10),
      offset: parseInt(offset, 10),
    };

    const entries = await listWaitlistEntries(tenantId, filters);

    res.json({
      success: true,
      data: entries,
      pagination: {
        total: entries.length,
        limit: filters.limit,
        offset: filters.offset,
      },
      message: 'Waitlist entries retrieved successfully',
      code: 'WAITLIST_LIST_SUCCESS',
    });
  } catch (error) {
    next(error);
  }
};

// Create new waitlist entry
export const createWaitlistController = async (req, res, next) => {
  try {
    const tenantId = getTenantContext(req);
    const entryData = {
      clientPhone: req.body.clientPhone,
      clientName: req.body.clientName,
      preferredService: req.body.preferredService,
      preferredBarberId: req.body.preferredBarberId,
      preferredDate: req.body.preferredDate,
      preferredTimeStart: req.body.preferredTimeStart,
      preferredTimeEnd: req.body.preferredTimeEnd,
      urgency: req.body.urgency || 'normal',
      notes: req.body.notes,
      status: 'waiting',
      notificationCount: 0,
      source: req.body.source || 'manual',
    };

    const entry = await createWaitlistEntry(tenantId, entryData);

    res.status(201).json({
      success: true,
      data: entry,
      message: 'Waitlist entry created successfully',
      code: 'WAITLIST_CREATED',
    });
  } catch (error) {
    next(error);
  }
};

// Get specific waitlist entry
export const getWaitlistController = async (req, res, next) => {
  try {
    const tenantId = getTenantContext(req);
    const { id } = req.params;

    const entry = await getWaitlistEntryById(tenantId, id);

    if (!entry) {
      return res.status(404).json({
        success: false,
        message: 'Waitlist entry not found',
        code: 'WAITLIST_NOT_FOUND',
      });
    }

    res.json({
      success: true,
      data: entry,
      message: 'Waitlist entry retrieved successfully',
      code: 'WAITLIST_RETRIEVED',
    });
  } catch (error) {
    next(error);
  }
};

// Update waitlist entry
export const updateWaitlistController = async (req, res, next) => {
  try {
    const tenantId = getTenantContext(req);
    const { id } = req.params;
    const updates = req.body;

    const entry = await updateWaitlistEntry(tenantId, id, updates);

    if (!entry) {
      return res.status(404).json({
        success: false,
        message: 'Waitlist entry not found',
        code: 'WAITLIST_NOT_FOUND',
      });
    }

    res.json({
      success: true,
      data: entry,
      message: 'Waitlist entry updated successfully',
      code: 'WAITLIST_UPDATED',
    });
  } catch (error) {
    next(error);
  }
};

// Remove from waitlist
export const removeWaitlistController = async (req, res, next) => {
  try {
    const tenantId = getTenantContext(req);
    const { id } = req.params;

    await cancelWaitlistEntry(tenantId, id);

    res.json({
      success: true,
      message: 'Waitlist entry removed successfully',
      code: 'WAITLIST_REMOVED',
    });
  } catch (error) {
    next(error);
  }
};

// Send notification to waitlist entry
export const notifyWaitlistController = async (req, res, next) => {
  try {
    const tenantId = getTenantContext(req);
    const { id } = req.params;

    // Get the waitlist entry
    const entry = await getWaitlistEntryById(tenantId, id);

    if (!entry) {
      return res.status(404).json({
        success: false,
        message: 'Waitlist entry not found',
        code: 'WAITLIST_NOT_FOUND',
      });
    }

    // Get waitlist notification template
    const template = await getAlertTemplateByType({
      tenantId,
      alertType: 'waitlist_notification',
    });

    if (!template) {
      return res.status(400).json({
        success: false,
        message: 'Waitlist notification template not found',
        code: 'TEMPLATE_NOT_FOUND',
      });
    }

    // Build notification message with variables
    const variables = {
      nome: entry.clientName || 'Cliente',
      data: entry.preferredDate
        ? new Date(entry.preferredDate).toLocaleDateString('pt-BR')
        : 'em breve',
      hora: entry.preferredTimeStart || 'horário disponível',
      barbeiro: entry.preferredBarberId || 'qualquer barbeiro',
      servico: entry.preferredService || 'serviço desejado',
    };

    // Send WhatsApp message
    await sendAlert({
      tenantId,
      templateId: template.id,
      recipient: entry.clientPhone,
      variables,
      relatedRecordId: entry.id,
      relatedRecordType: 'waitlist',
    });

    // Update entry status
    const updatedEntry = await notifyWaitlistEntry(tenantId, id);

    res.json({
      success: true,
      data: updatedEntry,
      message: 'Notification sent successfully',
      code: 'NOTIFICATION_SENT',
    });
  } catch (error) {
    next(error);
  }
};

// Convert waitlist entry to appointment
export const convertWaitlistController = async (req, res, next) => {
  try {
    const tenantId = getTenantContext(req);
    const { id } = req.params;
    const { appointmentId } = req.body;

    if (!appointmentId) {
      return res.status(400).json({
        success: false,
        message: 'Appointment ID is required',
        code: 'APPOINTMENT_ID_REQUIRED',
      });
    }

    const entry = await convertWaitlistEntry(tenantId, id, appointmentId);

    if (!entry) {
      return res.status(404).json({
        success: false,
        message: 'Waitlist entry not found',
        code: 'WAITLIST_NOT_FOUND',
      });
    }

    res.json({
      success: true,
      data: entry,
      message: 'Waitlist entry converted to appointment successfully',
      code: 'WAITLIST_CONVERTED',
    });
  } catch (error) {
    next(error);
  }
};

// Get waitlist metrics
export const getWaitlistMetricsController = async (req, res, next) => {
  try {
    const tenantId = getTenantContext(req);

    // Fetch all entries for metrics calculation
    const entries = await listWaitlistEntries(tenantId, {});

    // Calculate metrics
    const total = entries.length;
    const waiting = entries.filter((e) => e.status === 'waiting').length;
    const notified = entries.filter((e) => e.status === 'notified').length;
    const converted = entries.filter((e) => e.status === 'converted').length;
    const expired = entries.filter((e) => e.status === 'expired').length;
    const cancelled = entries.filter((e) => e.status === 'cancelled').length;

    // Conversion rate
    const conversionRate =
      total > 0 ? Math.round((converted / total) * 100) : 0;

    // Average wait time for converted entries (in hours)
    const convertedEntries = entries.filter((e) => e.status === 'converted');
    let avgWaitTimeHours = 0;
    if (convertedEntries.length > 0) {
      const totalWaitMs = convertedEntries.reduce((sum, e) => {
        const created = new Date(e.createdAt).getTime();
        const converted = e.convertedToAppointmentId
          ? new Date().getTime()
          : created;
        return sum + (converted - created);
      }, 0);
      avgWaitTimeHours = Math.round(
        totalWaitMs / convertedEntries.length / (1000 * 60 * 60)
      );
    }

    // Slots filled in last 30 days
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    const slotsFilledLast30Days = entries.filter(
      (e) =>
        e.status === 'converted' && new Date(e.updatedAt) >= thirtyDaysAgo
    ).length;

    // Notification response rate
    const notifiedEntries = entries.filter((e) => e.status !== 'waiting');
    const respondedEntries = entries.filter(
      (e) => e.status === 'converted' || e.status === 'cancelled'
    );
    const responseRate =
      notifiedEntries.length > 0
        ? Math.round((respondedEntries.length / notifiedEntries.length) * 100)
        : 0;

    // Timeout rate
    const timeoutRate =
      notifiedEntries.length > 0
        ? Math.round((expired / notifiedEntries.length) * 100)
        : 0;

    res.json({
      success: true,
      data: {
        total,
        waiting,
        notified,
        converted,
        expired,
        cancelled,
        conversionRate,
        avgWaitTimeHours,
        slotsFilledLast30Days,
        responseRate,
        timeoutRate,
      },
      message: 'Waitlist metrics retrieved successfully',
      code: 'WAITLIST_METRICS_SUCCESS',
    });
  } catch (error) {
    next(error);
  }
};
