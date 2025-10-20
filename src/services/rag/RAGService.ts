import axios from 'axios';
import logger from '../../utils/logger';
import { config, isLLMConfigured } from '../../config';
import { Email, SuggestedReply, VectorDocument, RAGContext } from '../../types';

export class RAGService {
  private baseUrl: string;
  private collectionName = 'email_context';

  constructor() {
    this.baseUrl = config.qdrant.url;
  }

  async initialize(): Promise<void> {
    try {
      // Check if Qdrant is available
      await axios.get(`${this.baseUrl}/collections`);
      logger.info('Connected to Qdrant');
    } catch (error) {
      logger.error('Failed to initialize Qdrant:', error);
      // Don't throw error - allow app to run without Qdrant
      logger.warn('RAG features will be limited without Qdrant');
    }
  }

  async suggestReply(email: Email): Promise<SuggestedReply> {
    try {
      if (!isLLMConfigured()) {
        return this.getFallbackReply(email);
      }

      // For now, use a simple approach without vector search
      const reply = await this.generateSimpleReply(email);
      
      return {
        reply,
        confidence: 0.7,
        contextUsed: ['fallback'],
        model: config.llm.model || 'fallback',
      };
    } catch (error) {
      logger.error(`Failed to generate reply for email ${email.id}:`, error);
      return this.getFallbackReply(email);
    }
  }

  private async generateSimpleReply(email: Email): Promise<string> {
    const subject = email.subject.toLowerCase();
    const body = email.body.toLowerCase();

    if (subject.includes('demo') || body.includes('demo')) {
      return `Hi ${email.from.split('@')[0]},\n\nThank you for your interest in our platform! I'd be happy to schedule a demo to show you how our AI-powered email management can help streamline your sales process.\n\nWould you be available for a 30-minute call this week? I can show you the key features and answer any questions you might have.\n\nBest regards,\nSales Team`;
    } else if (subject.includes('pricing') || body.includes('price') || body.includes('cost')) {
      return `Hi ${email.from.split('@')[0]},\n\nThank you for your interest in our pricing! We offer flexible plans starting at $29/month for small teams, with enterprise options available.\n\nI'd be happy to discuss which plan would work best for your needs. Could we schedule a brief call to go over the details?\n\nBest regards,\nSales Team`;
    } else if (body.includes('interested') || body.includes('tell me more')) {
      return `Hi ${email.from.split('@')[0]},\n\nGreat to hear you're interested! Our platform helps sales teams automatically categorize emails and generate intelligent reply suggestions.\n\nI'd love to show you how it works. Are you available for a quick demo this week?\n\nBest regards,\nSales Team`;
    } else {
      return `Hi ${email.from.split('@')[0]},\n\nThank you for reaching out! I'd be happy to help you learn more about our email management platform.\n\nCould you let me know what specific aspects you're most interested in? I can then provide more targeted information or schedule a demo.\n\nBest regards,\nSales Team`;
    }
  }

  private getFallbackReply(email: Email): SuggestedReply {
    const subject = email.subject.toLowerCase();
    const body = email.body.toLowerCase();

    let reply = '';

    if (subject.includes('demo') || body.includes('demo')) {
      reply = `Hi ${email.from.split('@')[0]},\n\nThank you for your interest in our platform! I'd be happy to schedule a demo to show you how our AI-powered email management can help streamline your sales process.\n\nWould you be available for a 30-minute call this week? I can show you the key features and answer any questions you might have.\n\nBest regards,\nSales Team`;
    } else if (subject.includes('pricing') || body.includes('price') || body.includes('cost')) {
      reply = `Hi ${email.from.split('@')[0]},\n\nThank you for your interest in our pricing! We offer flexible plans starting at $29/month for small teams, with enterprise options available.\n\nI'd be happy to discuss which plan would work best for your needs. Could we schedule a brief call to go over the details?\n\nBest regards,\nSales Team`;
    } else if (body.includes('interested') || body.includes('tell me more')) {
      reply = `Hi ${email.from.split('@')[0]},\n\nGreat to hear you're interested! Our platform helps sales teams automatically categorize emails and generate intelligent reply suggestions.\n\nI'd love to show you how it works. Are you available for a quick demo this week?\n\nBest regards,\nSales Team`;
    } else {
      reply = `Hi ${email.from.split('@')[0]},\n\nThank you for reaching out! I'd be happy to help you learn more about our email management platform.\n\nCould you let me know what specific aspects you're most interested in? I can then provide more targeted information or schedule a demo.\n\nBest regards,\nSales Team`;
    }

    return {
      reply,
      confidence: 0.5,
      contextUsed: ['fallback'],
      model: 'fallback',
    };
  }
}