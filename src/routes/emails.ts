import { Router, Request, Response } from 'express';
import { SearchFilters } from '../types';
import logger from '../utils/logger';

const router = Router();

// This will be set by the main app
let elasticsearchService: any;
let ragService: any;

function setServices(es: any, rag: any) {
  elasticsearchService = es;
  ragService = rag;
}

// GET /api/emails - Get paginated list of emails
router.get('/', async (req: Request, res: Response) => {
  try {
    const {
      page = '1',
      size = '20',
      account,
      folder,
      category,
      dateFrom,
      dateTo,
    } = req.query;

    const filters: SearchFilters = {
      page: parseInt(page as string, 10),
      size: parseInt(size as string, 10),
      account: account as string,
      folder: folder as string,
      category: category as any,
      dateFrom: dateFrom ? new Date(dateFrom as string) : undefined,
      dateTo: dateTo ? new Date(dateTo as string) : undefined,
    };

    const result = await elasticsearchService.searchEmails(filters);
    res.json(result);
  } catch (error) {
    logger.error('Error fetching emails:', error);
    res.status(500).json({ error: 'Failed to fetch emails' });
  }
});

// GET /api/emails/search - Search emails with full-text search
router.get('/search', async (req: Request, res: Response) => {
  try {
    const {
      q,
      account,
      folder,
      category,
      page = '1',
      size = '20',
      dateFrom,
      dateTo,
    } = req.query;

    const filters: SearchFilters = {
      q: q as string,
      account: account as string,
      folder: folder as string,
      category: category as any,
      page: parseInt(page as string, 10),
      size: parseInt(size as string, 10),
      dateFrom: dateFrom ? new Date(dateFrom as string) : undefined,
      dateTo: dateTo ? new Date(dateTo as string) : undefined,
    };

    const result = await elasticsearchService.searchEmails(filters);
    res.json(result);
  } catch (error) {
    logger.error('Error searching emails:', error);
    res.status(500).json({ error: 'Failed to search emails' });
  }
});

// GET /api/emails/:id - Get specific email by ID
router.get('/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const email = await elasticsearchService.getEmailById(id);
    
    if (!email) {
      res.status(404).json({ error: 'Email not found' });
      return;
    }

    res.json(email);
  } catch (error) {
    logger.error(`Error fetching email ${req.params.id}:`, error);
    res.status(500).json({ error: 'Failed to fetch email' });
  }
});

// POST /api/emails/:id/suggest-reply - Generate AI-powered reply suggestion
router.post('/:id/suggest-reply', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const email = await elasticsearchService.getEmailById(id);
    
    if (!email) {
      res.status(404).json({ error: 'Email not found' });
      return;
    }

    const suggestedReply = await ragService.suggestReply(email);
    res.json(suggestedReply);
  } catch (error) {
    logger.error(`Error generating reply for email ${req.params.id}:`, error);
    res.status(500).json({ error: 'Failed to generate reply suggestion' });
  }
});

// PUT /api/emails/:id/category - Update email category
router.put('/:id/category', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { category } = req.body;

    if (!category) {
      res.status(400).json({ error: 'Category is required' });
      return;
    }

    const validCategories = ['Interested', 'Meeting Booked', 'Not Interested', 'Spam', 'Out of Office'];
    if (!validCategories.includes(category)) {
      res.status(400).json({ error: 'Invalid category' });
      return;
    }

    await elasticsearchService.updateEmailCategory(id, category);
    
    // Get updated email
    const email = await elasticsearchService.getEmailById(id);
    if (email) {
      email.aiCategory = category;
    }

    res.json({ success: true, category, email });
  } catch (error) {
    logger.error(`Error updating category for email ${req.params.id}:`, error);
    res.status(500).json({ error: 'Failed to update category' });
  }
});

// DELETE /api/emails/:id - Delete email
router.delete('/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    await elasticsearchService.deleteEmail(id);
    res.json({ success: true });
  } catch (error) {
    logger.error(`Error deleting email ${req.params.id}:`, error);
    res.status(500).json({ error: 'Failed to delete email' });
  }
});

// GET /api/emails/stats - Get email statistics
router.get('/stats/overview', async (req: Request, res: Response) => {
  try {
    const stats = await elasticsearchService.getStats();
    res.json(stats);
  } catch (error) {
    logger.error('Error fetching email stats:', error);
    res.status(500).json({ error: 'Failed to fetch statistics' });
  }
});

// Attach setServices to router for external access
(router as any).setServices = setServices;

export default router;
