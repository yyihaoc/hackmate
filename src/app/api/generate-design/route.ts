import { NextRequest, NextResponse } from 'next/server';
import { genAI } from '@/lib/gemini';

interface DesignRequest {
  projectName: string;
  projectDescription: string;
  designPrompt: string;
  designType: 'color-palette' | 'mockup' | 'layout' | 'complete-design';
  context?: string;
}

interface ColorPalette {
  primary: string;
  secondary: string;
  accent: string;
  background: string;
  text: string;
  description: string;
}

interface DesignResponse {
  designType: string;
  colorPalette?: ColorPalette;
  mockupDescription?: string;
  layoutStructure?: string;
  designRationale: string;
  implementationNotes: string;
}

export async function POST(request: NextRequest) {
  try {
    const { projectName, projectDescription, designPrompt, designType, context }: DesignRequest = await request.json();

    if (!projectName || !projectDescription || !designPrompt) {
      return NextResponse.json(
        { error: 'Project name, description, and design prompt are required' },
        { status: 400 }
      );
    }

    // Generate design based on type
    let designResponse: DesignResponse;

    switch (designType) {
      case 'color-palette':
        designResponse = await generateColorPalette(projectName, projectDescription, designPrompt, context);
        break;
      case 'mockup':
        designResponse = await generateMockupDescription(projectName, projectDescription, designPrompt, context);
        break;
      case 'layout':
        designResponse = await generateLayoutStructure(projectName, projectDescription, designPrompt, context);
        break;
      case 'complete-design':
        designResponse = await generateCompleteDesign(projectName, projectDescription, designPrompt, context);
        break;
      default:
        throw new Error(`Unsupported design type: ${designType}`);
    }

    return NextResponse.json(designResponse);

  } catch (error) {
    console.error('Design generation API error:', error);
    
    // Fallback design response
    const fallbackResponse: DesignResponse = {
      designType: 'fallback',
      colorPalette: {
        primary: '#3B82F6',
        secondary: '#10B981', 
        accent: '#F59E0B',
        background: '#F8FAFC',
        text: '#1E293B',
        description: 'Modern, accessible color scheme with blue primary and green secondary'
      },
      designRationale: 'Fallback design due to API unavailability. Used modern, accessible colors with good contrast.',
      implementationNotes: 'Apply these colors using CSS custom properties or Tailwind classes.'
    };

    return NextResponse.json(fallbackResponse);
  }
}

async function generateColorPalette(projectName: string, projectDescription: string, designPrompt: string, context?: string): Promise<DesignResponse> {
  const prompt = `You are Maya, a professional UX/UI designer creating a color palette.

PROJECT: "${projectName}" - ${projectDescription}
DESIGN REQUEST: ${designPrompt}
${context ? `TEAM CONTEXT: ${context}` : ''}

Generate a cohesive color palette that reflects the project's purpose and target audience.

Consider:
- Brand personality and emotional impact
- Accessibility and contrast ratios
- Modern design trends
- User experience and readability

Respond in this exact format:
PRIMARY: [hex color] - [description]
SECONDARY: [hex color] - [description]  
ACCENT: [hex color] - [description]
BACKGROUND: [hex color] - [description]
TEXT: [hex color] - [description]
RATIONALE: [Why these colors work together and fit the project]
IMPLEMENTATION: [Specific notes for developers on how to use these colors]`;

  try {
    const result = await genAI.models.generateContent({
      model: "gemini-2.0-flash-exp",
      contents: prompt,
    });
    const response = result.text;

    // Parse the response
    const lines = response.split('\n');
    const primary = lines.find(l => l.startsWith('PRIMARY:'))?.split(' - ')[0]?.replace('PRIMARY: ', '') || '#3B82F6';
    const secondary = lines.find(l => l.startsWith('SECONDARY:'))?.split(' - ')[0]?.replace('SECONDARY: ', '') || '#10B981';
    const accent = lines.find(l => l.startsWith('ACCENT:'))?.split(' - ')[0]?.replace('ACCENT: ', '') || '#F59E0B';
    const background = lines.find(l => l.startsWith('BACKGROUND:'))?.split(' - ')[0]?.replace('BACKGROUND: ', '') || '#F8FAFC';
    const text = lines.find(l => l.startsWith('TEXT:'))?.split(' - ')[0]?.replace('TEXT: ', '') || '#1E293B';
    const rationale = lines.find(l => l.startsWith('RATIONALE:'))?.replace('RATIONALE: ', '') || 'Professional color scheme designed for optimal user experience';
    const implementation = lines.find(l => l.startsWith('IMPLEMENTATION:'))?.replace('IMPLEMENTATION: ', '') || 'Use these colors consistently throughout the application';

    const colorDescription = `Primary: ${primary}, Secondary: ${secondary}, Accent: ${accent}`;

    return {
      designType: 'color-palette',
      colorPalette: {
        primary,
        secondary,
        accent,
        background,
        text,
        description: colorDescription
      },
      designRationale: rationale,
      implementationNotes: implementation
    };
  } catch (error) {
    console.error('Error generating color palette:', error);
    throw error;
  }
}

async function generateMockupDescription(projectName: string, projectDescription: string, designPrompt: string, context?: string): Promise<DesignResponse> {
  const prompt = `You are Maya, a professional UX/UI designer creating a detailed mockup description.

PROJECT: "${projectName}" - ${projectDescription}
DESIGN REQUEST: ${designPrompt}
${context ? `TEAM CONTEXT: ${context}` : ''}

Create a detailed visual mockup description that a developer can follow to implement the design.

Include:
- Layout structure and component placement
- Visual hierarchy and spacing
- Interactive elements and their states
- Typography and content organization
- Mobile responsiveness considerations

Respond with a detailed mockup description that captures the visual design intent.`;

  try {
    const result = await genAI.models.generateContent({
      model: "gemini-2.0-flash-exp",
      contents: prompt,
    });
    const response = result.text;

    return {
      designType: 'mockup',
      mockupDescription: response,
      designRationale: 'Detailed mockup designed for optimal user experience and developer implementation',
      implementationNotes: 'Follow the mockup description to create a responsive, accessible interface'
    };
  } catch (error) {
    console.error('Error generating mockup:', error);
    throw error;
  }
}

async function generateLayoutStructure(projectName: string, projectDescription: string, designPrompt: string, context?: string): Promise<DesignResponse> {
  const prompt = `You are Maya, a professional UX/UI designer creating a layout structure.

PROJECT: "${projectName}" - ${projectDescription}
DESIGN REQUEST: ${designPrompt}
${context ? `TEAM CONTEXT: ${context}` : ''}

Design a clear layout structure that organizes content effectively.

Consider:
- Information architecture
- User flow and navigation
- Content hierarchy
- Grid systems and spacing
- Responsive breakpoints

Provide a structured layout description with specific sections and their purposes.`;

  try {
    const result = await genAI.models.generateContent({
      model: "gemini-2.0-flash-exp",
      contents: prompt,
    });
    const response = result.text;

    return {
      designType: 'layout',
      layoutStructure: response,
      designRationale: 'Layout structure designed for clear information hierarchy and optimal user flow',
      implementationNotes: 'Use CSS Grid or Flexbox to implement this layout structure with responsive breakpoints'
    };
  } catch (error) {
    console.error('Error generating layout:', error);
    throw error;
  }
}

async function generateCompleteDesign(projectName: string, projectDescription: string, designPrompt: string, context?: string): Promise<DesignResponse> {
  // Generate both color palette and mockup for complete design
  const colorPaletteResponse = await generateColorPalette(projectName, projectDescription, designPrompt, context);
  const mockupResponse = await generateMockupDescription(projectName, projectDescription, designPrompt, context);

  return {
    designType: 'complete-design',
    colorPalette: colorPaletteResponse.colorPalette,
    mockupDescription: mockupResponse.mockupDescription,
    designRationale: `Complete design system combining cohesive colors with detailed layout specifications. ${colorPaletteResponse.designRationale}`,
    implementationNotes: `${colorPaletteResponse.implementationNotes} ${mockupResponse.implementationNotes}`
  };
}