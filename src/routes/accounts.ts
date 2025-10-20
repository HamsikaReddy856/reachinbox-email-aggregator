import { Router, Request, Response } from 'express';
import logger from '../utils/logger';

const router = Router();

// This will be set by the main app
let imapService: any;
let elasticsearchService: any;

function setServices(imap: any, es: any) {
  imapService = imap;
  elasticsearchService = es;
}

// GET /api/accounts - List all configured IMAP accounts
router.get('/', async (req: Request, res: Response) => {
  try {
    const accounts = imapService.getAllAccounts();
    
    // Remove sensitive information
    const safeAccounts = accounts.map((account: any) => ({
      id: account.id,
      email: account.email,
      host: account.host,
      port: account.port,
      tls: account.tls,
      status: account.status,
      lastSync: account.lastSync,
      folders: account.folders,
    }));

    res.json(safeAccounts);
  } catch (error) {
    logger.error('Error fetching accounts:', error);
    res.status(500).json({ error: 'Failed to fetch accounts' });
  }
});

// GET /api/accounts/:id - Get specific account details
router.get('/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const accounts = imapService.getAllAccounts();
    const account = accounts.find((acc: any) => acc.id === id);
    
    if (!account) {
      res.status(404).json({ error: 'Account not found' });
      return;
    }

    // Remove sensitive information
    const safeAccount = {
      id: account.id,
      email: account.email,
      host: account.host,
      port: account.port,
      tls: account.tls,
      status: account.status,
      lastSync: account.lastSync,
      folders: account.folders,
    };

    res.json(safeAccount);
  } catch (error) {
    logger.error(`Error fetching account ${req.params.id}:`, error);
    res.status(500).json({ error: 'Failed to fetch account' });
  }
});

// GET /api/accounts/:id/status - Get account connection status
router.get('/:id/status', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const status = imapService.getAccountStatus(id);
    
    res.json({
      accountId: id,
      status,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    logger.error(`Error fetching account status ${req.params.id}:`, error);
    res.status(500).json({ error: 'Failed to fetch account status' });
  }
});

// GET /api/accounts/:id/emails - Get emails for specific account
router.get('/:id/emails', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { limit = '50' } = req.query;
    
    const emails = await elasticsearchService.getEmailsByAccount(id, parseInt(limit as string, 10));
    res.json(emails);
  } catch (error) {
    logger.error(`Error fetching emails for account ${req.params.id}:`, error);
    res.status(500).json({ error: 'Failed to fetch account emails' });
  }
});

// Attach setServices to router for external access
(router as any).setServices = setServices;

export default router;
