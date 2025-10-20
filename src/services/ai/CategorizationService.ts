import axios from 'axios';
import logger from '../../utils/logger';
import { config, isLLMConfigured } from '../../config';
import { Email, EmailCategory } from '../../types';

export class CategorizationService {
  private readonly categories: EmailCategory[] = [
    'Interested',
    'Meeting Booked', 
    'Not Interested',
    'Spam',
    'Out of Office'
  ];

  private readonly systemPrompt = `You are an AI email classifier for a sales outreach system. 
Classify each email into exactly one of these categories:

1. "Interested" - The recipient shows genuine interest, asks questions, requests more information, or wants to schedule a meeting
2. "Meeting Booked" - A meeting or call has been scheduled, confirmed, or the recipient provided specific meeting details
3. "Not Interested" - Clear rejection, unsubscribe requests, or explicit statements of no interest
4. "Spam" - Automated responses, promotional emails, or irrelevant content
5. "Out of Office" - Auto-replies, vacation messages, or temporary unavailability notifications

Consider the context, tone, and content carefully. Be conservative with "Interested" - only classify as such when there's clear positive engagement.

Respond with ONLY the category name, nothing else.`;

  async categorizeEmail(email: Email): Promise<EmailCategory> {
    try {
      if (!isLLMConfigured()) {
        logger.warn('LLM not configured, using fallback categorization');
        return this.fallbackCategorization(email);
      }

      const emailText = this.prepareEmailText(email);
      const category = await this.callLLM(emailText);
      
      if (this.categories.includes(category)) {
        logger.info(`Email ${email.id} categorized as: ${category}`);
        return category;
      } else {
        logger.warn(`Invalid category returned: ${category}, using fallback`);
        return this.fallbackCategorization(email);
      }
    } catch (error) {
      logger.error(`Categorization failed for email ${email.id}:`, error);
      return this.fallbackCategorization(email);
    }
  }

  private async callLLM(emailText: string): Promise<EmailCategory> {
    const maxRetries = 3;
    let lastError: Error | null = null;

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        // Try OpenAI-compatible API first
        if (config.llm.apiKey) {
          return await this.callOpenAI(emailText);
        }
        
        // Try Gemini API
        if (config.gemini.apiKey) {
          return await this.callGemini(emailText);
        }

        throw new Error('No LLM API configured');
      } catch (error) {
        lastError = error as Error;
        logger.warn(`LLM attempt ${attempt} failed:`, error);
        
        if (attempt < maxRetries) {
          const delay = Math.pow(2, attempt) * 1000; // Exponential backoff
          await new Promise(resolve => setTimeout(resolve, delay));
        }
      }
    }

    throw lastError || new Error('All LLM attempts failed');
  }

  private async callOpenAI(emailText: string): Promise<EmailCategory> {
    const response = await axios.post(
      `${config.llm.baseUrl}/chat/completions`,
      {
        model: config.llm.model,
        messages: [
          { role: 'system', content: this.systemPrompt },
          { role: 'user', content: emailText }
        ],
        max_tokens: 10,
        temperature: 0.1,
      },
      {
        headers: {
          'Authorization': `Bearer ${config.llm.apiKey}`,
          'Content-Type': 'application/json',
        },
        timeout: 10000,
      }
    );

    const category = response.data.choices[0]?.message?.content?.trim();
    if (!category) {
      throw new Error('No category returned from OpenAI');
    }

    return category as EmailCategory;
  }

  private async callGemini(emailText: string): Promise<EmailCategory> {
    const response = await axios.post(
      `https://generativelanguage.googleapis.com/v1beta/models/${config.gemini.model}:generateContent?key=${config.gemini.apiKey}`,
      {
        contents: [{
          parts: [{
            text: `${this.systemPrompt}\n\nEmail to classify:\n${emailText}`
          }]
        }],
        generationConfig: {
          temperature: 0.1,
          maxOutputTokens: 10,
        }
      },
      {
        headers: {
          'Content-Type': 'application/json',
        },
        timeout: 10000,
      }
    );

    const category = response.data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
    if (!category) {
      throw new Error('No category returned from Gemini');
    }

    return category as EmailCategory;
  }

  private prepareEmailText(email: Email): string {
    return `Subject: ${email.subject}

From: ${email.from}
To: ${email.to.join(', ')}
Date: ${email.date.toISOString()}

Body:
${email.body}`;
  }

  private fallbackCategorization(email: Email): EmailCategory {
    const subject = email.subject.toLowerCase();
    const body = email.body.toLowerCase();
    const from = email.from.toLowerCase();
    const combined = `${subject} ${body}`;

    // Out of Office patterns
    if (
      combined.includes('out of office') ||
      combined.includes('auto-reply') ||
      combined.includes('automatic reply') ||
      combined.includes('vacation') ||
      combined.includes('away from office') ||
      combined.includes('currently unavailable')
    ) {
      return 'Out of Office';
    }

    // Spam patterns
    if (
      combined.includes('unsubscribe') ||
      combined.includes('marketing') ||
      combined.includes('promotional') ||
      combined.includes('newsletter') ||
      combined.includes('noreply') ||
      from.includes('noreply') ||
      from.includes('no-reply')
    ) {
      return 'Spam';
    }

    // Meeting Booked patterns
    if (
      combined.includes('meeting scheduled') ||
      combined.includes('call scheduled') ||
      combined.includes('calendar invite') ||
      combined.includes('meeting confirmed') ||
      combined.includes('appointment') ||
      combined.includes('zoom') ||
      combined.includes('teams') ||
      combined.includes('google meet')
    ) {
      return 'Meeting Booked';
    }

    // Not Interested patterns
    if (
      combined.includes('not interested') ||
      combined.includes('no thank') ||
      combined.includes('remove me') ||
      combined.includes('stop emailing') ||
      combined.includes('unsubscribe') ||
      combined.includes('not a good fit') ||
      combined.includes('not relevant')
    ) {
      return 'Not Interested';
    }

    // Interested patterns
    if (
      combined.includes('interested') ||
      combined.includes('tell me more') ||
      combined.includes('more information') ||
      combined.includes('sounds interesting') ||
      combined.includes('schedule a call') ||
      combined.includes('let\'s talk') ||
      combined.includes('when can we') ||
      combined.includes('how much') ||
      combined.includes('pricing') ||
      combined.includes('demo')
    ) {
      return 'Interested';
    }

    // Default to Not Interested for unclear cases
    return 'Not Interested';
  }

  async categorizeBatch(emails: Email[]): Promise<Map<string, EmailCategory>> {
    const results = new Map<string, EmailCategory>();
    
    // Process emails in parallel with rate limiting
    const batchSize = 5;
    for (let i = 0; i < emails.length; i += batchSize) {
      const batch = emails.slice(i, i + batchSize);
      
      const promises = batch.map(async (email) => {
        try {
          const category = await this.categorizeEmail(email);
          results.set(email.id, category);
        } catch (error) {
          logger.error(`Failed to categorize email ${email.id}:`, error);
          results.set(email.id, this.fallbackCategorization(email));
        }
      });

      await Promise.all(promises);
      
      // Small delay between batches to avoid rate limiting
      if (i + batchSize < emails.length) {
        await new Promise(resolve => setTimeout(resolve, 1000));
      }
    }

    return results;
  }
}
