import { NextRequest, NextResponse } from 'next/server';
import { generateAgentResponse } from '@/lib/openai';

export async function POST(request: NextRequest) {
  try {
    const { messages, projectName, projectDescription, currentPhase, improvementCount = 0 } = await request.json();

    if (!messages || !projectDescription) {
      return NextResponse.json(
        { error: 'Messages and project description are required' },
        { status: 400 }
      );
    }

    // Get recent conversation (increased from 6 to 10 for better context)
    const recentMessages = messages.slice(-10).map((msg: { agentName?: string; content: string }) => 
      `${msg.agentName || 'Unknown'}: ${msg.content}`
    ).join('\n');

    const consensusPrompt = `You are an AI consensus analyzer for a hackathon team working on: "${projectName}"

Project Description: ${projectDescription}

Current Phase: ${currentPhase}
Recent Team Conversation:
${recentMessages}

Analyze the conversation and determine:

1. CONSENSUS STATUS (answer with just "YES" or "NO"):
   - Have the team members reached agreement on the current phase?
   - Are they ready to move to the next step?
   - Look for agreement indicators like "sounds good", "let's do it", "agreed", "perfect"

2. NEXT PHASE RECOMMENDATION:
   - planning: Still discussing approach and requirements
   - building: Ready to start coding
   - testing: Code exists, needs validation
   - refining: Found bugs, needs fixes
   - completed: Project is done and bug-free

3. BUG DETECTION (if any code was discussed):
   - List any technical issues or bugs mentioned
   - Look for error reports or code problems
   - Answer with specific bug descriptions or "NONE"

4. CODE REGENERATION NEEDED (during refining phase):
   - If in refining phase, check if team wants Sam to implement fixes
   - Look for phrases like "Sam should fix", "regenerate", "implement the changes", "update the code"
   - IMPORTANT: Answer "NO" if improvementCount >= 3 (max 3 iterations to prevent loops)
   - Answer "YES" if team wants new code and improvementCount < 3, "NO" otherwise

Current improvement count: ${improvementCount}

Respond in this exact format:
CONSENSUS: [YES/NO]
NEXT_PHASE: [planning/building/testing/refining/completed]
BUGS: [specific bugs or NONE]
REGENERATE_CODE: [YES/NO]
REASONING: [brief explanation]`;

    const analysis = await generateAgentResponse(consensusPrompt);

    // Parse the response
    const lines = analysis.split('\n');
    const consensus = lines.find(l => l.startsWith('CONSENSUS:'))?.split(':')[1]?.trim() === 'YES';
    const nextPhase = lines.find(l => l.startsWith('NEXT_PHASE:'))?.split(':')[1]?.trim() || currentPhase;
    const bugsLine = lines.find(l => l.startsWith('BUGS:'))?.split(':')[1]?.trim() || 'NONE';
    const bugs = bugsLine === 'NONE' ? [] : [bugsLine];
    const regenerateCode = lines.find(l => l.startsWith('REGENERATE_CODE:'))?.split(':')[1]?.trim() === 'YES';
    const reasoning = lines.find(l => l.startsWith('REASONING:'))?.split(':')[1]?.trim() || 'Analysis completed';

    return NextResponse.json({
      consensus,
      nextPhase,
      bugs,
      reasoning,
      shouldGenerateCode: consensus && nextPhase === 'building',
      shouldRegenerateCode: consensus && currentPhase === 'refining' && regenerateCode && improvementCount < 3,
      shouldValidateCode: consensus && nextPhase === 'testing',
      isComplete: nextPhase === 'completed',
      improvementCount: regenerateCode ? improvementCount + 1 : improvementCount
    });

  } catch (error) {
    console.error('Consensus API error:', error);
    return NextResponse.json(
      { error: 'Failed to analyze consensus' },
      { status: 500 }
    );
  }
}