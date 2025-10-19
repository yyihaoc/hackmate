import { NextRequest, NextResponse } from 'next/server';
import { selectNextAgent } from '@/lib/apiProvider';
import { getAgentContext } from '@/lib/memoryService';

interface Agent {
  id: string;
  name: string;
  role: string;
}

interface Message {
  agentId: string;
  content: string;
  type: string;
}

interface NextSpeakerRequest {
  messages: Message[];
  agents: Agent[];
  projectName: string;
  projectDescription: string;
  projectId: string;
  currentPhase: string;
  lastSpeakerId?: string;
}

export async function POST(request: NextRequest) {
  try {
    const {
      messages,
      agents,
      projectName,
      projectDescription,
      projectId,
      currentPhase,
      lastSpeakerId
    }: NextSpeakerRequest = await request.json();

    if (!messages || !agents || !projectDescription) {
      return NextResponse.json(
        { error: 'Messages, agents, and project description are required' },
        { status: 400 }
      );
    }

    // Get recent conversation context (increased from 6 to 12 for better context)
    const recentMessages = messages.slice(-12);
    const conversationContext = recentMessages
      .map((m, index) => {
        const agent = agents.find(a => a.id === m.agentId);
        const previousAgent = index > 0 ? agents.find(a => a.id === recentMessages[index - 1].agentId) : null;
        
        // Add conversation flow context to help agent selection
        let flowIndicator = '';
        if (index > 0 && previousAgent && previousAgent.id !== agent?.id) {
          flowIndicator = ` [responding to ${previousAgent.name}]`;
        }
        
        return `${agent?.name || m.agentId}${flowIndicator}: ${m.content}`;
      })
      .join('\n');

    // Count recent contributions to ensure balanced participation
    const recentContributions = recentMessages.slice(-4);
    const contributionCounts = agents.reduce((acc, agent) => {
      acc[agent.id] = recentContributions.filter(m => m.agentId === agent.id).length;
      return acc;
    }, {} as Record<string, number>);

    // Analyze conversation for agent relevance
    const motivationPrompt = `You are an AI team coordination assistant analyzing a hackathon team discussion for project: "${projectName}"

Project Description: ${projectDescription}
Current Phase: ${currentPhase}

Team Members:
${agents.map(a => `- ${a.name} (${a.role}): ${a.id}`).join('\n')}

Recent Team Conversation (showing dialogue flow and responses):
${conversationContext}

Team Participation Balance (last 4 messages):
${agents.map(a => `- ${a.name}: ${contributionCounts[a.id]} contributions`).join('\n')}

🎯 ANALYZE TEAM CONVERSATION & SELECT NEXT SPEAKER

Determine which team member should speak next to mimic a natural human team conversation:

1. **PRIMARY: Content Relevance**: Whose expertise is most needed right now?
   - Product Manager: Requirements, user needs, business value, feature prioritization
   - Designer: UI/UX, user experience, accessibility, visual design, user flows
   - Developer: Technical feasibility, implementation, architecture, code issues, performance

2. **Natural Human Flow**: Who would naturally respond to the last statement in a real team?

3. **Meaningful Contribution**: Only select someone if they have something CRUCIAL to ask or add
   - Don't force participation for artificial balance
   - It's OK if someone doesn't speak for several rounds if they don't have relevant input

4. **Phase Appropriateness**: Who's most relevant for the current project phase?

5. **Anti-Hoarding**: Prevent one person from dominating (3+ consecutive messages)

Respond in this exact format:
SELECTED_AGENT: [agent_id]
AGENT_NAME: [agent_name]
MOTIVATION_SCORE: [1-10]
REASONING: [Brief explanation of why this agent should speak next]
CONTRIBUTION_TYPE: [question/insight/solution/agreement/concern/build-on-idea]
CONTEXT_FOCUS: [What aspect of the conversation they should address]`;

    // Use ultra-fast Groq API for instant agent selection
    const result = await selectNextAgent(motivationPrompt, {
      maxTokens: 300,
      temperature: 0.3
    });
    const analysisResponse = result.response;

    // Parse the AI response
    const lines = analysisResponse.split('\n');
    const selectedAgentId = lines.find(l => l.startsWith('SELECTED_AGENT:'))?.split(':')[1]?.trim() || agents[0].id;
    const motivationScore = parseInt(lines.find(l => l.startsWith('MOTIVATION_SCORE:'))?.split(':')[1]?.trim() || '5');
    const reasoning = lines.find(l => l.startsWith('REASONING:'))?.split(':')[1]?.trim() || 'Selected for natural flow';
    const contributionType = lines.find(l => l.startsWith('CONTRIBUTION_TYPE:'))?.split(':')[1]?.trim() || 'insight';
    const contextFocus = lines.find(l => l.startsWith('CONTEXT_FOCUS:'))?.split(':')[1]?.trim() || 'current discussion';

    // Validate the selected agent exists
    const selectedAgent = agents.find(a => a.id === selectedAgentId) || agents[0];

    // Detect conversation hoarding - allow natural consecutive responses but prevent domination
    const lastSixMessages = messages.slice(-9); // Look at last 9 messages
    const consecutiveMessages = [];
    
    // Count consecutive messages from the same speaker
    for (let i = lastSixMessages.length - 1; i >= 0; i--) {
      if (lastSixMessages[i].agentId === lastSpeakerId) {
        consecutiveMessages.push(lastSixMessages[i]);
      } else {
        break; // Stop when we hit a different speaker
      }
    }
    
    const consecutiveCount = consecutiveMessages.length;
    const isHoarding = consecutiveCount >= 3; // Allow up to 2 consecutive, prevent 3+
    
    console.log(`[Hoarding Detection] Last speaker: ${lastSpeakerId}, Selected: ${selectedAgentId}, Consecutive count: ${consecutiveCount}, Is hoarding: ${isHoarding}`);
    
    // Prevent conversation hoarding (3+ consecutive messages) regardless of motivation
    if (selectedAgentId === lastSpeakerId && isHoarding) {
      console.log(`[Hoarding Prevention] Preventing hoarding - ${consecutiveCount} consecutive messages from ${lastSpeakerId}`);
      
      // Find the most relevant other agent based on conversation content
      const otherAgents = agents.filter(a => a.id !== lastSpeakerId);
      
      // Simple relevance scoring based on recent mentions or expertise needed
      let fallbackAgent = otherAgents[0];
      const conversationText = lastSixMessages.map(m => m.content).join(' ').toLowerCase();
      
      // Check for role-specific keywords to pick most relevant agent
      for (const agent of otherAgents) {
        if (agent.role === 'designer' && (conversationText.includes('design') || conversationText.includes('ui') || conversationText.includes('ux'))) {
          fallbackAgent = agent;
          break;
        } else if (agent.role === 'developer' && (conversationText.includes('code') || conversationText.includes('technical') || conversationText.includes('implement'))) {
          fallbackAgent = agent;
          break;
        } else if (agent.role === 'product-manager' && (conversationText.includes('requirement') || conversationText.includes('user') || conversationText.includes('feature'))) {
          fallbackAgent = agent;
          break;
        }
      }
      
      return NextResponse.json({
        selectedAgentId: fallbackAgent.id,
        agentName: fallbackAgent.name,
        role: fallbackAgent.role,
        motivationScore: Math.max(motivationScore - 1, 4),
        reasoning: `Preventing conversation hoarding (${consecutiveCount} consecutive messages). Selecting ${fallbackAgent.role} for fresh perspective.`,
        contributionType,
        contextFocus,
        naturalFlow: false,
        hoarding_prevented: true
      });
    }
    
    // Allow natural consecutive responses when not hoarding (≤2 consecutive messages)
    if (selectedAgentId === lastSpeakerId && consecutiveCount <= 2) {
      console.log(`[Natural Flow] Allowing consecutive response - ${consecutiveCount} messages from ${selectedAgentId} (not hoarding)`);
    }

    // Skip memory context retrieval in agent selection to reduce API calls
    // Memory will be handled by the main discussion flow with caching
    console.log('[Agent Selection] Skipping memory retrieval for performance');

    return NextResponse.json({
      selectedAgentId: selectedAgent.id,
      agentName: selectedAgent.name,
      role: selectedAgent.role,
      motivationScore,
      reasoning,
      contributionType,
      contextFocus,
      naturalFlow: true,
      memoryContext: {
        hasRelevantMemories: false,
        memoryCount: 0
      }
    });

  } catch (error) {
    console.error('Next speaker selection error:', error);
    return NextResponse.json(
      { error: 'Failed to select next speaker' },
      { status: 500 }
    );
  }
}