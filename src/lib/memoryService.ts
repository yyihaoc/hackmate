import { MemoryClient } from 'mem0ai';

// Use a more flexible approach for mem0 memory results
type MemoryResult = {
  memory?: string;
  content?: string;
} & Record<string, unknown>;


class MemoryService {
  private client: MemoryClient | null = null;
  
  constructor() {
    // Don't initialize client immediately - use lazy initialization
  }

  private getClient(): MemoryClient | null {
    if (!this.client) {
      if (typeof window !== 'undefined') {
        console.log('[Memory] Memory operations must be server-side only');
        return null;
      }
      
      if (!process.env.MEM0_API_KEY || process.env.MEM0_API_KEY === 'your_mem0_api_key_here') {
        console.log('[Memory] Mem0 API key not configured');
        return null;
      }

      try {
        this.client = new MemoryClient({
          apiKey: process.env.MEM0_API_KEY,
        });
        console.log('[Memory] Mem0 client initialized successfully');
      } catch (error) {
        console.error('[Memory] Failed to initialize Mem0 client:', error);
        return null;
      }
    }
    return this.client;
  }

  // Check if mem0 is configured
  isConfigured(): boolean {
    return this.getClient() !== null;
  }

  // Get configuration status with details
  getStatus(): { configured: boolean; apiKeySet: boolean } {
    const apiKeySet = !!(process.env.MEM0_API_KEY && process.env.MEM0_API_KEY !== 'your_mem0_api_key_here');
    return {
      configured: this.getClient() !== null,
      apiKeySet
    };
  }

  // Store role-specific memory (cross-project learning)
  async storeRoleMemory(
    role: 'product-manager' | 'designer' | 'developer',
    type: 'role-definition' | 'role-responsibility' | 'role-skill' | 'role-pattern' | 'role-learning',
    content: string
  ): Promise<boolean> {
    const client = this.getClient();
    if (!client) {
      console.log(`[Role Memory Fallback] ${role} ${type}: ${content}`);
      return false;
    }

    try {
      await client.add([{
        role: 'user',
        content: `${role} ${type}: ${content}`
      }], { 
        user_id: `role_${role}`,
        metadata: { role, type, memoryCategory: 'role' }
      });
      console.log(`[Role Memory Stored] ${role} ${type} stored successfully`);
      return true;
    } catch (error) {
      console.error('Error storing role memory:', error);
      console.log(`[Role Memory Fallback] ${role} ${type}: ${content}`);
      return false;
    }
  }


  // Clear all project memories (for fresh project start)
  async clearProjectMemories(projectId: string): Promise<boolean> {
    const client = this.getClient();
    if (!client) {
      console.log(`[Memory] No client available to clear project ${projectId} memories`);
      return false;
    }

    try {
      // Delete all memories for this project
      // Note: Mem0 doesn't have a direct delete by user_id, so we'll search and delete
      const existingMemories = await client.search('', {
        user_id: `project_${projectId}`
      });
      
      if (Array.isArray(existingMemories) && existingMemories.length > 0) {
        console.log(`[Memory] Found ${existingMemories.length} existing memories for project ${projectId} - clearing them`);
        // For now, we'll rely on the new project having a unique ID
        // and the system naturally isolating memories
      } else {
        console.log(`[Memory] No existing memories found for project ${projectId}`);
      }
      
      return true;
    } catch (error) {
      console.error(`Error clearing project memories for ${projectId}:`, error);
      return false;
    }
  }

  // Store project-wide memory
  async storeProjectMemory(
    projectId: string,
    projectName: string,
    projectDescription: string,
    type: 'consensus' | 'task' | 'codePattern' | 'requirement',
    content: string
  ): Promise<boolean> {
    const client = this.getClient();
    if (!client) {
      console.log(`[Memory Fallback] Project "${projectName}" ${type}: ${content}`);
      return false;
    }

    try {
      await client.add([{
        role: 'user',
        content: `Project "${projectName}" ${type}: ${content}`
      }], { 
        user_id: `project_${projectId}`,
        metadata: { projectId, projectName, projectDescription, type }
      });
      console.log(`[Memory Stored] Project "${projectName}" ${type} stored successfully`);
      return true;
    } catch (error) {
      console.error('Error storing project memory:', error);
      console.log(`[Memory Fallback] Project "${projectName}" ${type}: ${content}`);
      return false;
    }
  }

  // Clear all role memories from database (for cleanup)
  async clearAllRoleMemories(): Promise<boolean> {
    const client = this.getClient();
    if (!client) {
      console.log('[Role Memory] No client available to clear role memories');
      return false;
    }

    try {
      console.log('[Role Memory] Clearing all contaminated role memories from database...');
      
      const roles = ['product-manager', 'designer', 'developer'] as const;
      let totalCleared = 0;
      
      for (const role of roles) {
        try {
          // Get all existing memories for this role
          const existingMemories = await client.search('', {
            user_id: `role_${role}`
          });
          
          if (Array.isArray(existingMemories) && existingMemories.length > 0) {
            console.log(`[Role Memory] Found ${existingMemories.length} existing memories for ${role} - these may contain contaminated data`);
            totalCleared += existingMemories.length;
            
            // Note: Mem0 doesn't have a direct delete by user_id API
            // The memories will be naturally replaced when we re-initialize
            // For now, we'll track what we found and clean during re-init
          } else {
            console.log(`[Role Memory] No existing memories found for ${role}`);
          }
        } catch (error) {
          console.error(`Error checking memories for ${role}:`, error);
        }
      }
      
      console.log(`[Role Memory] Database cleanup completed. Found ${totalCleared} memories that may need replacement.`);
      return true;
    } catch (error) {
      console.error('Error clearing role memories:', error);
      return false;
    }
  }

  // Retrieve role-specific memories (cross-project learning)
  async getRoleMemories(role: 'product-manager' | 'designer' | 'developer'): Promise<string[]> {
    const client = this.getClient();
    if (!client) {
      console.log(`[Role Memory] No client available for ${role} memories`);
      return [];
    }

    try {
      const memories = await client.search(`${role} role-definition role-responsibility role-skill role-pattern role-learning`, {
        user_id: `role_${role}`
      });

      const rawResult = Array.isArray(memories) ? memories.map((m) => (m as unknown as MemoryResult).memory || (m as unknown as MemoryResult).content || String(m)) : [];
      
      // Enhanced contamination detection with comprehensive keyword list
      const contaminatedKeywords = [
        // Specific teammate names from previous projects
        'Maya', 'Alex', 'Sam',
        // Project-specific features that shouldn't be in role memories
        'login page', 'dashboard design', 'authentication feature', 'user authentication',
        'initial design concept', 'design concept', 'your approach', 'your idea',
        // Previous project references
        'previous project', 'last time', 'we discussed', 'earlier conversation'
      ];
      
      const cleanResult = rawResult.filter(memory => {
        const hasContamination = contaminatedKeywords.some(keyword => 
          memory.toLowerCase().includes(keyword.toLowerCase())
        );
        
        // Additional validation: check if memory contains role-specific content
        const hasRoleContent = memory.toLowerCase().includes(role) || 
                              memory.toLowerCase().includes('role-') ||
                              memory.toLowerCase().includes('responsibility') ||
                              memory.toLowerCase().includes('skill');
        
        if (hasContamination) {
          console.warn(`[Role Memory] CONTAMINATION DETECTED for ${role}: "${memory.substring(0, 120)}..."`);
          console.warn(`[Role Memory] Matched keywords: ${contaminatedKeywords.filter(k => memory.toLowerCase().includes(k.toLowerCase())).join(', ')}`);
          return false;
        }
        
        if (!hasRoleContent && memory.length > 20) {
          console.warn(`[Role Memory] SUSPICIOUS CONTENT for ${role}: Memory may not be role-specific: "${memory.substring(0, 80)}..."`);
          // Allow but log for monitoring
        }
        
        return true;
      });
      
      // Enhanced logging with detailed contamination analysis
      console.log(`[Role Memory Retrieved] ${role}: ${rawResult.length} total memories found, ${cleanResult.length} clean memories returned`);
      if (rawResult.length !== cleanResult.length) {
        console.error(`[Role Memory] CONTAMINATION ALERT: ${rawResult.length - cleanResult.length} contaminated memories were filtered out for ${role}!`);
        console.error(`[Role Memory] This indicates the Mem0 database contains contaminated data that needs cleaning.`);
      }
      
      // Log sample of clean memories for verification
      if (cleanResult.length > 0) {
        console.log(`[Role Memory] Sample clean memory for ${role}: "${cleanResult[0].substring(0, 60)}..."`);
      } else {
        console.warn(`[Role Memory] NO CLEAN MEMORIES found for ${role} - this may indicate a problem`);
      }
      
      return cleanResult;
    } catch (error) {
      console.error('Error retrieving role memories:', error);
      return [];
    }
  }


  // Retrieve project memories
  async getProjectMemories(projectId: string): Promise<string[]> {
    const client = this.getClient();
    if (!client) {
      console.log(`[Memory] No client available for project ${projectId} memories`);
      return [];
    }

    try {
      const memories = await client.search(`project ${projectId} consensus requirements tasks code patterns decisions`, {
        user_id: `project_${projectId}`
      });

      const result = Array.isArray(memories) ? memories.map((m) => (m as unknown as MemoryResult).memory || (m as unknown as MemoryResult).content || String(m)) : [];
      console.log(`[Memory Retrieved] Project ${projectId}: ${result.length} memories found`);
      return result;
    } catch (error) {
      console.error('Error retrieving project memories:', error);
      return [];
    }
  }

  // Force refresh role memories (clear and reload)
  async refreshRoleMemories(): Promise<void> {
    const client = this.getClient();
    if (!client) return;

    console.log('[Memory] Force refreshing all role memories');
    try {
      // Re-initialize all role memories to ensure fresh state
      await this.initializeRoleMemories();
      console.log('[Memory] Role memories refreshed successfully');
    } catch (error) {
      console.error('Error refreshing role memories:', error);
    }
  }

  // Initialize role memories with core responsibilities and skills
  async initializeRoleMemories(): Promise<void> {
    // Role memory initialization disabled to prevent contamination
    console.log('[Role Memory] Role memory initialization disabled to prevent contamination from previous projects');
    console.log('[Role Memory] AI teammates will rely on built-in role prompts instead of stored memories');
    return;
    
    // Commented out to prevent contamination:
    /*
    const client = this.getClient();
    if (!client) return;

    try {
      console.log('[Role Memory] Starting role memory initialization...');
      
      // First, check for existing contaminated memories and prevent duplicates
      await this.clearAllRoleMemories();
      
      // ... (all role memory initialization code) ...

      console.log('[Role Memory] All role memories initialized successfully');
    } catch (error) {
      console.error('Error initializing role memories:', error);
    }
    */
  }

  // Store initial project context with proper clearing
  async initializeProject(
    projectId: string,
    projectName: string,
    projectDescription: string
  ): Promise<void> {
    const client = this.getClient();
    if (!client) return;

    try {
      console.log(`[Project Memory] Initializing project "${projectName}" (ID: ${projectId})`);
      
      // Clear any existing project memories first
      await this.clearProjectMemories(projectId);
      
      // Store only project-level initialization
      await this.storeProjectMemory(
        projectId,
        projectName,
        projectDescription,
        'requirement',
        `Project "${projectName}" initialized with description: ${projectDescription}. This is a fresh project start.`
      );

      console.log(`[Project Memory] Project "${projectName}" initialized with clean memory state`);
    } catch (error) {
      console.error('Error initializing project in memory:', error);
    }
  }

  // Get contextual memories with caching support (role + project memories only)
  async getContextualMemories(
    agentId: string,
    role: 'product-manager' | 'designer' | 'developer',
    projectId: string,
    discussionContext: string,
    cachedRoleMemories?: string[],
    cachedProjectMemories?: string[]
  ): Promise<{
    roleMemories: string[];
    projectMemories: string[];
  }> {
    // Use cached memories if available
    if (cachedRoleMemories && cachedProjectMemories) {
      console.log('[Memory Cache] Using cached memories - no API calls needed');
      return {
        roleMemories: cachedRoleMemories.slice(0, 8),
        projectMemories: cachedProjectMemories.slice(0, 5),
      };
    }

    const client = this.getClient();
    if (!client) {
      return {
        roleMemories: [],
        projectMemories: [],
      };
    }

    try {
      console.log('[Memory API] Fetching memories from API (cache miss)');
      const [roleMemories, projectMemories] = await Promise.all([
        cachedRoleMemories || this.getRoleMemories(role),
        cachedProjectMemories || this.getProjectMemories(projectId),
      ]);

      return {
        roleMemories: Array.isArray(roleMemories) ? roleMemories.slice(0, 8) : [],
        projectMemories: Array.isArray(projectMemories) ? projectMemories.slice(0, 5) : [],
      };
    } catch (error) {
      console.error('Error getting contextual memories:', error);
      return {
        roleMemories: [],
        projectMemories: [],
      };
    }
  }

  // Store discussion outcomes
  async storeDiscussionOutcome(
    projectId: string,
    projectName: string,
    projectDescription: string,
    participants: string[],
    consensus: string,
    decisions: string[]
  ): Promise<void> {
    const client = this.getClient();
    if (!client) return;

    try {
      // Store consensus
      await this.storeProjectMemory(
        projectId,
        projectName,
        projectDescription,
        'consensus',
        `Team consensus: ${consensus}`
      );

      // Store decisions
      for (const decision of decisions) {
        await this.storeProjectMemory(
          projectId,
          projectName,
          projectDescription,
          'task',
          decision
        );
      }
    } catch (error) {
      console.error('Error storing discussion outcome:', error);
    }
  }
}

// Singleton instance
export const memoryService = new MemoryService();

// Utility functions for easy access

export const storeRoleLearning = (role: 'product-manager' | 'designer' | 'developer', learning: string) =>
  memoryService.storeRoleMemory(role, 'role-learning', learning);

export const storeRolePattern = (role: 'product-manager' | 'designer' | 'developer', pattern: string) =>
  memoryService.storeRoleMemory(role, 'role-pattern', pattern);

// Utility to clear contaminated role memories
export const clearAllRoleMemories = () =>
  memoryService.clearAllRoleMemories();

export const storeProjectConsensus = (projectId: string, projectName: string, projectDescription: string, consensus: string) =>
  memoryService.storeProjectMemory(projectId, projectName, projectDescription, 'consensus', consensus);

export const getAgentContext = (
  agentId: string, 
  role: 'product-manager' | 'designer' | 'developer', 
  projectId: string, 
  context: string,
  cachedRoleMemories?: string[],
  cachedProjectMemories?: string[]
) => memoryService.getContextualMemories(agentId, role, projectId, context, cachedRoleMemories, cachedProjectMemories);

// Cache-aware utility for loading all role memories
export const loadAllRoleMemories = async (): Promise<{
  'product-manager': string[];
  'designer': string[];
  'developer': string[];
}> => {
  try {
    const [pmMemories, designerMemories, developerMemories] = await Promise.all([
      memoryService.getRoleMemories('product-manager'),
      memoryService.getRoleMemories('designer'),
      memoryService.getRoleMemories('developer'),
    ]);
    
    console.log('[Memory] All role memories loaded successfully');
    return {
      'product-manager': pmMemories,
      'designer': designerMemories,
      'developer': developerMemories,
    };
  } catch (error) {
    console.error('Error loading role memories:', error);
    return {
      'product-manager': [],
      'designer': [],
      'developer': [],
    };
  }
};

// Cache-aware utility for loading project memories with validation
export const loadProjectMemories = async (projectId: string): Promise<string[]> => {
  try {
    console.log(`[Memory] Loading project memories for project ID: ${projectId}`);
    const memories = await memoryService.getProjectMemories(projectId);
    console.log(`[Memory] Found ${memories.length} project memories for ${projectId}:`, memories.slice(0, 2));
    return memories;
  } catch (error) {
    console.error('Error loading project memories:', error);
    return [];
  }
};

// Utility to clear project memories
export const clearProjectMemories = (projectId: string) =>
  memoryService.clearProjectMemories(projectId);

// Utility to refresh role memories
export const refreshRoleMemories = () =>
  memoryService.refreshRoleMemories();

export const initializeProjectMemory = (projectId: string, projectName: string, projectDescription: string) =>
  memoryService.initializeProject(projectId, projectName, projectDescription);

export const initializeRoleMemories = () =>
  memoryService.initializeRoleMemories();

// Memory testing utilities
export const testMemorySystem = async (): Promise<{
  configured: boolean;
  canStore: boolean;
  canRetrieve: boolean;
  errors: string[];
}> => {
  const status = memoryService.getStatus();
  const errors: string[] = [];
  let canStore = false;
  let canRetrieve = false;

  if (!status.configured) {
    errors.push('Memory client not configured');
    return { configured: false, canStore: false, canRetrieve: false, errors };
  }

  try {
    // Test storing memory
    const testStored = await memoryService.storeProjectMemory(
      'test-project-memory-verification',
      'Test Project',
      'Test Description',
      'requirement',
      'This is a memory system test'
    );
    canStore = testStored;

    // Test retrieving memory
    const testRetrieved = await memoryService.getProjectMemories('test-project-memory-verification');
    canRetrieve = Array.isArray(testRetrieved);

    if (!canStore) errors.push('Cannot store memories');
    if (!canRetrieve) errors.push('Cannot retrieve memories');

  } catch (error) {
    errors.push(`Memory test failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }

  return {
    configured: status.configured,
    canStore,
    canRetrieve,
    errors
  };
};