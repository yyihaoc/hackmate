import { useState, useCallback, useEffect, useRef } from 'react';
import { useChatStore } from '@/store/chatStore';
import { getAgentPrompt } from '@/lib/agents';
import { storeProjectConsensus, initializeProjectMemory, initializeRoleMemories } from '@/lib/memoryService';
import { validateAndCleanResponse } from '@/lib/messageValidation';

export const useAutoBuild = () => {
  const [isRunning, setIsRunning] = useState(false);
  const [currentStep, setCurrentStep] = useState('');
  const [operationId, setOperationId] = useState<string | null>(null);
  const [improvementCount, setImprovementCount] = useState(0);
  const [projectVersions, setProjectVersions] = useState<{ [projectId: string]: string }>({});
  
  const {
    agents,
    messages,
    project,
    isAutoBuildActive,
    autoBuildPhase,
    consensusReached,
    bugsDetected,
    codeValidationStatus,
    addMessage,
    setCurrentSpeaker,
    setAutoBuildActive,
    setAutoBuildPhase,
    setConsensusReached,
    setBugsDetected,
    setCodeValidationStatus,
    incrementRound,
  } = useChatStore();

  // Forward declaration for processNextStep
  const processNextStepRef = useRef<(() => Promise<void>) | null>(null);

  // Version generation utility
  const generateNextVersion = useCallback((projectId: string, isImprovement: boolean = false) => {
    const currentVersion = projectVersions[projectId] || '0.0';
    
    if (currentVersion === '0.0') {
      // First version
      return 'v1.0';
    }
    
    const versionMatch = currentVersion.match(/^v(\d+)\.(\d+)$/);
    if (!versionMatch) {
      return 'v1.0'; // Fallback
    }
    
    const major = parseInt(versionMatch[1]);
    const minor = parseInt(versionMatch[2]);
    
    if (isImprovement) {
      // Minor version increment for improvements
      return `v${major}.${minor + 1}`;
    } else {
      // Major version increment for complete rewrites (future use)
      return `v${major + 1}.0`;
    }
  }, [projectVersions]);

  // Update project version
  const setProjectVersion = useCallback((projectId: string, version: string) => {
    setProjectVersions(prev => ({ ...prev, [projectId]: version }));
  }, []);

  // Auto-build interval for continuous discussion with race condition protection
  useEffect(() => {
    if (!isAutoBuildActive || !project) return;

    let intervalId: NodeJS.Timeout;
    let isIntervalActive = true;

    const runStep = async () => {
      // Double-check conditions before execution
      if (!isIntervalActive || !isAutoBuildActive || isRunning || !processNextStepRef.current) {
        return;
      }
      
      // Generate unique operation ID to prevent duplicate operations
      const currentOpId = crypto.randomUUID();
      setOperationId(currentOpId);
      
      try {
        await processNextStepRef.current();
      } catch (error) {
        console.error('[Auto-build] Step execution error:', error);
      } finally {
        // Only clear operation ID if it's still the current one
        setOperationId(prev => prev === currentOpId ? null : prev);
      }
    };

    intervalId = setInterval(runStep, 3000); // Continue every 3 seconds

    return () => {
      isIntervalActive = false;
      clearInterval(intervalId);
      setOperationId(null);
    };
  }, [isAutoBuildActive, project, isRunning, autoBuildPhase, consensusReached]);

  // Simple content similarity calculator - defined first to avoid hoisting issues
  const calculateContentSimilarity = useCallback((str1: string, str2: string): number => {
    // Normalize strings - remove special characters, convert to lowercase, split into words
    const normalize = (str: string) => str.toLowerCase().replace(/[^\w\s]/g, '').split(/\s+/).filter(Boolean);
    
    const words1 = normalize(str1);
    const words2 = normalize(str2);
    
    if (words1.length === 0 || words2.length === 0) return 0;
    
    // Calculate Jaccard similarity (intersection over union)
    const set1 = new Set(words1);
    const set2 = new Set(words2);
    const intersection = new Set([...set1].filter(x => set2.has(x)));
    const union = new Set([...set1, ...set2]);
    
    return intersection.size / union.size;
  }, []);

  // Helper function to detect duplicate code generation attempts
  const detectDuplicateGeneration = useCallback(() => {
    const developer = agents.find(a => a.role === 'developer');
    if (!developer) return false;

    // Get the last 3 messages from the developer
    const recentDeveloperMessages = messages
      .filter(m => m.agentId === developer.id && m.type === 'code')
      .slice(-3);

    if (recentDeveloperMessages.length < 2) return false;

    // Check if the last 2-3 messages are very similar
    const lastMessage = recentDeveloperMessages[recentDeveloperMessages.length - 1];
    const secondLastMessage = recentDeveloperMessages[recentDeveloperMessages.length - 2];

    if (!lastMessage || !secondLastMessage) return false;

    // Calculate similarity - remove timestamps and compare core content
    const cleanContent1 = lastMessage.content.replace(/\d+\s*(minute|hour|second)s?\s*ago/gi, '').trim();
    const cleanContent2 = secondLastMessage.content.replace(/\d+\s*(minute|hour|second)s?\s*ago/gi, '').trim();

    // Check for exact match or very high similarity
    if (cleanContent1 === cleanContent2) {
      console.log('[Auto-build] Exact duplicate detected, pausing generation');
      return true;
    }

    // Check for high similarity (same project name, same file count, same basic structure)
    const similarity = calculateContentSimilarity(cleanContent1, cleanContent2);
    if (similarity > 0.85) {
      console.log(`[Auto-build] High similarity detected (${Math.round(similarity * 100)}%), pausing generation`);
      return true;
    }

    // Check if messages were generated too quickly (within 10 seconds)
    const timeDiff = lastMessage.timestamp.getTime() - secondLastMessage.timestamp.getTime();
    if (timeDiff < 10000 && similarity > 0.7) {
      console.log('[Auto-build] Rapid duplicate generation detected, pausing');
      return true;
    }

    return false;
  }, [agents, messages, calculateContentSimilarity]);

  // Helper function to check if meaningful discussion has occurred since last code generation
  const hasNewMeaningfulDiscussion = useCallback(() => {
    const developer = agents.find(a => a.role === 'developer');
    if (!developer) return true; // Default to allowing generation if no developer found

    // Find the last code message from the developer
    const lastCodeMessage = messages
      .filter(m => m.agentId === developer.id && m.type === 'code')
      .pop();

    if (!lastCodeMessage) return true; // No previous code, allow generation

    // Get messages since the last code generation
    const messagesSinceLastCode = messages.filter(m => 
      m.timestamp > lastCodeMessage.timestamp && 
      m.type === 'discussion' &&
      m.agentId !== developer.id // Exclude developer's own messages
    );

    // Check if there are meaningful discussions (more than just short responses)
    const meaningfulMessages = messagesSinceLastCode.filter(m => {
      const content = m.content.trim();
      
      // User messages are always considered meaningful if they're substantial
      if (m.agentId === 'user') {
        return content.length > 15; // Lower threshold for user messages
      }
      
      // Filter out very short messages, confirmations, or duplicates from AI agents
      return content.length > 30 && 
             !content.match(/^(ok|yes|no|sure|thanks|good|great|nice)\.?$/i) &&
             !content.includes('I\'ve generated') &&
             !content.includes('Code generated');
    });

    // Check for new requirements, feedback, or substantial discussion
    const hasRequirements = meaningfulMessages.some(m => 
      m.content.toLowerCase().includes('require') ||
      m.content.toLowerCase().includes('need') ||
      m.content.toLowerCase().includes('should') ||
      m.content.toLowerCase().includes('must') ||
      m.content.toLowerCase().includes('feature') ||
      m.content.toLowerCase().includes('function')
    );

    const hasFeedback = meaningfulMessages.some(m =>
      m.content.toLowerCase().includes('change') ||
      m.content.toLowerCase().includes('modify') ||
      m.content.toLowerCase().includes('improve') ||
      m.content.toLowerCase().includes('fix') ||
      m.content.toLowerCase().includes('update') ||
      m.content.toLowerCase().includes('better')
    );

    // User messages count more heavily toward substantial content
    const userMessages = meaningfulMessages.filter(m => m.agentId === 'user');
    const hasSubstantialContent = meaningfulMessages.length >= 2 || 
                                 meaningfulMessages.some(m => m.content.length > 100) ||
                                 userMessages.length >= 1; // Any user message is substantial

    console.log(`[Auto-build] Context check: ${meaningfulMessages.length} meaningful messages, hasRequirements: ${hasRequirements}, hasFeedback: ${hasFeedback}, hasSubstantialContent: ${hasSubstantialContent}`);

    return hasRequirements || hasFeedback || hasSubstantialContent;
  }, [agents, messages]);

  const generateCode = useCallback(async () => {
    // Check for duplicate generation before proceeding
    if (detectDuplicateGeneration()) {
      setCurrentStep('Duplicate generation detected - pausing auto-build');
      setAutoBuildActive(false);
      
      // Add a helpful message to the chat
      const developer = agents.find(a => a.role === 'developer');
      if (developer && project) {
        addMessage({
          id: crypto.randomUUID(),
          agentId: developer.id,
          content: "I notice I've been generating very similar code repeatedly. I'm pausing the auto-build to avoid duplication. Please review the generated code or adjust the requirements if you'd like me to continue with different output.",
          timestamp: new Date(),
          type: 'discussion',
        });
      }
      return;
    }

    // Check if there's meaningful new discussion to warrant code generation
    if (!hasNewMeaningfulDiscussion()) {
      setCurrentStep('Waiting for meaningful team discussion before generating new code...');
      return;
    }

    // Additional check: if user recently clicked to view code (within last 30 seconds), 
    // they might be reviewing - give them time
    const recentlyViewedCode = messages.some(m => {
      const timeDiff = Date.now() - m.timestamp.getTime();
      return timeDiff < 30000 && m.type === 'code'; // 30 seconds
    });

    if (recentlyViewedCode) {
      const lastCodeMessage = messages.filter(m => m.type === 'code').pop();
      if (lastCodeMessage) {
        const timeSinceLastCode = Date.now() - lastCodeMessage.timestamp.getTime();
        if (timeSinceLastCode < 45000) { // Wait at least 45 seconds after last code generation
          setCurrentStep('Giving team time to review generated code...');
          return;
        }
      }
    }

    setCurrentStep('Generating code...');
    setAutoBuildPhase('building');
    
    const developer = agents.find(a => a.role === 'developer');
    if (!developer || !project) return;
    
    setCurrentSpeaker(developer.id);
    
    try {
      // Generate version for this code generation
      const newVersion = generateNextVersion(project.id, false);
      const versionDescription = 'Initial Generation';
      
      // Extract team discussion context from recent messages
      const teamDiscussion = messages.slice(-15).map(m => {
        // Handle user messages specially
        if (m.agentId === 'user') {
          return `User: ${m.content}`;
        }
        
        const agent = agents.find(a => a.id === m.agentId);
        const agentName = agent?.name || 'Unknown';
        const role = agent?.role || 'unknown';
        return `${agentName} (${role}): ${m.content}`;
      }).join('\n\n');

      const codeResponse = await fetch('/api/generate-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          requirements: teamDiscussion,
          technology: 'modern framework',
          projectName: project.name,
          projectDescription: project.description,
          teamContext: {
            discussionHistory: teamDiscussion,
            totalMessages: messages.length,
            recentParticipants: [...new Set(messages.slice(-10).map(m => 
              m.agentId === 'user' ? 'User' : agents.find(a => a.id === m.agentId)?.name
            ).filter(Boolean))]
          }
        }),
      });
      
      const codeData = await codeResponse.json();
      
      let codeMessage: string;
      
      // Handle new structured format vs legacy format
      if (codeData.files && codeData.files.length > 0) {
        // Clean message format - just summary, files stored in metadata
        const fileCount = codeData.files.length;
        codeMessage = `I've generated a complete ${fileCount}-file project structure for "${project.name}" based on our team discussion. The files are ready to download and run immediately!`;
        
        // Create version data for the code
        const codeVersion = {
          id: crypto.randomUUID(),
          version: newVersion,
          timestamp: new Date(),
          agentId: developer.id,
          agentName: developer.name,
          description: versionDescription,
          files: codeData.files,
          setupInstructions: codeData.setupInstructions,
          triggerContext: 'Auto-build initial generation',
          changeType: 'initial' as const
        };
        
        // Update project version
        setProjectVersion(project.id, newVersion);
        
        addMessage({
          agentId: developer.id,
          content: codeMessage,
          type: 'code',
          // Store structured data if available
          files: codeData.files,
          projectName: codeData.projectName,
          setupInstructions: codeData.setupInstructions,
          // Add version data
          codeVersion: codeVersion
        });
      } else {
        // Legacy single-block format (backward compatibility)
        codeMessage = `I've generated the code for our project based on our discussion!`;
        
        addMessage({
          agentId: developer.id,
          content: codeMessage,
          type: 'code'
        });
      }
      
      setAutoBuildPhase('testing');
      setCurrentStep('Code generated, moving to validation...');
      
    } catch (error) {
      console.error('Error generating code:', error);
    }
  }, [agents, project, messages, addMessage, setCurrentSpeaker, setAutoBuildPhase, generateNextVersion, setProjectVersion, detectDuplicateGeneration, setAutoBuildActive, hasNewMeaningfulDiscussion]);

  const regenerateImprovedCode = useCallback(async () => {
    setCurrentStep('Sam is implementing team feedback...');
    setAutoBuildPhase('building'); // Temporarily switch to building for regeneration
    
    const developer = agents.find(a => a.role === 'developer');
    if (!developer || !project) return;
    
    setCurrentSpeaker(developer.id);
    
    try {
      // Generate version for this improvement
      const newVersion = generateNextVersion(project.id, true);
      const versionDescription = 'Team Feedback Implementation';
      
      // Get feedback messages and existing code context
      const feedbackMessages = messages.filter(m => m.type === 'feedback').slice(-5);
      const codeMessages = messages.filter(m => m.type === 'code');
      const existingCode = codeMessages[codeMessages.length - 1];
      
      // Extract team discussion context for improvements
      const improvementContext = messages.slice(-15).map(m => {
        // Handle user messages specially
        if (m.agentId === 'user') {
          return `User: ${m.content}`;
        }
        
        const agent = agents.find(a => a.id === m.agentId);
        const agentName = agent?.name || 'Unknown';
        const role = agent?.role || 'unknown';
        return `${agentName} (${role}): ${m.content}`;
      }).join('\n\n');

      const codeResponse = await fetch('/api/generate-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          requirements: improvementContext,
          technology: 'modern framework',
          projectName: project.name,
          projectDescription: project.description,
          teamContext: {
            discussionHistory: improvementContext,
            totalMessages: messages.length,
            recentParticipants: [...new Set(messages.slice(-10).map(m => 
              m.agentId === 'user' ? 'User' : agents.find(a => a.id === m.agentId)?.name
            ).filter(Boolean))],
            isImprovement: true,
            feedbackMessages: feedbackMessages.map(m => m.content),
            existingCode: existingCode?.content || ''
          }
        }),
      });
      
      const codeData = await codeResponse.json();
      
      let codeMessage: string;
      
      // Handle new structured format vs legacy format
      if (codeData.files && codeData.files.length > 0) {
        // Clean improvement message format
        const fileCount = codeData.files.length;
        codeMessage = `I've updated the ${fileCount}-file project structure for "${project.name}" based on your team feedback. All improvements have been applied and the code is ready to run!`;
        
        // Create version data for the improved code
        const codeVersion = {
          id: crypto.randomUUID(),
          version: newVersion,
          timestamp: new Date(),
          agentId: developer.id,
          agentName: developer.name,
          description: versionDescription,
          files: codeData.files,
          setupInstructions: codeData.setupInstructions,
          triggerContext: 'Team feedback implementation',
          changeType: 'improvement' as const
        };
        
        // Update project version
        setProjectVersion(project.id, newVersion);
        
        addMessage({
          agentId: developer.id,
          content: codeMessage,
          type: 'code',
          // Store structured data if available
          files: codeData.files,
          projectName: codeData.projectName,
          setupInstructions: codeData.setupInstructions,
          // Add version data
          codeVersion: codeVersion
        });
      } else {
        // Legacy single-block format (backward compatibility)
        codeMessage = `I've improved the code based on your feedback!`;
        
        addMessage({
          agentId: developer.id,
          content: codeMessage,
          type: 'code'
        });
      }
      
      setAutoBuildPhase('testing'); // Move back to testing for validation
      setCurrentStep('Improved code generated, moving to validation...');
      
    } catch (error) {
      console.error('Error regenerating improved code:', error);
      setAutoBuildPhase('refining'); // Stay in refining if error
    }
  }, [agents, project, messages, addMessage, setCurrentSpeaker, setAutoBuildPhase]);

  const validateGeneratedCode = useCallback(async () => {
    setCurrentStep('Team reviewing code...');
    
    const codeMessages = messages.filter(m => m.type === 'code');
    const latestCode = codeMessages[codeMessages.length - 1];
    
    if (!latestCode || !project) return;
    
    try {
      // Use the new team review endpoint
      const teamReviewResponse = await fetch('/api/team-review', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: latestCode.content,
          projectName: project.name,
          projectDescription: project.description,
          projectId: project.id
        }),
      });
      
      const reviewData = await teamReviewResponse.json();
      
      if (reviewData.consensusReached) {
        setCodeValidationStatus('passed');
        setAutoBuildPhase('completed');
        setCurrentStep('All team members approved! Project complete.');
        
        // Add team approval message
        addMessage({
          agentId: 'system',
          content: `🎉 **Team Code Review Complete!**\n\n✅ **All ${reviewData.totalAgents} team members approved the code!**\n\n${reviewData.reviews.map((r: { agentName: string; role: string; feedback: string }) => `**${r.agentName} (${r.role}):** ${r.feedback}`).join('\n\n')}`,
          type: 'deliverable',
        });
      } else {
        setCodeValidationStatus('failed');
        setBugsDetected(reviewData.summary.allIssues);
        setAutoBuildPhase('refining');
        setCurrentStep(`${reviewData.approvedCount}/${reviewData.totalAgents} approved - addressing feedback...`);
        
        // Add team feedback messages for each agent
        reviewData.reviews.forEach((review: { 
          agentId: string; 
          approved: boolean; 
          role: string; 
          feedback: string; 
          issues: string[]; 
          suggestions: string[] 
        }) => {
          const status = review.approved ? '✅ APPROVED' : '❌ NEEDS CHANGES';
          addMessage({
            agentId: review.agentId,
            content: `**${status}** - Code Review from ${review.role} perspective:\n\n${review.feedback}${review.issues.length > 0 ? `\n\n**Issues Found:**\n${review.issues.map((issue: string) => `• ${issue}`).join('\n')}` : ''}${review.suggestions.length > 0 ? `\n\n**Suggestions:**\n${review.suggestions.map((suggestion: string) => `• ${suggestion}`).join('\n')}` : ''}`,
            type: 'feedback',
          });
        });
      }
      
    } catch (error) {
      console.error('Error in team code review:', error);
      setCurrentStep('Team review failed - using fallback validation...');
      
      // Fallback to original validation
      const validationResponse = await fetch('/api/validate-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: latestCode.content,
          projectDescription: project.description
        }),
      });
      
      const validationData = await validationResponse.json();
      
      if (validationData.passed) {
        setCodeValidationStatus('passed');
        setAutoBuildPhase('completed');
        setCurrentStep('Code validation passed! Project complete.');
      } else {
        setCodeValidationStatus('failed');
        setBugsDetected(validationData.bugs);
        setAutoBuildPhase('refining');
        setCurrentStep('Code issues found, requesting fixes...');
      }
    }
  }, [messages, project, setBugsDetected, setCodeValidationStatus, setAutoBuildPhase, addMessage]);

  const continueDiscussion = useCallback(async (reasoning?: string) => {
    let nextAgent;
    
    // Use intelligent agent selection for auto-build too
    try {
      const nextSpeakerResponse = await fetch('/api/next-speaker', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: messages.slice(-10),
          agents: agents.map(a => ({ id: a.id, name: a.name, role: a.role })),
          projectName: project?.name || '',
          projectDescription: project?.description || '',
          projectId: project?.id || '',
          currentPhase: autoBuildPhase,
          lastSpeakerId: messages[messages.length - 1]?.agentId
        }),
      });

      const nextSpeakerData = await nextSpeakerResponse.json();
      
      if (nextSpeakerData.selectedAgentId) {
        nextAgent = agents.find(a => a.id === nextSpeakerData.selectedAgentId) || agents[0];
        setCurrentStep(`${nextAgent.name} is ${autoBuildPhase === 'refining' ? 'addressing feedback' : 'contributing'} (${nextSpeakerData.contributionType})...`);
      } else {
        throw new Error('No agent selected');
      }
    } catch (error) {
      console.warn('Agent selection failed in auto-build, using fallback:', error);
      
      // Smart fallback based on auto-build phase and recent content
      const lastSpeakerId = messages[messages.length - 1]?.agentId;
      const recentContent = messages.slice(-3).map(m => m.content).join(' ').toLowerCase();
      
      let fallbackAgent = null;
      
      // Phase-specific agent selection
      if (autoBuildPhase === 'building' || autoBuildPhase === 'refining') {
        // Prioritize developer during building/refining
        fallbackAgent = agents.find(a => a.role === 'developer');
      } else if (autoBuildPhase === 'testing') {
        // Rotate through all agents for diverse feedback during testing
        if (recentContent.includes('design') || recentContent.includes('ui')) {
          fallbackAgent = agents.find(a => a.role === 'designer');
        } else if (recentContent.includes('business') || recentContent.includes('requirement')) {
          fallbackAgent = agents.find(a => a.role === 'product-manager');
        } else {
          fallbackAgent = agents.find(a => a.role === 'developer');
        }
      } else {
        // Planning phase: start with PM, then rotate
        fallbackAgent = agents.find(a => a.role === 'product-manager');
      }
      
      // Ensure we don't pick the same agent twice in a row
      if (fallbackAgent?.id === lastSpeakerId && agents.length > 1) {
        const otherAgents = agents.filter(a => a.id !== lastSpeakerId);
        fallbackAgent = otherAgents[0];
      }
      
      // Final fallback to round-robin
      if (!fallbackAgent || fallbackAgent.id === lastSpeakerId) {
        const currentAgentIndex = agents.findIndex(a => a.id === lastSpeakerId);
        const nextAgentIndex = (currentAgentIndex + 1) % agents.length;
        fallbackAgent = agents[nextAgentIndex];
      }
      
      nextAgent = fallbackAgent;
      setCurrentStep(`${nextAgent.name} is ${autoBuildPhase === 'refining' ? 'addressing feedback' : 'contributing'} (phase-aware fallback)...`);
    }
    
    setCurrentSpeaker(nextAgent.id);
    
    const recentMessages = messages.slice(-12).map(m => {
      // Handle user messages specially
      if (m.agentId === 'user') {
        return `User: ${m.content}`;
      }
      
      const agentName = agents.find(a => a.id === m.agentId)?.name || 'Unknown';
      return `${agentName}: ${m.content}`;
    });
    
    // Enhanced contextual prompting based on phase and role
    let contextualPrompt = reasoning || '';
    
    if (autoBuildPhase === 'refining') {
      // During refining, each agent should respond to feedback and work toward solutions
      const feedbackMessages = messages.filter(m => m.type === 'feedback').slice(-3);
      const recentFeedback = feedbackMessages.map(m => m.content).join('\n');
      
      if (nextAgent.role === 'developer') {
        contextualPrompt = `${reasoning || ''}\nTEAM FEEDBACK TO ADDRESS:\n${recentFeedback}\n\nFOCUS: As the developer, provide specific technical solutions to address the issues raised by the team. Consider implementing fixes or proposing alternative approaches.`;
      } else if (nextAgent.role === 'designer') {
        contextualPrompt = `${reasoning || ''}\nTEAM FEEDBACK TO ADDRESS:\n${recentFeedback}\n\nFOCUS: As the designer, suggest UI/UX improvements and help refine the user experience based on the feedback. Consider accessibility and visual design aspects.`;
      } else if (nextAgent.role === 'product-manager') {
        contextualPrompt = `${reasoning || ''}\nTEAM FEEDBACK TO ADDRESS:\n${recentFeedback}\n\nFOCUS: As the product manager, help prioritize the issues, clarify requirements, and guide the team toward solutions that meet user needs and business goals.`;
      }
    } else if (autoBuildPhase === 'testing') {
      contextualPrompt = `${reasoning || ''}\nFOCUS: The code is ready for review. As ${nextAgent.role}, provide your perspective on whether the implementation meets our requirements and standards.`;
    }
    
    const shouldGenerateCode = nextAgent.role === 'developer' && 
                              autoBuildPhase === 'building' && 
                              consensusReached;
    
    // Use empty memory context for auto-build to avoid API calls
    const memoryContext = { roleMemories: [], projectMemories: [] };
    
    // Get contribution context from the agent selection data
    let contributionReason = '';
    let contributionType = '';
    
    try {
      // Re-fetch to get latest contribution context
      const speakerResponse = await fetch('/api/next-speaker', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: messages.slice(-10),
          agents: agents.map(a => ({ id: a.id, name: a.name, role: a.role })),
          projectName: project?.name || '',
          projectDescription: project?.description || '',
          projectId: project?.id || '',
          currentPhase: autoBuildPhase,
          lastSpeakerId: messages[messages.length - 1]?.agentId
        }),
      });

      const speakerData = await speakerResponse.json();
      contributionReason = speakerData.reasoning || '';
      contributionType = speakerData.contributionType || '';
    } catch (error) {
      console.warn('Could not get contribution context for auto-build:', error);
    }

    const prompt = getAgentPrompt(
      nextAgent, 
      project?.name || '',
      project?.description || '', 
      recentMessages.join('\n') + '\n' + contextualPrompt, 
      shouldGenerateCode,
      memoryContext.roleMemories,
      [],
      memoryContext.projectMemories,
      contributionReason,
      contributionType,
      agents
    );
    
    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt, conversationHistory: recentMessages }),
      });
      const data = await response.json();
      
      // Apply role-playing validation to auto-build messages
      const validatedResponse = validateAndCleanResponse(data.response, nextAgent.name, agents);
      if (!validatedResponse) {
        console.error(`[Auto-build] Skipping message from ${nextAgent.name} due to validation failure`);
        return;
      }
      
      addMessage({
        agentId: nextAgent.id,
        content: validatedResponse,
        type: 'discussion',
      });

      
    } catch (error) {
      console.error('Error continuing discussion:', error);
    }
  }, [agents, messages, project, autoBuildPhase, consensusReached, addMessage, setCurrentSpeaker]);

  const startAutoBuild = useCallback(async () => {
    if (!project) return;
    
    setAutoBuildActive(true);
    setAutoBuildPhase('planning');
    setCurrentStep('Starting autonomous project build...');
    setImprovementCount(0); // Reset improvement count for new builds
    
    // Start with product manager
    const pmAgent = agents[0];
    setCurrentSpeaker(pmAgent.id);
    incrementRound();
    
    // Initialize project memory and ensure role memories are set up
    await Promise.all([
      initializeProjectMemory(project.id, project.name, project.description),
      initializeRoleMemories()
    ]);
    
    // Use empty memory context for auto-build to avoid API calls
    const memoryContext = { roleMemories: [], projectMemories: [] };
    
    const prompt = getAgentPrompt(
      pmAgent, 
      project.name,
      project.description, 
      'Starting auto-build process. Focus on understanding requirements and setting direction.', 
      false,
      memoryContext.roleMemories,
      [],
      memoryContext.projectMemories,
      '',
      '',
      agents
    );
    
    setIsRunning(true);
    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt }),
      });
      const data = await response.json();
      
      // Apply role-playing validation to auto-build start message
      const validatedResponse = validateAndCleanResponse(data.response, pmAgent.name, agents);
      if (!validatedResponse) {
        console.error(`[Auto-build Start] Skipping message from ${pmAgent.name} due to validation failure`);
        return;
      }
      
      addMessage({
        agentId: pmAgent.id,
        content: validatedResponse,
        type: 'discussion',
      });

    } catch (error) {
      console.error('Error starting auto-build:', error);
    } finally {
      setIsRunning(false);
    }
  }, [project, agents, addMessage, setCurrentSpeaker, setAutoBuildActive, setAutoBuildPhase, incrementRound]);

  const processNextStep = useCallback(async () => {
    if (!project || !isAutoBuildActive || isRunning) return;
    
    // Additional check to prevent duplicate operations
    if (operationId) {
      console.log('[Auto-build] Operation already in progress, skipping...');
      return;
    }
    
    setIsRunning(true);
    
    try {
      // Analyze consensus and determine next action
      const consensusResponse = await fetch('/api/consensus', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: messages.slice(-12).map(m => ({
            agentName: m.agentId === 'user' ? 'User' : (agents.find(a => a.id === m.agentId)?.name || 'Unknown'),
            content: m.content
          })),
          projectName: project.name,
          projectDescription: project.description,
          currentPhase: autoBuildPhase,
          improvementCount: improvementCount
        }),
      });
      
      const consensusData = await consensusResponse.json();
      
      setConsensusReached(consensusData.consensus);
      setBugsDetected(consensusData.bugs);
      
      // Update improvement count from consensus response
      if (consensusData.improvementCount !== undefined) {
        setImprovementCount(consensusData.improvementCount);
      }

      // Store consensus in memory if reached
      if (consensusData.consensus && project) {
        await storeProjectConsensus(project.id, project.name, project.description, consensusData.reasoning);
      }
      
      // Update phase if consensus suggests it
      if (consensusData.consensus && consensusData.nextPhase !== autoBuildPhase) {
        setAutoBuildPhase(consensusData.nextPhase);
        setCurrentStep(`Moving to ${consensusData.nextPhase} phase...`);
      }
      
      // Handle completion
      if (consensusData.isComplete) {
        setAutoBuildActive(false);
        setCurrentStep('Project completed successfully!');
        addMessage({
          agentId: 'system',
          content: '🎉 Auto-build completed! The team has finished the project and all code has been validated.',
          type: 'deliverable',
        });
        return;
      }
      
      // Generate code if building phase and consensus reached
      if (consensusData.shouldGenerateCode) {
        await generateCode();
        return;
      }
      
      // Regenerate improved code if refining phase and team wants fixes
      if (consensusData.shouldRegenerateCode) {
        await regenerateImprovedCode();
        return;
      }
      
      // Validate code if testing phase
      if (consensusData.shouldValidateCode) {
        await validateGeneratedCode();
        return;
      }
      
      // Continue discussion with next agent
      await continueDiscussion(consensusData.reasoning);
      
    } catch (error) {
      console.error('Error in auto-build process:', error);
      setCurrentStep('Error in auto-build process');
    } finally {
      setIsRunning(false);
    }
  }, [
    project, 
    isAutoBuildActive, 
    isRunning, 
    messages, 
    agents, 
    autoBuildPhase, 
    setConsensusReached, 
    setBugsDetected, 
    setAutoBuildPhase, 
    setAutoBuildActive, 
    addMessage, 
    generateCode, 
    validateGeneratedCode, 
    continueDiscussion,
    operationId
  ]);

  // Assign to ref for useEffect
  processNextStepRef.current = processNextStep;

  const stopAutoBuild = useCallback(() => {
    setAutoBuildActive(false);
    setIsRunning(false);
    setCurrentStep('Auto-build stopped');
    setImprovementCount(0); // Reset on stop
  }, [setAutoBuildActive]);

  return {
    isAutoBuildActive,
    autoBuildPhase,
    currentStep,
    consensusReached,
    bugsDetected,
    codeValidationStatus,
    startAutoBuild,
    stopAutoBuild,
    canStart: !!project && !isAutoBuildActive,
  };
};