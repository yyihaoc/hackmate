import { useState, useCallback } from 'react';
import { useChatStore } from '@/store/chatStore';
import { getAgentPrompt } from '@/lib/agents';
import { getAgentContext, initializeProjectMemory, loadProjectMemories, refreshRoleMemories } from '@/lib/memoryService';
import { validateAndCleanResponse } from '@/lib/messageValidation';

// Helper function to split mixed developer responses into discussion and code parts
const splitMixedDeveloperResponse = (content: string) => {
  // Check if content has both substantial discussion text AND code blocks
  const hasCodeBlocks = /```[\s\S]*?```/g.test(content);
  const discussionPart = content.split('```')[0].trim();
  
  // Only split if there's substantial discussion text (>50 chars) AND code blocks
  if (hasCodeBlocks && discussionPart.length > 50) {
    // Clean the discussion part more thoroughly
    let cleanDiscussion = discussionPart;
    
    // Remove code-related introduction patterns
    cleanDiscussion = cleanDiscussion.replace(/Here\s+(is|are)\s+.*$/gim, '');
    cleanDiscussion = cleanDiscussion.replace(/Here's?\s+.*code.*$/gim, '');
    cleanDiscussion = cleanDiscussion.replace(/Below\s+.*code.*$/gim, '');
    cleanDiscussion = cleanDiscussion.replace(/The\s+following.*$/gim, '');
    cleanDiscussion = cleanDiscussion.replace(/I'll\s+create\s+a\s+code\s+artifact.*$/gim, '');
    
    // Clean up formatting
    cleanDiscussion = cleanDiscussion.replace(/\n\s*\n/g, '\n').trim();
    
    // Extract just the code parts
    const codeMatches = content.match(/```[\s\S]*?```/g) || [];
    const codePart = codeMatches.join('\n\n');
    
    // If we have meaningful discussion content, return split parts
    if (cleanDiscussion.length > 20) {
      return {
        discussion: cleanDiscussion,
        code: `I'll create a code artifact for this project.\n\n${codePart}`,
        shouldSplit: true
      };
    }
  }
  
  return { shouldSplit: false };
};

// Helper function to parse code blocks from developer responses
const parseCodeBlocksFromResponse = (content: string, projectName?: string) => {
  const codeBlockRegex = /```(\w+)?\n([\s\S]*?)```/g;
  const files: { name: string; content: string; language: string }[] = [];
  let match;
  
  while ((match = codeBlockRegex.exec(content)) !== null) {
    const language = match[1] || 'text';
    const code = match[2].trim();
    
    if (code.length === 0) continue;
    
    // Generate appropriate filename based on language and content
    let filename: string;
    const isPackageJson = language === 'json' && (code.includes('"name"') || code.includes('"dependencies"'));
    const isReactComponent = (language === 'jsx' || language === 'tsx') && code.includes('export default');
    
    switch (language.toLowerCase()) {
      case 'html':
        filename = 'index.html';
        break;
      case 'css':
        // Simple naming for styles
        filename = files.length === 0 ? 'styles.css' : 'App.css';
        break;
      case 'javascript':
      case 'js':
        // Check if it's a React component or script
        if (code.includes('React') || code.includes('useState')) {
          filename = 'App.js';
        } else {
          filename = 'script.js';
        }
        break;
      case 'jsx':
        filename = isReactComponent ? 'App.jsx' : 'Component.jsx';
        break;
      case 'tsx':
        filename = isReactComponent ? 'App.tsx' : 'Component.tsx';
        break;
      case 'typescript':
      case 'ts':
        filename = 'index.ts';
        break;
      case 'json':
        filename = isPackageJson ? 'package.json' : 'data.json';
        break;
      default:
        filename = `file.${language || 'txt'}`;
    }
    
    // Avoid duplicate filenames
    let counter = 1;
    let finalFilename = filename;
    while (files.some(f => f.name === finalFilename)) {
      const parts = filename.split('.');
      if (parts.length > 1) {
        finalFilename = `${parts[0]}-${counter}.${parts[1]}`;
      } else {
        finalFilename = `${filename}-${counter}`;
      }
      counter++;
    }
    
    files.push({
      name: finalFilename,
      content: code,
      language: language.toLowerCase()
    });
  }
  
  if (files.length === 0) return null;
  
  // Validate file completeness
  const hasHtml = files.some(f => f.language === 'html');
  const hasJs = files.some(f => f.language === 'javascript' || f.language === 'jsx' || f.language === 'tsx');
  const hasCss = files.some(f => f.language === 'css');
  
  // For HTML projects, ensure we have the basic trio
  if (hasHtml && !hasCss) {
    files.push({
      name: 'styles.css',
      content: '/* Add your styles here */\nbody { font-family: Arial, sans-serif; margin: 0; padding: 20px; }',
      language: 'css'
    });
  }
  
  if (hasHtml && !hasJs) {
    files.push({
      name: 'script.js',
      content: '// Add your JavaScript here\nconsole.log("Page loaded");',
      language: 'javascript'
    });
  }
  
  return {
    files,
    projectName: projectName || 'Code Project',
    hasCode: true
  };
};

// Helper function to format design artifacts for display
const formatDesignArtifact = (designData: {
  designType?: string;
  colorPalette?: {
    primary: string;
    secondary: string;
    accent: string;
    background: string;
    text: string;
    description: string;
  };
  mockupDescription?: string;
  layoutStructure?: string;
  designRationale: string;
  implementationNotes: string;
}) => {
  let artifactContent = `### 🎨 Design Artifact Generated\n\n`;
  
  if (designData.colorPalette) {
    const { primary, secondary, accent, background, text, description } = designData.colorPalette;
    artifactContent += `**Color Palette:**\n`;
    artifactContent += `- **Primary:** ${primary}\n`;
    artifactContent += `- **Secondary:** ${secondary}\n`;
    artifactContent += `- **Accent:** ${accent}\n`;
    artifactContent += `- **Background:** ${background}\n`;
    artifactContent += `- **Text:** ${text}\n`;
    artifactContent += `\n*${description}*\n\n`;
  }
  
  if (designData.mockupDescription) {
    artifactContent += `**Visual Mockup:**\n${designData.mockupDescription}\n\n`;
  }
  
  if (designData.layoutStructure) {
    artifactContent += `**Layout Structure:**\n${designData.layoutStructure}\n\n`;
  }
  
  artifactContent += `**Design Rationale:** ${designData.designRationale}\n\n`;
  artifactContent += `**Implementation Notes:** ${designData.implementationNotes}`;
  
  return artifactContent;
};

export const useDiscussion = () => {
  const [isLoading, setIsLoading] = useState(false);
  const [activeOperations, setActiveOperations] = useState<Set<string>>(new Set());
  const {
    agents,
    messages,
    project,
    currentSpeaker,
    isDiscussionActive,
    memoryCache,
    addMessage,
    setCurrentSpeaker,
    setDiscussionActive,
    incrementRound,
    setRoleMemories,
    setProjectMemories,
  } = useChatStore();

  const startDiscussion = useCallback(async () => {
    if (!project) return;
    
    setDiscussionActive(true);
    setCurrentSpeaker(agents[0].id);
    incrementRound();
    
    console.log(`[Discussion] Starting discussion for project: ${project.name} (${project.id})`);
    
    // Initialize project memory with proper clearing and ensure role memories are fresh
    await Promise.all([
      initializeProjectMemory(project.id, project.name, project.description),
      refreshRoleMemories() // Force refresh role memories for clean state
    ]);
    
    // Load only project memories - skip role memories to prevent contamination
    console.log('[Memory] Loading project memories only (role memories disabled to prevent contamination)');
    
    const loadedProjectMemories = await loadProjectMemories(project.id);
    
    // Cache only project memories - leave role memories empty
    setRoleMemories('product-manager', []);
    setRoleMemories('designer', []);
    setRoleMemories('developer', []);
    setProjectMemories(loadedProjectMemories);
    
    const roleMemories = {
      'product-manager': [],
      'designer': [],
      'developer': []
    };
    const projectMemories = loadedProjectMemories;
    
    // Start with product manager
    const pmAgent = agents[0];
    
    // Get agent memory context using fresh memories
    const memoryContext = await getAgentContext(
      pmAgent.id, 
      pmAgent.role, 
      project.id, 
      'starting new project discussion',
      roleMemories[pmAgent.role],
      Array.isArray(projectMemories) ? projectMemories : []
    );
    
    console.log(`[Memory Context] PM Agent using ${memoryContext.roleMemories.length} role memories and ${memoryContext.projectMemories.length} project memories`);
    
    const prompt = getAgentPrompt(
      pmAgent, 
      project.name,
      project.description,
      'This is the beginning of a project discussion. As the product manager, start by clarifying the vision, understanding user needs, and asking important strategic questions.',
      false,
      memoryContext.roleMemories,
      [],
      memoryContext.projectMemories,
      '',
      '',
      agents
    );
    
    setIsLoading(true);
    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt }),
      });
      const data = await response.json();
      
      // Apply role-playing validation to start discussion message
      const validatedResponse = validateAndCleanResponse(data.response, pmAgent.name, agents);
      if (!validatedResponse) {
        console.error(`[Start Discussion] Skipping message from ${pmAgent.name} due to validation failure`);
        return;
      }
      
      addMessage({
        agentId: pmAgent.id,
        content: validatedResponse,
        type: 'discussion',
      });

    } catch (error) {
      console.error('Error starting discussion:', error);
    } finally {
      setIsLoading(false);
    }
  }, [project, agents, addMessage, setCurrentSpeaker, setDiscussionActive, incrementRound]);

  const continueDiscussion = useCallback(async () => {
    if (!project || !isDiscussionActive) return;
    
    // Check if similar operation is already running
    if (activeOperations.has('continue-discussion')) {
      console.log('[Discussion] Continue operation already in progress, skipping...');
      return;
    }
    
    setActiveOperations(prev => new Set(prev).add('continue-discussion'));

    // Use intelligent agent selection instead of round-robin
    let nextSpeakerData: { selectedAgentId?: string; reasoning?: string; contributionType?: string } | null = null;
    let nextAgent;
    
    try {
      // Get the actual last speaker from messages (ground truth) instead of currentSpeaker state
      const actualLastSpeakerId = messages.length > 0 ? messages[messages.length - 1].agentId : null;
      
      console.log(`[Speaker Tracking] Current speaker state: ${currentSpeaker}, Actual last message from: ${actualLastSpeakerId}`);
      
      const nextSpeakerResponse = await fetch('/api/next-speaker', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: messages.slice(-10), // More context for better decisions
          agents: agents.map(a => ({ id: a.id, name: a.name, role: a.role })),
          projectName: project.name,
          projectDescription: project.description,
          projectId: project.id,
          currentPhase: 'discussion',
          lastSpeakerId: actualLastSpeakerId // Use actual last message sender as ground truth
        }),
      });

      nextSpeakerData = await nextSpeakerResponse.json();
      
      if (nextSpeakerData?.selectedAgentId) {
        nextAgent = agents.find(a => a.id === nextSpeakerData!.selectedAgentId);
        
        // Validate speaker transition and log for debugging
        const selectedName = nextAgent?.name || 'Unknown';
        const lastSpeakerName = actualLastSpeakerId ? agents.find(a => a.id === actualLastSpeakerId)?.name : 'None';
        
        console.log(`[Speaker Transition] ${lastSpeakerName} → ${selectedName}`);
        console.log(`[Speaker Selection] Reason: ${nextSpeakerData.reasoning}`);
        console.log(`[Speaker Selection] Motivation Score: ${nextSpeakerData.motivationScore}/10`);
        console.log(`[Speaker Selection] Hoarding Prevented: ${nextSpeakerData.hoarding_prevented || false}`);
        
        // Validate that we have a valid agent
        if (!nextAgent) {
          console.error(`[Speaker Validation] ERROR: Selected agent ID ${nextSpeakerData.selectedAgentId} not found in agents list`);
          throw new Error(`Invalid agent selected: ${nextSpeakerData.selectedAgentId}`);
        }
        
        setCurrentSpeaker(nextSpeakerData!.selectedAgentId);
        
        // Increment round less frequently - only when all agents have contributed recently
        const recentContributors = new Set(messages.slice(-9).map(m => m.agentId));
        if (recentContributors.size >= agents.length) {
          incrementRound();
        }
      } else {
        throw new Error('No agent selected');
      }
    } catch (error) {
      console.warn('Agent selection failed, using fallback:', error);
      
      // Improved Fallback: Choose agent based on content relevance and participation balance
      // Note: if actualLastSpeakerId is 'user', findIndex will return -1, which is correct
      const lastSpeakerIndex = actualLastSpeakerId ? agents.findIndex(a => a.id === actualLastSpeakerId) : -1;
      
      // Count recent participation to ensure balance
      const recentParticipation = messages.slice(-6).reduce((acc, msg) => {
        acc[msg.agentId] = (acc[msg.agentId] || 0) + 1;
        return acc;
      }, {} as Record<string, number>);
      
      // Analyze recent conversation for content hints
      const recentContent = messages.slice(-3).map(m => m.content).join(' ').toLowerCase();
      let selectedAgent = null;
      
      // Content-based selection
      if (recentContent.includes('design') || recentContent.includes('ui') || recentContent.includes('ux') || recentContent.includes('user')) {
        selectedAgent = agents.find(a => a.role === 'designer');
      } else if (recentContent.includes('code') || recentContent.includes('implement') || recentContent.includes('technical') || recentContent.includes('build')) {
        selectedAgent = agents.find(a => a.role === 'developer');
      } else if (recentContent.includes('requirement') || recentContent.includes('feature') || recentContent.includes('user need') || recentContent.includes('business')) {
        selectedAgent = agents.find(a => a.role === 'product-manager');
      }
      
      // If no content match, choose agent with least recent participation
      if (!selectedAgent) {
        selectedAgent = agents.reduce((least, agent) => {
          const agentParticipation = recentParticipation[agent.id] || 0;
          const leastParticipation = recentParticipation[least.id] || 0;
          return agentParticipation < leastParticipation ? agent : least;
        });
      }
      
      // Ensure we don't pick the same agent twice in a row unless unavoidable
      if (selectedAgent?.id === actualLastSpeakerId && agents.length > 1) {
        const otherAgents = agents.filter(a => a.id !== actualLastSpeakerId);
        selectedAgent = otherAgents.reduce((least, agent) => {
          const agentParticipation = recentParticipation[agent.id] || 0;
          const leastParticipation = recentParticipation[least.id] || 0;
          return agentParticipation < leastParticipation ? agent : least;
        });
      }
      
      nextAgent = selectedAgent || agents[(lastSpeakerIndex + 1) % agents.length];
      
      console.log(`[Improved Fallback] Content-aware selection: ${agents[lastSpeakerIndex]?.name || 'None'} → ${nextAgent.name} (participation: ${recentParticipation[nextAgent.id] || 0})`);
      setCurrentSpeaker(nextAgent.id);
      
      // Increment round when cycling through all agents
      const nextAgentIndex = agents.findIndex(a => a.id === nextAgent.id);
      if (nextAgentIndex === 0 && lastSpeakerIndex === agents.length - 1) {
        incrementRound();
      }
    }

    // Build conversation context with team dialogue indicators (increased from 6 to 12 for better context)
    const recentMessages = messages.slice(-12).map((m, index, arr) => {
      // Handle user messages specially
      let speaker, speakerName;
      if (m.agentId === 'user') {
        speakerName = 'User';
        speaker = { id: 'user', name: 'User' };
      } else {
        speaker = agents.find(a => a.id === m.agentId);
        speakerName = speaker?.name || 'Unknown';
      }
      
      // Handle previous speaker for dialogue indicators
      let previousSpeaker, previousSpeakerName;
      if (index > 0) {
        const prevMessage = arr[index - 1];
        if (prevMessage.agentId === 'user') {
          previousSpeakerName = 'User';
          previousSpeaker = { id: 'user', name: 'User' };
        } else {
          previousSpeaker = agents.find(a => a.id === prevMessage.agentId);
          previousSpeakerName = previousSpeaker?.name || 'Unknown';
        }
      }
      
      // Add dialogue flow indicators
      let dialogueIndicator = '';
      if (index > 0 && previousSpeaker && previousSpeaker.id !== speaker?.id) {
        dialogueIndicator = ` [${speakerName} responding to ${previousSpeakerName}]`;
      }
      
      return `${speakerName}${dialogueIndicator}: ${m.content}`;
    });
    
    // Ensure we have a valid nextAgent
    if (!nextAgent) return;

    // Developers now contribute naturally in discussion without separate code generation
    
    // Get agent memory context using cached memories (no role memories to prevent contamination)
    const memoryContext = await getAgentContext(
      nextAgent.id, 
      nextAgent.role, 
      project.id, 
      recentMessages.join(' '),
      [], // Empty role memories to prevent contamination
      memoryCache.projectMemories
    );
    
    // Use contribution context from the next speaker selection
    const contributionReason = nextSpeakerData?.reasoning || '';
    const contributionType = nextSpeakerData?.contributionType || '';

    const prompt = getAgentPrompt(
      nextAgent, 
      project.name,
      project.description, 
      recentMessages.join('\n'), 
      false, // No separate code generation
      memoryContext.roleMemories,
      [],
      memoryContext.projectMemories,
      contributionReason,
      contributionType,
      agents
    );
    
    setIsLoading(true);
    try {
      // All agents now contribute naturally through regular chat
      if (useStreamingMode) {
          try {
            await startStreamingResponse(prompt, nextAgent.id, {
              agentName: nextAgent.name,
              messageType: 'discussion'
            });
          } catch (streamError) {
            console.warn('Streaming failed, falling back to regular API:', streamError);
            // Fall back to regular API call
            const response = await fetch('/api/chat', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ prompt, conversationHistory: recentMessages }),
            });
            const data = await response.json();
            
            // Process regular response (code continues below)
            if (data.error) {
              console.error(`[Discussion API] Error from ${nextAgent.name}:`, data.error);
              return;
            }
            
            const validatedResponse = validateAndCleanResponse(data.response, nextAgent.name, agents);
            if (!validatedResponse) {
              console.error(`[Discussion] Skipping message from ${nextAgent.name} due to validation failure`);
              return;
            }
            
            addMessage({
              agentId: nextAgent.id,
              content: validatedResponse,
              type: 'discussion',
            });
          }
        } else {
          // Regular discussion without streaming
          const response = await fetch('/api/chat', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ prompt, conversationHistory: recentMessages }),
          });
          const data = await response.json();
        
        // Check for API errors and handle them gracefully
        if (data.error) {
          console.error(`[Discussion] API Error for ${nextAgent.name}:`, data.error);
          
          if (data.shouldRetry) {
            console.log(`[Discussion] Error indicates retry should be attempted: ${data.error}`);
            // For now, we'll skip retrying in the UI to avoid loops
            // In the future, we could implement UI-level retry logic
          }
          
          // Don't add error messages to the conversation - just skip this turn
          console.log(`[Discussion] Skipping turn for ${nextAgent.name} due to API error`);
          return;
        }
        
        // Apply role-playing validation to regular discussion messages
        const finalResponse = validateAndCleanResponse(data.response, nextAgent.name, agents);
        if (!finalResponse) {
          console.error(`[Discussion] Skipping message from ${nextAgent.name} due to validation failure`);
          return;
        }
        
        if (finalResponse.trim().length < 10) {
          console.warn(`[Discussion] Very short response from ${nextAgent.name}: "${finalResponse}"`);
        }
        
        // Validate team engagement in the response
        const hasTeammateName = agents.some(agent => 
          agent.id !== nextAgent.id && finalResponse.toLowerCase().includes(agent.name.toLowerCase())
        );
        
        // Add team engagement indicator if good team interaction is detected
        if (hasTeammateName) {
          console.log(`[Team Engagement] ${nextAgent.name} properly addressed teammates`);
        } else {
          console.log(`[Team Engagement] ${nextAgent.name} might be talking to themselves - no teammate names found`);
        }
        
        // Log response quality metrics
        console.log(`[Response Quality] ${nextAgent.name}: ${finalResponse.length} chars, addresses teammates: ${hasTeammateName}, provider: ${data.provider}, latency: ${data.latency}ms`);
        
        // Detect if developer included code snippets in their natural response
        const containsCode = finalResponse.includes('```') && nextAgent.role === 'developer';
        
        // Detect if developer announced code artifact creation
        const isDeveloperResponse = nextAgent.role === 'developer';
        const announcesCodeArtifact = isDeveloperResponse && (
          finalResponse.toLowerCase().includes('i\'ll create a code artifact') ||
          finalResponse.toLowerCase().includes('creating a code artifact') ||
          finalResponse.toLowerCase().includes('code artifact for') ||
          finalResponse.toLowerCase().includes('implement this') ||
          finalResponse.toLowerCase().includes('build this') ||
          (finalResponse.toLowerCase().includes('create') && finalResponse.toLowerCase().includes('app'))
        );
        
        // Debug logging for artifact detection
        if (isDeveloperResponse) {
          console.log(`[Artifact Detection Debug] Developer response detected`);
          console.log(`[Artifact Detection Debug] Contains code blocks: ${containsCode}`);
          console.log(`[Artifact Detection Debug] Announces artifact: ${announcesCodeArtifact}`);
          if (announcesCodeArtifact) {
            console.log(`[Artifact Detection Debug] Announcement patterns found in: "${finalResponse.substring(0, 200)}..."`);
          }
        }
        
        // Check if developer included code directly in response (immediate processing)
        const immediateCodeData = isDeveloperResponse && containsCode ? 
          parseCodeBlocksFromResponse(finalResponse, project?.name) : null;
        
        // Detect if designer mentioned specific design elements that could trigger visual generation
        const isDesignResponse = nextAgent.role === 'designer';
        const containsDesignElements = isDesignResponse && (
          finalResponse.toLowerCase().includes('color') ||
          finalResponse.toLowerCase().includes('palette') ||
          finalResponse.toLowerCase().includes('#') ||
          finalResponse.toLowerCase().includes('mockup') ||
          finalResponse.toLowerCase().includes('layout') ||
          finalResponse.toLowerCase().includes('design')
        );
        
        // Determine message type based on content
        let messageType: 'discussion' | 'code' | 'design' = 'discussion';
        if (containsCode) {
          messageType = 'code';
        } else if (containsDesignElements) {
          messageType = 'design';
        }
        
        // Create the message with immediate code data if available
        const messageData: any = {
          agentId: nextAgent.id,
          content: finalResponse,
          type: messageType,
        };
        
        // If we have immediate code data, add it to the message
        if (immediateCodeData) {
          console.log(`[Immediate Code Processing] Processing ${immediateCodeData.files.length} files directly from developer response`);
          messageData.files = immediateCodeData.files;
          messageData.projectName = immediateCodeData.projectName;
          messageData.codeVersion = {
            id: crypto.randomUUID(),
            version: 'v1.0',
            timestamp: new Date(),
            agentId: nextAgent.id,
            agentName: nextAgent.name,
            description: 'Initial implementation',
            files: immediateCodeData.files,
            changeType: 'initial' as const
          };
        }
        
        // Check if we should split mixed developer response
        if (isDeveloperResponse && containsCode) {
          const splitResult = splitMixedDeveloperResponse(finalResponse);
          
          if (splitResult.shouldSplit) {
            console.log(`[Response Splitting] Splitting mixed developer response into discussion + code`);
            
            // Add discussion message first
            addMessage({
              agentId: nextAgent.id,
              content: splitResult.discussion!,
              type: 'discussion',
            });
            
            // Add code artifact message second
            setTimeout(() => {
              const codeData = parseCodeBlocksFromResponse(splitResult.code!, project?.name);
              addMessage({
                agentId: nextAgent.id,
                content: splitResult.code!,
                type: 'code',
                files: codeData?.files || [],
                projectName: codeData?.projectName || project?.name,
                codeVersion: {
                  id: crypto.randomUUID(),
                  version: 'v1.0',
                  timestamp: new Date(),
                  agentId: nextAgent.id,
                  agentName: nextAgent.name,
                  description: 'Initial implementation',
                  files: codeData?.files || [],
                  changeType: 'initial' as const
                }
              });
            }, 500); // Small delay to ensure proper message order
            
            return; // Skip the normal message processing
          }
        }
        
        addMessage(messageData);
        
        // Generate code artifacts if developer announced artifact creation but didn't include immediate code
        if (announcesCodeArtifact && project && !immediateCodeData) {
          console.log(`[Code Artifact Detection] ${nextAgent.name} announced code artifact creation, generating via API...`);
          
          // Create unique operation ID for this code generation
          const codeGenId = `code-gen-${project.name}-${Date.now()}`;
          
          // Check if code generation is already in progress for this project
          if (activeOperations.has(`code-generation-${project.name}`)) {
            console.warn(`[Code Generation] Already generating code for project '${project.name}', skipping duplicate request`);
            return;
          }
          
          // Mark code generation as active
          setActiveOperations(prev => new Set(prev).add(`code-generation-${project.name}`));
          
          // Add a longer delay to prevent rapid-fire duplicate requests
          setTimeout(async () => {
            try {
              console.log(`[Code Generation] Starting generation with ID: ${codeGenId}`);
              const codeResponse = await fetch('/api/generate-code', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  requirements: finalResponse,
                  projectName: project.name,
                  projectDescription: project.description,
                  teamFeedback: {
                    productRequirements: recentMessages.filter(m => m.includes('Alex:')).slice(-2).join(' '),
                    designDecisions: recentMessages.filter(m => m.includes('Maya:')).slice(-2).join(' '),
                    technicalNotes: finalResponse
                  }
                }),
              });
              
              if (codeResponse.ok) {
                const codeData = await codeResponse.json();
                console.log(`[Code Generation] ✅ Success with ID: ${codeGenId}`);
                console.log(`[Code Generation] Generated ${codeData.files?.length || 0} files`);
                
                // Check if we got a validation error (incomplete files)
                if (codeData.error) {
                  console.error(`[Code Generation] ❌ Validation failed: ${codeData.error}`);
                  console.error(`[Code Generation] Debug info:`, codeData.debugInfo);
                  
                  // Add error message to chat
                  addMessage({
                    agentId: nextAgent.id,
                    content: `I encountered an issue generating the code: ${codeData.error}\n\nExpected files: ${codeData.debugInfo?.expectedFiles?.join(', ')}\n\nLet me try a different approach...`,
                    type: 'discussion',
                  });
                } else {
                  // Add successful code artifact as a follow-up message
                  addMessage({
                    agentId: nextAgent.id,
                    content: `I've created a complete code artifact based on our discussion. Here's the working implementation:`,
                    type: 'code',
                    files: codeData.files,
                    projectName: codeData.projectName,
                    setupInstructions: codeData.setupInstructions,
                    codeVersion: {
                      id: crypto.randomUUID(),
                      version: 'v1.0',
                      timestamp: new Date(),
                      agentId: nextAgent.id,
                      agentName: nextAgent.name,
                      description: 'Initial implementation',
                      files: codeData.files,
                      changeType: 'initial' as const
                    }
                  });
                }
              } else {
                const errorData = await codeResponse.json().catch(() => ({}));
                console.error(`[Code Generation] ❌ API Error (${codeResponse.status}):`, errorData);
              }
            } catch (error) {
              console.error(`[Code Generation] ❌ Exception with ID ${codeGenId}:`, error);
            } finally {
              // Always cleanup the active operation
              setActiveOperations(prev => {
                const newSet = new Set(prev);
                newSet.delete(`code-generation-${project.name}`);
                return newSet;
              });
              console.log(`[Code Generation] Cleanup completed for project '${project.name}'`);
            }
          }, 2000); // Longer delay (2s) to prevent rapid duplicate requests and allow proper sequencing
        }
        
        // Fallback: If developer included code but announcement detection failed, still try to create artifact
        if (isDeveloperResponse && containsCode && !announcesCodeArtifact && immediateCodeData && project) {
          console.log(`[Fallback Code Processing] Developer included code without explicit announcement, creating artifact anyway`);
          // The immediate code data is already added to the message above, so no additional action needed
          // But we can log this case for debugging
        }
        
        // Generate visual design artifacts if designer mentioned specific design elements
        if (containsDesignElements && project) {
          console.log(`[Design Detection] ${nextAgent.name} mentioned design elements, generating visual artifacts...`);
          
          // Trigger design generation in the background
          setTimeout(async () => {
            try {
              const designType = finalResponse.toLowerCase().includes('color') || finalResponse.toLowerCase().includes('palette') ? 'color-palette' :
                               finalResponse.toLowerCase().includes('mockup') ? 'mockup' :
                               finalResponse.toLowerCase().includes('layout') ? 'layout' : 'complete-design';
              
              const designResponse = await fetch('/api/generate-design', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  projectName: project.name,
                  projectDescription: project.description,
                  designPrompt: finalResponse,
                  designType,
                  context: recentMessages.slice(-3).join('\n')
                }),
              });
              
              if (designResponse.ok) {
                const designData = await designResponse.json();
                console.log(`[Design Generated] Created ${designType} for ${nextAgent.name}`);
                
                // Add design artifact as a follow-up message
                addMessage({
                  agentId: nextAgent.id,
                  content: formatDesignArtifact(designData),
                  type: 'design',
                });
              }
            } catch (error) {
              console.error('[Design Generation] Failed to generate visual artifacts:', error);
            }
          }, 1000); // Short delay to avoid race conditions
        }

      }
    } catch (error) {
      console.error('Error continuing discussion:', error);
    } finally {
      setIsLoading(false);
      setActiveOperations(prev => {
        const newSet = new Set(prev);
        newSet.delete('continue-discussion');
        return newSet;
      });
    }
  }, [
    project,
    currentSpeaker,
    isDiscussionActive,
    agents,
    messages,
    addMessage,
    setCurrentSpeaker,
    incrementRound,
    activeOperations,
  ]);

  const pauseDiscussion = useCallback(() => {
    setDiscussionActive(false);
    setCurrentSpeaker(null);
  }, [setDiscussionActive, setCurrentSpeaker]);


  const addUserMessage = useCallback((content: string) => {
    addMessage({
      agentId: 'user',
      content,
      type: 'discussion',
    });
  }, [addMessage]);

  return {
    isLoading,
    startDiscussion,
    continueDiscussion,
    pauseDiscussion,
    addUserMessage,
    canStart: !!project && !isDiscussionActive,
    canContinue: isDiscussionActive && !isLoading,
  };
};