export interface ProjectFile {
  name: string;
  content: string;
  language: string;
}

export interface CodeVersion {
  id: string;
  version: string; // e.g., "v1.0", "v1.1", "v2.0"
  timestamp: Date;
  agentId: string;
  agentName: string;
  description: string; // e.g., "Initial Generation", "Alex's Feedback", "Bug Fixes"
  files: ProjectFile[];
  setupInstructions?: string;
  triggerContext?: string; // What triggered this version
  changeType?: 'initial' | 'improvement' | 'feedback' | 'refactor';
}

export interface Message {
  id: string;
  agentId: string;
  content: string;
  timestamp: Date;
  type: 'discussion' | 'deliverable' | 'feedback' | 'code' | 'design';
  // Optional structured data for multi-file code messages
  files?: ProjectFile[];
  projectName?: string;
  setupInstructions?: string;
  // Optional version information for code messages
  codeVersion?: CodeVersion;
}

export interface Agent {
  id: string;
  name: string;
  role: 'product-manager' | 'designer' | 'developer';
  avatar: string;
  color: string;
  personality: string;
  isActive: boolean;
}

export interface Project {
  id: string;
  name: string;
  description: string;
  status: 'planning' | 'in-progress' | 'completed';
  createdAt: Date;
  updatedAt: Date;
}

export interface Deliverable {
  id: string;
  title: string;
  description: string;
  type: 'wireframe' | 'code' | 'specification' | 'design';
  content: string;
  agentId: string;
  projectId: string;
  createdAt: Date;
  isRunnable?: boolean;
}

export interface ChatState {
  messages: Message[];
  currentSpeaker: string | null;
  isDiscussionActive: boolean;
  roundNumber: number;
  isAutoBuildActive: boolean;
  autoBuildPhase: 'planning' | 'building' | 'testing' | 'refining' | 'completed';
  consensusReached: boolean;
  bugsDetected: string[];
  codeValidationStatus: 'pending' | 'passed' | 'failed';
}