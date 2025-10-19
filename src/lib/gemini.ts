import { GoogleGenAI } from '@google/genai';

if (!process.env.GEMINI_API_KEY) {
  throw new Error('GEMINI_API_KEY environment variable is required');
}

export const genAI = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export async function generateDesignWithGemini(prompt: string): Promise<string> {
  try {
    const response = await genAI.models.generateContent({
      model: "gemini-2.0-flash-exp",
      contents: prompt,
    });
    
    const text = response.text;
    
    if (!text || text.trim().length === 0) {
      throw new Error('Gemini returned empty response');
    }
    
    return text;
  } catch (error) {
    console.error('Gemini API error:', error);
    throw error;
  }
}