import OpenAI from 'openai';
import Groq from 'groq-sdk';
import Anthropic from '@anthropic-ai/sdk';

// API Provider types
export type APIProvider = 'openai' | 'groq' | 'claude';

export type TaskType = 
  | 'fast-chat'           // Groq - Ultra-fast agent responses
  | 'agent-selection'     // Groq - Instant speaker transitions  
  | 'progress-update'     // Groq - Real-time status updates
  | 'consensus-check'     // Groq - Fast agreement detection
  | 'code-generation'     // Claude - High-quality code
  | 'code-review'         // Claude - Thorough technical analysis
  | 'code-validation'     // Claude - Quality assurance
  | 'strategic-planning'  // OpenAI - Complex reasoning
  | 'memory-management'   // OpenAI - Context retention
  | 'fallback';           // OpenAI - Backup for other APIs

// Task to API mapping for optimal user experience
const TASK_API_MAPPING: Record<TaskType, APIProvider[]> = {
  'fast-chat': ['groq', 'openai'],
  'agent-selection': ['groq', 'openai'], 
  'progress-update': ['groq', 'openai'],
  'consensus-check': ['groq', 'openai'],
  'code-generation': ['claude', 'openai'],
  'code-review': ['claude', 'openai'],
  'code-validation': ['claude', 'openai'],
  'strategic-planning': ['openai', 'claude'],
  'memory-management': ['openai', 'groq'],
  'fallback': ['openai', 'groq', 'claude']
};

// Special token limits for specific tasks
const TASK_TOKEN_LIMITS: Record<TaskType, number> = {
  'fast-chat': 300,
  'agent-selection': 300,
  'progress-update': 300,
  'consensus-check': 300,
  'code-generation': 3000, // Higher limit for complete project generation
  'code-review': 500,
  'code-validation': 500,
  'strategic-planning': 500,
  'memory-management': 300,
  'fallback': 300
};

// API client interfaces
interface APIClient {
  generateResponse(prompt: string, options?: any): Promise<string>;
  isAvailable(): Promise<boolean>;
  getLatency(): number;
}

class OpenAIClient implements APIClient {
  private client: OpenAI | null = null;
  private lastLatency = 1000;

  constructor() {
    // Don't initialize client immediately - use lazy initialization
  }

  private getClient(): OpenAI {
    if (!this.client) {
      if (typeof window !== 'undefined') {
        throw new Error('OpenAI API calls must be made server-side only');
      }
      
      if (!process.env.OPENAI_API_KEY) {
        throw new Error('OpenAI API key not configured. Please set OPENAI_API_KEY environment variable.');
      }

      this.client = new OpenAI({
        apiKey: process.env.OPENAI_API_KEY,
      });
    }
    return this.client;
  }

  async generateResponse(prompt: string, options: {
    maxTokens?: number;
    temperature?: number;
    model?: string;
    conversationHistory?: string[];
  } = {}): Promise<string> {
    const startTime = Date.now();
    try {
      const messages: OpenAI.Chat.Completions.ChatCompletionMessageParam[] = [
        { role: 'system', content: prompt }
      ];

      if (options.conversationHistory) {
        messages.push(...options.conversationHistory.map((msg, index) => ({
          role: (index % 2 === 0 ? 'user' : 'assistant') as 'user' | 'assistant',
          content: msg,
        })));
      }

      const response = await this.getClient().chat.completions.create({
        model: options.model || 'gpt-4o', // Latest GPT-4o for better performance
        messages,
        max_tokens: options.maxTokens || 300, // Reduced for concise, focused responses
        temperature: options.temperature || 0.7,
      });

      this.lastLatency = Date.now() - startTime;
      
      // Comprehensive response validation and logging
      console.log(`[OpenAI] Response received - Model: ${response.model}, Usage: ${JSON.stringify(response.usage)}`);
      
      const content = response.choices[0]?.message?.content;
      const finishReason = response.choices[0]?.finish_reason;
      
      if (!content || content.trim().length === 0) {
        console.error(`[OpenAI] EMPTY RESPONSE DETECTED`);
        console.error(`[OpenAI] Finish reason: ${finishReason}`);
        console.error(`[OpenAI] Full response:`, JSON.stringify(response, null, 2));
        console.error(`[OpenAI] Prompt length: ${prompt.length} chars`);
        console.error(`[OpenAI] Messages count: ${messages.length}`);
        
        if (finishReason === 'content_filter') {
          throw new Error('OpenAI content filter triggered - prompt may contain inappropriate content');
        } else if (finishReason === 'length') {
          throw new Error('OpenAI response truncated due to token limit - increase max_tokens');
        } else {
          throw new Error(`OpenAI returned empty response - finish_reason: ${finishReason}`);
        }
      }
      
      if (content.trim().length < 10) {
        console.warn(`[OpenAI] Suspiciously short response (${content.length} chars): "${content}"`);
      }
      
      console.log(`[OpenAI] Success - Generated ${content.length} chars in ${this.lastLatency}ms`);
      return content;
    } catch (error) {
      this.lastLatency = Date.now() - startTime;
      console.error('OpenAI API error:', error);
      throw error;
    }
  }

  async isAvailable(): Promise<boolean> {
    return !!process.env.OPENAI_API_KEY;
  }

  getLatency(): number {
    return this.lastLatency;
  }
}

class GroqClient implements APIClient {
  private client: Groq | null = null;
  private lastLatency = 300;

  constructor() {
    // Don't initialize client immediately - use lazy initialization
  }

  private getClient(): Groq {
    if (!this.client) {
      if (typeof window !== 'undefined') {
        throw new Error('Groq API calls must be made server-side only');
      }
      
      if (!process.env.GROQ_API_KEY) {
        throw new Error('Groq API key not configured. Please set GROQ_API_KEY environment variable.');
      }

      this.client = new Groq({
        apiKey: process.env.GROQ_API_KEY,
      });
    }
    return this.client;
  }

  async generateResponse(prompt: string, options: {
    maxTokens?: number;
    temperature?: number;
    model?: string;
    conversationHistory?: string[];
  } = {}): Promise<string> {
    const startTime = Date.now();
    
    try {
      const messages: any[] = [
        { role: 'system', content: prompt }
      ];

      if (options.conversationHistory) {
        messages.push(...options.conversationHistory.map((msg, index) => ({
          role: (index % 2 === 0 ? 'user' : 'assistant'),
          content: msg,
        })));
      }

      let response = await this.getClient().chat.completions.create({
        model: options.model || 'llama-3.3-70b-versatile', // Switched to more reliable model
        messages,
        max_tokens: options.maxTokens || 300, // Reduced for concise, focused responses
        temperature: options.temperature || 0.7,
      });

      // Check for empty response and retry once with lower temperature
      const content = response.choices[0]?.message?.content;
      if ((!content || content.trim().length === 0) && response.choices[0]?.finish_reason === 'stop') {
        console.log('[Groq] Empty response detected, retrying with lower temperature...');
        response = await this.getClient().chat.completions.create({
          model: options.model || 'llama-3.3-70b-versatile',
          messages,
          max_tokens: options.maxTokens || 1000,
          temperature: 0.3, // Lower temperature for more deterministic output
        });
      }

      this.lastLatency = Date.now() - startTime;
      
      // Comprehensive response validation and logging
      console.log(`[Groq] Response received - Model: ${response.model}, Usage: ${JSON.stringify(response.usage)}`);
      
      const finalContent = response.choices[0]?.message?.content;
      const finishReason = response.choices[0]?.finish_reason;
      
      if (!finalContent || finalContent.trim().length === 0) {
        console.error(`[Groq] EMPTY RESPONSE DETECTED`);
        console.error(`[Groq] Finish reason: ${finishReason}`);
        console.error(`[Groq] Full response:`, JSON.stringify(response, null, 2));
        console.error(`[Groq] Prompt length: ${prompt.length} chars`);
        console.error(`[Groq] Messages count: ${messages.length}`);
        
        if (finishReason === 'content_filter') {
          throw new Error('Groq content filter triggered - prompt may contain inappropriate content');
        } else if (finishReason === 'length') {
          throw new Error('Groq response truncated due to token limit - increase max_tokens');
        } else {
          throw new Error(`Groq returned empty response - finish_reason: ${finishReason}`);
        }
      }
      
      if (finalContent.trim().length < 10) {
        console.warn(`[Groq] Suspiciously short response (${finalContent.length} chars): "${finalContent}"`);
      }
      
      console.log(`[Groq] Success - Generated ${finalContent.length} chars in ${this.lastLatency}ms`);
      return finalContent;
    } catch (error) {
      this.lastLatency = Date.now() - startTime;
      console.error('Groq API error:', error);
      throw error;
    }
  }

  async isAvailable(): Promise<boolean> {
    return !!process.env.GROQ_API_KEY;
  }

  getLatency(): number {
    return this.lastLatency;
  }
}

class ClaudeClient implements APIClient {
  private client: Anthropic | null = null;
  private lastLatency = 2000;

  constructor() {
    // Don't initialize client immediately - use lazy initialization
  }

  private getClient(): Anthropic {
    if (!this.client) {
      if (typeof window !== 'undefined') {
        throw new Error('Claude API calls must be made server-side only');
      }
      
      if (!process.env.CLAUDE_API_KEY) {
        throw new Error('Claude API key not configured. Please set CLAUDE_API_KEY environment variable.');
      }

      this.client = new Anthropic({
        apiKey: process.env.CLAUDE_API_KEY,
      });
    }
    return this.client;
  }

  async generateResponse(prompt: string, options: {
    maxTokens?: number;
    temperature?: number;
    model?: string;
  } = {}): Promise<string> {
    const startTime = Date.now();
    
    try {
      const response = await this.getClient().messages.create({
        model: options.model || 'claude-sonnet-4-5-20250929', // Updated to stable Claude model
        max_tokens: options.maxTokens || 1000, // Keep higher for code generation
        temperature: options.temperature || 0.2,
        messages: [
          {
            role: 'user',
            content: prompt
          }
        ]
      });

      this.lastLatency = Date.now() - startTime;
      
      const content = response.content[0];
      if (content.type === 'text') {
        return content.text;
      }
      
      return 'Unable to generate response at the moment.';
    } catch (error) {
      this.lastLatency = Date.now() - startTime;
      console.error('Claude API error:', error);
      throw error;
    }
  }

  async isAvailable(): Promise<boolean> {
    return !!process.env.CLAUDE_API_KEY;
  }

  getLatency(): number {
    return this.lastLatency;
  }
}

// API Provider Manager
class APIProviderManager {
  private clients: Record<APIProvider, APIClient>;
  private availabilityCache: Record<APIProvider, boolean> = {
    openai: false,
    groq: false,
    claude: false
  };
  private lastAvailabilityCheck = 0;
  private readonly CACHE_DURATION = 60000; // 1 minute

  constructor() {
    this.clients = {
      openai: new OpenAIClient(),
      groq: new GroqClient(),
      claude: new ClaudeClient()
    };
  }

  async getOptimalProvider(taskType: TaskType): Promise<APIProvider> {
    const preferredProviders = TASK_API_MAPPING[taskType];
    
    // Check availability cache
    if (Date.now() - this.lastAvailabilityCheck > this.CACHE_DURATION) {
      await this.refreshAvailability();
    }

    // Find the first available provider from the preferred list
    for (const provider of preferredProviders) {
      if (this.availabilityCache[provider]) {
        return provider;
      }
    }

    // Fallback to any available provider
    const availableProviders = Object.entries(this.availabilityCache)
      .filter(([_, available]) => available)
      .map(([provider, _]) => provider as APIProvider);

    if (availableProviders.length === 0) {
      throw new Error('No API providers available');
    }

    return availableProviders[0];
  }

  async generateResponse(
    taskType: TaskType, 
    prompt: string, 
    options: any = {}
  ): Promise<{
    response: string;
    provider: APIProvider;
    latency: number;
  }> {
    const startTime = Date.now();
    const preferredProviders = TASK_API_MAPPING[taskType];
    let lastError: Error | null = null;
    
    // Apply task-specific token limits if not already specified
    if (!options.maxTokens) {
      options.maxTokens = TASK_TOKEN_LIMITS[taskType];
    }
    
    // Smart retry logic: try multiple providers with exponential backoff
    for (let attemptIndex = 0; attemptIndex < preferredProviders.length + 1; attemptIndex++) {
      let provider: APIProvider;
      
      if (attemptIndex < preferredProviders.length) {
        provider = preferredProviders[attemptIndex];
      } else {
        // Final attempt: try any available provider
        try {
          provider = await this.getOptimalProvider('fallback');
        } catch (e) {
          console.error('[API Manager] No providers available for fallback');
          break;
        }
      }
      
      const client = this.clients[provider];
      
      try {
        console.log(`[API Manager] Attempt ${attemptIndex + 1} using ${provider} for ${taskType}`);
        
        const response = await client.generateResponse(prompt, options);
        const latency = Date.now() - startTime;
        
        // Validate response quality
        if (!response || response.trim().length === 0) {
          throw new Error(`${provider} returned empty response`);
        }
        
        if (response.trim().length < 5) {
          console.warn(`[API Manager] ${provider} returned very short response: "${response}"`);
        }
        
        console.log(`[API Manager] SUCCESS: ${provider} generated ${response.length} chars in ${latency}ms`);
        
        return {
          response,
          provider,
          latency
        };
        
      } catch (error: any) {
        lastError = error;
        console.error(`[API Manager] ${provider} failed (attempt ${attemptIndex + 1}):`, error.message);
        
        // Exponential backoff for temporary failures
        if (attemptIndex < preferredProviders.length && 
            (error.message.includes('rate limit') || 
             error.message.includes('overload') || 
             error.message.includes('timeout') ||
             error.message.includes('503') ||
             error.message.includes('502'))) {
          const delay = Math.min(1000 * Math.pow(2, attemptIndex), 5000);
          console.log(`[API Manager] Waiting ${delay}ms before retry (${error.message.substring(0, 50)}...)...`);
          await new Promise(resolve => setTimeout(resolve, delay));
        }
        
        // Continue to next provider for other errors
        continue;
      }
    }
    
    // All providers failed
    console.error(`[API Manager] All providers failed for ${taskType}. Last error:`, lastError?.message);
    
    // Throw a more informative error instead of generic fallback
    if (lastError?.message.includes('empty response')) {
      throw new Error(`All API providers returned empty responses. This may indicate prompt issues, content filtering, or service outages. Please try again or simplify your request.`);
    } else if (lastError?.message.includes('rate limit')) {
      throw new Error(`All API providers are rate limited. Please wait a moment and try again.`);
    } else if (lastError?.message.includes('API key not configured')) {
      throw new Error(`API configuration issue: ${lastError.message}. Please check your environment variables.`);
    } else if (lastError?.message.includes('content filter')) {
      throw new Error(`Content was filtered by AI safety systems. Please rephrase your request.`);
    } else if (lastError?.message.includes('timeout') || lastError?.message.includes('503') || lastError?.message.includes('502')) {
      throw new Error(`API services are temporarily unavailable. Please try again in a moment.`);
    } else {
      throw new Error(`All API providers failed. Last error: ${lastError?.message || 'Unknown error'}. Please try again or check your internet connection.`);
    }
  }

  private async refreshAvailability(): Promise<void> {
    const checks = await Promise.allSettled([
      this.clients.openai.isAvailable(),
      this.clients.groq.isAvailable(),
      this.clients.claude.isAvailable()
    ]);

    this.availabilityCache.openai = checks[0].status === 'fulfilled' && checks[0].value;
    this.availabilityCache.groq = checks[1].status === 'fulfilled' && checks[1].value;
    this.availabilityCache.claude = checks[2].status === 'fulfilled' && checks[2].value;
    
    this.lastAvailabilityCheck = Date.now();
  }

  getProviderStats(): Record<APIProvider, { available: boolean; latency: number }> {
    return {
      openai: {
        available: this.availabilityCache.openai,
        latency: this.clients.openai.getLatency()
      },
      groq: {
        available: this.availabilityCache.groq,
        latency: this.clients.groq.getLatency()
      },
      claude: {
        available: this.availabilityCache.claude,
        latency: this.clients.claude.getLatency()
      }
    };
  }
}

// Singleton instance
export const apiProvider = new APIProviderManager();

// Convenience functions for specific task types
export const generateFastResponse = (prompt: string, options?: any) => 
  apiProvider.generateResponse('fast-chat', prompt, options);

export const generateUltraFastResponse = (prompt: string, options?: any) => 
  apiProvider.generateResponse('fast-chat', prompt, { 
    ...options, 
    model: 'llama-3.3-70b-versatile' // More reliable model for consistent responses
  });

export const selectNextAgent = (prompt: string, options?: any) => 
  apiProvider.generateResponse('agent-selection', prompt, options);

export const generateCode = (prompt: string, options?: any) => 
  apiProvider.generateResponse('code-generation', prompt, options);

export const generateCodeFast = (prompt: string, options?: any) => 
  apiProvider.generateResponse('code-generation', prompt, { 
    ...options, 
    model: 'claude-sonnet-4-5-20250929' // Fast Claude Haiku for speed
  });

export const reviewCode = (prompt: string, options?: any) => 
  apiProvider.generateResponse('code-review', prompt, options);

export const validateCode = (prompt: string, options?: any) => 
  apiProvider.generateResponse('code-validation', prompt, options);

export const checkConsensus = (prompt: string, options?: any) => 
  apiProvider.generateResponse('consensus-check', prompt, options);

export const updateProgress = (prompt: string, options?: any) => 
  apiProvider.generateResponse('progress-update', prompt, options);

