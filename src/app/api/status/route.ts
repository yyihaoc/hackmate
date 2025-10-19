import { NextRequest, NextResponse } from 'next/server';

export async function GET(request: NextRequest) {
  try {
    // Safely check API key availability without exposing them
    const hasOpenAI = !!process.env.OPENAI_API_KEY;
    const hasGroq = !!process.env.GROQ_API_KEY;
    const hasClaude = !!process.env.CLAUDE_API_KEY;

    // Basic latency estimates (these would be updated by actual API calls)
    const stats = {
      openai: {
        available: hasOpenAI,
        latency: hasOpenAI ? 1200 : 0
      },
      groq: {
        available: hasGroq,
        latency: hasGroq ? 300 : 0
      },
      claude: {
        available: hasClaude,
        latency: hasClaude ? 2000 : 0
      }
    };

    return NextResponse.json(stats);
  } catch (error) {
    console.error('API status check error:', error);
    return NextResponse.json(
      { 
        openai: { available: false, latency: 0 },
        groq: { available: false, latency: 0 },
        claude: { available: false, latency: 0 }
      },
      { status: 500 }
    );
  }
}