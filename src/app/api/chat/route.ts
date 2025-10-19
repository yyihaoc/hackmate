import { NextRequest, NextResponse } from 'next/server';
import { generateFastResponse } from '@/lib/apiProvider';

export async function POST(request: NextRequest) {
  try {
    const { prompt, conversationHistory } = await request.json();

    if (!prompt) {
      return NextResponse.json(
        { error: 'Prompt is required' },
        { status: 400 }
      );
    }

    // Use ultra-fast Groq API for real-time agent conversations
    const result = await generateFastResponse(prompt, { 
      conversationHistory: conversationHistory || [],
      maxTokens: 500,
      temperature: 0.7
    });

    return NextResponse.json({ 
      response: result.response,
      provider: result.provider,
      latency: result.latency
    });
  } catch (error: any) {
    console.error('Chat API error:', error);
    
    // Provide specific error messages based on the error type
    let errorMessage = 'Failed to generate response';
    let shouldRetry = false;
    
    if (error.message?.includes('rate limit')) {
      errorMessage = 'API rate limit reached. Please try again in a moment.';
      shouldRetry = true;
    } else if (error.message?.includes('empty response')) {
      errorMessage = 'The AI service is having issues. Please try again.';
      shouldRetry = true;
    } else if (error.message?.includes('content filter')) {
      errorMessage = 'Your message was filtered. Please rephrase and try again.';
      shouldRetry = false;
    } else if (error.message?.includes('token limit')) {
      errorMessage = 'Your message is too long. Please shorten it and try again.';
      shouldRetry = false;
    }
    
    return NextResponse.json(
      { 
        error: errorMessage,
        shouldRetry,
        canRetry: shouldRetry,
        details: error.message
      },
      { status: 500 }
    );
  }
}