import { Router } from 'express';
import {
  getAlertConfig,
  updateAlertConfig,
  getAlertTemplates,
  createAlertTemplate,
  updateAlertTemplate,
  deleteAlertTemplate,
  sendTestAlert,
  getAlertLogs,
  getAlertMetrics,
  getAlertTrends,
  exportAlertLogs,
  getOptOutStats,
  getDashboardMetrics
} from '../controllers/alertController.js';

const router = Router();

// Alert Configuration
router.get('/config', getAlertConfig);
router.put('/config', updateAlertConfig);

// Alert Templates
router.get('/templates', getAlertTemplates);
router.post('/templates', createAlertTemplate);
router.put('/templates/:id', updateAlertTemplate);
router.delete('/templates/:id', deleteAlertTemplate);

// Test Alert
router.post('/test', sendTestAlert);

// Alert Logs
router.get('/logs', getAlertLogs);

// Metrics & Analytics
router.get('/metrics', getAlertMetrics);
router.get('/trends', getAlertTrends);
router.get('/export', exportAlertLogs);
router.get('/dashboard', getDashboardMetrics);

// Opt-out Management
router.get('/opt-out-stats', getOptOutStats);

export default router;
