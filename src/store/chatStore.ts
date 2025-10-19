import { create } from 'zustand';
import { Message, Agent, Project, Deliverable, ChatState } from '@/types';
import { AGENTS } from '@/lib/agents';
import { clearAllRoleMemories } from '@/lib/memoryService';
import { validateAndCleanResponse } from '@/lib/messageValidation';

interface MemoryCache {
  roleMemories: {
    'product-manager': string[];
    'designer': string[];
    'developer': string[];
  };
  projectMemories: string[];
  isRoleMemoriesLoaded: boolean;
  isProjectMemoriesLoaded: boolean;
}

interface ChatStore extends ChatState {
  agents: Agent[];
  project: Project | null;
  deliverables: Deliverable[];
  memoryCache: MemoryCache;
  
  // Actions
  addMessage: (message: Omit<Message, 'id' | 'timestamp'>) => void;
  setCurrentSpeaker: (agentId: string | null) => void;
  setDiscussionActive: (active: boolean) => void;
  incrementRound: () => void;
  setProject: (project: Project) => void;
  addDeliverable: (deliverable: Omit<Deliverable, 'id' | 'createdAt'>) => void;
  updateAgentStatus: (agentId: string, isActive: boolean) => void;
  clearChat: () => void;
  
  // Memory caching actions
  setRoleMemories: (role: 'product-manager' | 'designer' | 'developer', memories: string[]) => void;
  setProjectMemories: (memories: string[]) => void;
  clearMemoryCache: () => void;
  
  // Auto-build actions
  setAutoBuildActive: (active: boolean) => void;
  setAutoBuildPhase: (phase: ChatState['autoBuildPhase']) => void;
  setConsensusReached: (reached: boolean) => void;
  setBugsDetected: (bugs: string[]) => void;
  setCodeValidationStatus: (status: ChatState['codeValidationStatus']) => void;
}

export const useChatStore = create<ChatStore>((set, get) => ({
  // Initial state
  messages: [],
  currentSpeaker: null,
  isDiscussionActive: false,
  roundNumber: 0,
  isAutoBuildActive: false,
  autoBuildPhase: 'planning',
  consensusReached: false,
  bugsDetected: [],
  codeValidationStatus: 'pending',
  agents: AGENTS,
  project: null,
  deliverables: [],
  memoryCache: {
    roleMemories: {
      'product-manager': [],
      'designer': [],
      'developer': [],
    },
    projectMemories: [],
    isRoleMemoriesLoaded: false,
    isProjectMemoriesLoaded: false,
  },

  // Actions
  addMessage: (message) => {
    set((state) => {
      // Check for recent duplicate messages (same agent, similar content in last 3 messages)
      const recentMessages = state.messages.slice(-3);
      
      const isDuplicate = recentMessages.some(recentMsg => 
        recentMsg.agentId === message.agentId && 
        recentMsg.content.trim() === message.content.trim() &&
        Date.now() - recentMsg.timestamp.getTime() < 30000 // Within 30 seconds
      );
      
      if (isDuplicate) {
        console.warn(`[Deduplication] Skipping duplicate message from ${message.agentId}: "${message.content.substring(0, 50)}..."`);
        return state; // Return unchanged state
      }
      
      // Apply role-playing validation at store level as final safeguard
      const agent = state.agents.find(a => a.id === message.agentId);
      if (agent && message.agentId !== 'user' && message.agentId !== 'system') {
        const validatedContent = validateAndCleanResponse(message.content, agent.name, state.agents);
        if (!validatedContent) {
          console.error(`[Store Validation] Rejecting message from ${agent.name} due to role-playing detection`);
          return state; // Return unchanged state
        }
        // Update message content with cleaned version
        message.content = validatedContent;
      }
      
      const newMessage: Message = {
        ...message,
        id: crypto.randomUUID(),
        timestamp: new Date(),
      };
      
      return {
        ...state,
        messages: [...state.messages, newMessage],
      };
    });
  },

  setCurrentSpeaker: (agentId) => {
    set({ currentSpeaker: agentId });
    
    // Update agent active status
    set((state) => ({
      agents: state.agents.map((agent) => ({
        ...agent,
        isActive: agent.id === agentId,
      })),
    }));
  },

  setDiscussionActive: (active) => {
    set({ isDiscussionActive: active });
  },

  incrementRound: () => {
    set((state) => ({ roundNumber: state.roundNumber + 1 }));
  },

  setProject: (project) => {
    console.log(`[Project] Setting new project: ${project.name} (ID: ${project.id})`);
    set((state) => ({
      project,
      // Clear memory cache when new project is created to ensure clean slate
      memoryCache: {
        roleMemories: {
          'product-manager': [],
          'designer': [],
          'developer': [],
        },
        projectMemories: [],
        isRoleMemoriesLoaded: false,
        isProjectMemoriesLoaded: false,
      },
      // Also clear messages and reset discussion state for new project
      messages: [],
      currentSpeaker: null,
      isDiscussionActive: false,
      roundNumber: 0,
      deliverables: [],
    }));
    console.log('[Project] Memory cache cleared for new project');
  },

  addDeliverable: (deliverable) => {
    const newDeliverable: Deliverable = {
      ...deliverable,
      id: crypto.randomUUID(),
      createdAt: new Date(),
    };
    
    set((state) => ({
      deliverables: [...state.deliverables, newDeliverable],
    }));
  },

  updateAgentStatus: (agentId, isActive) => {
    set((state) => ({
      agents: state.agents.map((agent) =>
        agent.id === agentId ? { ...agent, isActive } : agent
      ),
    }));
  },

  clearChat: () => {
    console.log('[Reset] Clearing chat and all memories (including database)...');
    
    // Clear contaminated role memories from database
    clearAllRoleMemories().then(() => {
      console.log('[Reset] Role memory database cleanup completed');
    }).catch((error) => {
      console.error('[Reset] Failed to clear role memories from database:', error);
    });
    
    set({
      messages: [],
      currentSpeaker: null,
      isDiscussionActive: false,
      roundNumber: 0,
      isAutoBuildActive: false,
      autoBuildPhase: 'planning',
      consensusReached: false,
      bugsDetected: [],
      codeValidationStatus: 'pending',
      deliverables: [],
      agents: AGENTS,
      memoryCache: {
        roleMemories: {
          'product-manager': [],
          'designer': [],
          'developer': [],
        },
        projectMemories: [],
        isRoleMemoriesLoaded: false,
        isProjectMemoriesLoaded: false,
      },
    });
    
    console.log('[Reset] Complete reset finished - fresh start guaranteed');
  },
  
  // Memory caching actions
  setRoleMemories: (role, memories) => {
    set((state) => ({
      memoryCache: {
        ...state.memoryCache,
        roleMemories: {
          ...state.memoryCache.roleMemories,
          [role]: memories,
        },
        isRoleMemoriesLoaded: true,
      },
    }));
  },
  
  setProjectMemories: (memories) => {
    set((state) => ({
      memoryCache: {
        ...state.memoryCache,
        projectMemories: memories,
        isProjectMemoriesLoaded: true,
      },
    }));
  },
  
  clearMemoryCache: () => {
    set((state) => ({
      memoryCache: {
        roleMemories: {
          'product-manager': [],
          'designer': [],
          'developer': [],
        },
        projectMemories: [],
        isRoleMemoriesLoaded: false,
        isProjectMemoriesLoaded: false,
      },
    }));
  },

  // Auto-build actions
  setAutoBuildActive: (active) => {
    set({ isAutoBuildActive: active });
    if (active) {
      set({ isDiscussionActive: true, autoBuildPhase: 'planning' });
    }
  },

  setAutoBuildPhase: (phase) => {
    set({ autoBuildPhase: phase });
  },

  setConsensusReached: (reached) => {
    set({ consensusReached: reached });
  },

  setBugsDetected: (bugs) => {
    set({ bugsDetected: bugs });
  },

  setCodeValidationStatus: (status) => {
    set({ codeValidationStatus: status });
  },
}));