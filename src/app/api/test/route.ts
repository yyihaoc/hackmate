import { NextRequest, NextResponse } from 'next/server';

export async function GET() {
  return NextResponse.json({ message: 'Test API route works!' });
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    return NextResponse.json({ 
      message: 'Test POST route works!', 
      received: body 
    });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to parse JSON' }, { status: 400 });
  }
}