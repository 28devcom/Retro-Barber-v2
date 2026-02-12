import { query } from '../infra/db/query.js';
import logger from '../infra/logging/logger.js';

/**
 * Alert Metrics Service
 * 
 * Handles alert analytics, trends, and reporting.
 */

class AlertMetricsService {
  constructor({ tenantId = 'default' } = {}) {
    this.tenantId = tenantId;
  }

  /**
   * Get alert metrics with filters
   */
  async getAlertMetrics({
    startDate = null,
    endDate = null,
    alertType = null,
    channel = null,
    status = null
  } = {}) {
    try {
      let whereClause = 'WHERE tenant_id = $1';
      const params = [this.tenantId];
      let paramIndex = 2;

      if (startDate) {
        whereClause += ` AND created_at >= $${paramIndex++}`;
        params.push(startDate);
      }
      if (endDate) {
        whereClause += ` AND created_at <= $${paramIndex++}`;
        params.push(endDate);
      }
      if (alertType) {
        whereClause += ` AND alert_type = $${paramIndex++}`;
        params.push(alertType);
      }
      if (channel) {
        whereClause += ` AND channel = $${paramIndex++}`;
        params.push(channel);
      }
      if (status) {
        whereClause += ` AND status = $${paramIndex++}`;
        params.push(status);
      }

      const result = await query(
        `SELECT 
          COUNT(*) as total_alerts,
          COUNT(CASE WHEN status = 'sent' THEN 1 END) as sent_count,
          COUNT(CASE WHEN status = 'delivered' THEN 1 END) as delivered_count,
          COUNT(CASE WHEN status = 'read' THEN 1 END) as read_count,
          COUNT(CASE WHEN status = 'failed' THEN 1 END) as failed_count,
          COUNT(CASE WHEN status = 'pending' THEN 1 END) as pending_count,
          AVG(CASE 
            WHEN delivered_at IS NOT NULL AND sent_at IS NOT NULL 
            THEN EXTRACT(EPOCH FROM (delivered_at - sent_at)) 
            ELSE NULL 
          END) as avg_delivery_time_seconds,
          COUNT(DISTINCT recipient) as unique_recipients
         FROM alert_logs 
         ${whereClause}`,
        params
      );

      const stats = result.rows[0];
      const total = parseInt(stats.total_alerts) || 0;
      const delivered = parseInt(stats.delivered_count) || 0;
      const read = parseInt(stats.read_count) || 0;
      const failed = parseInt(stats.failed_count) || 0;

      return {
        totalAlerts: total,
        sentCount: parseInt(stats.sent_count) || 0,
        deliveredCount: delivered,
        readCount: read,
        failedCount: failed,
        pendingCount: parseInt(stats.pending_count) || 0,
        deliveryRate: total > 0 ? ((delivered + read) / total * 100).toFixed(2) : '0.00',
        readRate: total > 0 ? (read / total * 100).toFixed(2) : '0.00',
        failureRate: total > 0 ? (failed / total * 100).toFixed(2) : '0.00',
        avgDeliveryTimeSeconds: stats.avg_delivery_time_seconds ? 
          parseFloat(stats.avg_delivery_time_seconds).toFixed(2) : null,
        uniqueRecipients: parseInt(stats.unique_recipients) || 0
      };
    } catch (err) {
      logger.error({ err }, 'Error fetching alert metrics');
      throw err;
    }
  }

  /**
   * Get alert breakdown by type
   */
  async getAlertTypeBreakdown({ startDate = null, endDate = null } = {}) {
    try {
      let whereClause = 'WHERE tenant_id = $1';
      const params = [this.tenantId];
      let paramIndex = 2;

      if (startDate) {
        whereClause += ` AND created_at >= $${paramIndex++}`;
        params.push(startDate);
      }
      if (endDate) {
        whereClause += ` AND created_at <= $${paramIndex++}`;
        params.push(endDate);
      }

      const result = await query(
        `SELECT 
          alert_type,
          COUNT(*) as count,
          COUNT(CASE WHEN status IN ('delivered', 'read') THEN 1 END) as delivered
         FROM alert_logs 
         ${whereClause}
         GROUP BY alert_type
         ORDER BY count DESC`,
        params
      );

      return result.rows.map(row => ({
        alertType: row.alert_type,
        count: parseInt(row.count),
        delivered: parseInt(row.delivered)
      }));
    } catch (err) {
      logger.error({ err }, 'Error fetching alert type breakdown');
      throw err;
    }
  }

  /**
   * Get alert trends over time
   */
  async getAlertTrends({ 
    startDate, 
    endDate, 
    granularity = 'day' // 'day', 'week', 'month'
  }) {
    try {
      let dateFormat;
      let groupBy;
      
      switch (granularity) {
        case 'week':
          dateFormat = "DATE_TRUNC('week', created_at)";
          groupBy = "DATE_TRUNC('week', created_at)";
          break;
        case 'month':
          dateFormat = "DATE_TRUNC('month', created_at)";
          groupBy = "DATE_TRUNC('month', created_at)";
          break;
        case 'day':
        default:
          dateFormat = "DATE_TRUNC('day', created_at)";
          groupBy = "DATE_TRUNC('day', created_at)";
          break;
      }

      const result = await query(
        `SELECT 
          ${dateFormat} as date,
          COUNT(*) as total,
          COUNT(CASE WHEN status = 'sent' THEN 1 END) as sent,
          COUNT(CASE WHEN status IN ('delivered', 'read') THEN 1 END) as delivered,
          COUNT(CASE WHEN status = 'failed' THEN 1 END) as failed
         FROM alert_logs 
         WHERE tenant_id = $1 
           AND created_at >= $2 
           AND created_at <= $3
         GROUP BY ${groupBy}
         ORDER BY date ASC`,
        [this.tenantId, startDate, endDate]
      );

      return result.rows.map(row => ({
        date: row.date,
        total: parseInt(row.total),
        sent: parseInt(row.sent),
        delivered: parseInt(row.delivered),
        failed: parseInt(row.failed)
      }));
    } catch (err) {
      logger.error({ err }, 'Error fetching alert trends');
      throw err;
    }
  }

  /**
   * Get alert logs with pagination
   */
  async getAlertLogs({
    page = 1,
    limit = 50,
    startDate = null,
    endDate = null,
    alertType = null,
    status = null,
    recipient = null
  }) {
    try {
      let whereClause = 'WHERE tenant_id = $1';
      const params = [this.tenantId];
      let paramIndex = 2;

      if (startDate) {
        whereClause += ` AND created_at >= $${paramIndex++}`;
        params.push(startDate);
      }
      if (endDate) {
        whereClause += ` AND created_at <= $${paramIndex++}`;
        params.push(endDate);
      }
      if (alertType) {
        whereClause += ` AND alert_type = $${paramIndex++}`;
        params.push(alertType);
      }
      if (status) {
        whereClause += ` AND status = $${paramIndex++}`;
        params.push(status);
      }
      if (recipient) {
        whereClause += ` AND recipient ILIKE $${paramIndex++}`;
        params.push(`%${recipient}%`);
      }

      const offset = (page - 1) * limit;
      params.push(limit, offset);

      const [logsResult, countResult] = await Promise.all([
        query(
          `SELECT 
            al.id, al.alert_type, al.channel, al.recipient, al.subject, al.content, 
            al.status, al.sent_at, al.delivered_at, al.read_at, al.failed_at, 
            al.failure_reason, al.metadata, al.created_at,
            at.name as template_name
           FROM alert_logs al
           LEFT JOIN alert_templates at ON al.alert_template_id = at.id
           ${whereClause}
           ORDER BY al.created_at DESC
           LIMIT $${paramIndex++} OFFSET $${paramIndex++}`,
          params
        ),
        query(
          `SELECT COUNT(*) as total FROM alert_logs ${whereClause}`,
          params.slice(0, -2)
        )
      ]);

      return {
        logs: logsResult.rows,
        pagination: {
          page,
          limit,
          total: parseInt(countResult.rows[0].total),
          pages: Math.ceil(parseInt(countResult.rows[0].total) / limit)
        }
      };
    } catch (err) {
      logger.error({ err }, 'Error fetching alert logs');
      throw err;
    }
  }

  /**
   * Export alert logs as CSV
   */
  async exportAlertLogs({
    startDate = null,
    endDate = null,
    alertType = null,
    status = null
  }) {
    try {
      let whereClause = 'WHERE tenant_id = $1';
      const params = [this.tenantId];
      let paramIndex = 2;

      if (startDate) {
        whereClause += ` AND created_at >= $${paramIndex++}`;
        params.push(startDate);
      }
      if (endDate) {
        whereClause += ` AND created_at <= $${paramIndex++}`;
        params.push(endDate);
      }
      if (alertType) {
        whereClause += ` AND alert_type = $${paramIndex++}`;
        params.push(alertType);
      }
      if (status) {
        whereClause += ` AND status = $${paramIndex++}`;
        params.push(status);
      }

      const result = await query(
        `SELECT 
          created_at,
          alert_type,
          channel,
          recipient,
          subject,
          content,
          status,
          sent_at,
          delivered_at,
          read_at
         FROM alert_logs 
         ${whereClause}
         ORDER BY created_at DESC`,
        params
      );

      // Generate CSV
      const headers = [
        'Date', 'Alert Type', 'Channel', 'Recipient', 'Subject', 
        'Content', 'Status', 'Sent At', 'Delivered At', 'Read At'
      ];
      
      const rows = result.rows.map(row => [
        row.created_at,
        row.alert_type,
        row.channel,
        row.recipient,
        row.subject || '',
        `"${(row.content || '').replace(/"/g, '""')}"`, // Escape quotes
        row.status,
        row.sent_at || '',
        row.delivered_at || '',
        row.read_at || ''
      ]);

      const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
      
      return csv;
    } catch (err) {
      logger.error({ err }, 'Error exporting alert logs');
      throw err;
    }
  }

  /**
   * Get comprehensive metrics for dashboard
   */
  async getDashboardMetrics() {
    const now = new Date();
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

    const [
      last7Days,
      last30Days,
      allTime,
      typeBreakdown,
      trends
    ] = await Promise.all([
      this.getAlertMetrics({ startDate: sevenDaysAgo, endDate: now }),
      this.getAlertMetrics({ startDate: thirtyDaysAgo, endDate: now }),
      this.getAlertMetrics(),
      this.getAlertTypeBreakdown({ startDate: thirtyDaysAgo, endDate: now }),
      this.getAlertTrends({ 
        startDate: sevenDaysAgo, 
        endDate: now, 
        granularity: 'day' 
      })
    ]);

    return {
      last7Days,
      last30Days,
      allTime,
      typeBreakdown,
      trends
    };
  }
}

export const createAlertMetricsService = (options = {}) => new AlertMetricsService(options);
export default AlertMetricsService;
