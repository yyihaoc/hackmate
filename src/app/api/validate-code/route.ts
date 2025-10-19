import { NextRequest, NextResponse } from 'next/server';
import { generateAgentResponse } from '@/lib/openai';

export async function POST(request: NextRequest) {
  try {
    const { code, projectDescription } = await request.json();

    if (!code || !projectDescription) {
      return NextResponse.json(
        { error: 'Code and project description are required' },
        { status: 400 }
      );
    }

    const validationPrompt = `You are a code validator and bug detector. 

Project: ${projectDescription}
Code to validate:
${code}

Analyze this code and provide:

1. VALIDATION STATUS (answer with just "PASSED" or "FAILED"):
   - Check for syntax errors
   - Verify the code matches the project requirements
   - Ensure it's complete and functional

2. BUG DETECTION:
   - List any specific bugs, errors, or issues found
   - Include syntax errors, logic errors, missing features
   - Answer with specific descriptions or "NONE"

3. MISSING FEATURES:
   - What features are missing for the project requirements?
   - Answer with specific missing items or "NONE"

4. SUGGESTIONS:
   - How to fix the identified issues
   - What improvements are needed

Respond in this exact format:
STATUS: [PASSED/FAILED]
BUGS: [specific bugs separated by | or NONE]
MISSING: [missing features separated by | or NONE]
SUGGESTIONS: [improvement suggestions]`;

    const analysis = await generateAgentResponse(validationPrompt);

    // Parse the response
    const lines = analysis.split('\n');
    const status = lines.find(l => l.startsWith('STATUS:'))?.split(':')[1]?.trim() || 'FAILED';
    const bugsLine = lines.find(l => l.startsWith('BUGS:'))?.split(':')[1]?.trim() || '';
    const missingLine = lines.find(l => l.startsWith('MISSING:'))?.split(':')[1]?.trim() || '';
    const suggestions = lines.find(l => l.startsWith('SUGGESTIONS:'))?.split(':')[1]?.trim() || '';

    const bugs = bugsLine === 'NONE' ? [] : bugsLine.split('|').map(b => b.trim()).filter(b => b);
    const missing = missingLine === 'NONE' ? [] : missingLine.split('|').map(m => m.trim()).filter(m => m);

    const passed = status === 'PASSED' && bugs.length === 0 && missing.length === 0;

    return NextResponse.json({
      passed,
      bugs,
      missing,
      suggestions,
      needsRefining: !passed
    });

  } catch (error) {
    console.error('Code validation API error:', error);
    return NextResponse.json(
      { error: 'Failed to validate code' },
      { status: 500 }
    );
  }
}