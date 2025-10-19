import OpenAI from 'openai';

export async function generateAgentResponse(
  prompt: string,
  conversationHistory: string[] = []
): Promise<string> {
  try {
    const openai = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY,
    });

    const messages: OpenAI.Chat.Completions.ChatCompletionMessageParam[] = [
      { role: 'system', content: prompt },
      ...conversationHistory.map((msg, index) => ({
        role: (index % 2 === 0 ? 'user' : 'assistant') as 'user' | 'assistant',
        content: msg,
      })),
    ];

    const response = await openai.chat.completions.create({
      model: 'gpt-4o',
      messages,
      max_tokens: 1000, // Increased from 500 for better responses
      temperature: 0.7,
    });

    const content = response.choices[0]?.message?.content;
    const finishReason = response.choices[0]?.finish_reason;
    
    if (!content || content.trim().length === 0) {
      console.error(`[OpenAI Legacy] Empty response - finish_reason: ${finishReason}`);
      throw new Error(`OpenAI returned empty response - finish_reason: ${finishReason}`);
    }
    
    return content;
  } catch (error) {
    console.error('OpenAI API error:', error);
    throw error; // Let the calling code handle the error properly
  }
}

export async function generateCodeDeliverable(
  requirements: string,
  technology: string
): Promise<string> {
  try {
    const openai = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY,
    });

    const prompt = `You are Sam, a skilled developer creating complete, runnable modern applications for hackathon projects.

=== PROJECT REQUIREMENTS ===
${requirements}

Technology Stack: ${technology}

🚨 CRITICAL: PROVIDE COMPLETE PROJECT - NOT FILE TREES OR PLACEHOLDERS

**CHOOSE APPROPRIATE MODERN TECH STACK:**
- For React/Next.js: Include package.json, components, pages, configuration
- For Vue: Include package.json, components, routing, configuration  
- For Express/Node: Include package.json, routes, middleware, configuration
- For vanilla web: Use modern HTML5, CSS3, ES6+ JavaScript
- For static sites: Include build system and modern tooling

**MANDATORY OUTPUT FORMAT**:
## 📦 [Project Name] - Complete Modern Application

### 🚀 Quick Start
[Provide appropriate setup commands for the chosen tech stack]

### 💻 Project Structure

#### package.json (if applicable)
\`\`\`json
{
  "name": "[project-name]",
  "version": "1.0.0",
  "scripts": {
    "dev": "[development command]",
    "build": "[build command]",
    "start": "[production command]"
  },
  "dependencies": {
    // ALL REQUIRED DEPENDENCIES
  }
}
\`\`\`

#### [Main Application Files]
[Generate all necessary files with complete, working code]

### 🔧 Setup Instructions
1. \`npm install\` or \`yarn install\` (if Node.js project)
2. \`npm run dev\` or \`yarn dev\` (for development)
3. Open [appropriate URL/file] in browser

### ✨ Features Implemented
- [List actual working features]

🚨 REQUIREMENTS:
- Complete, production-ready code
- Modern best practices
- Proper project structure
- Working dependencies and scripts
- No placeholders or TODOs
- Ready to run immediately`;

    const response = await openai.chat.completions.create({
      model: 'gpt-4o', // Upgraded to GPT-4o for better code generation
      messages: [{ role: 'user', content: prompt }],
      max_tokens: 4000,
      temperature: 0.2,
    });

    const generatedCode = response.choices[0]?.message?.content || 'Unable to generate code at the moment.';
    
    // Ensure the response follows our format
    if (!generatedCode.includes('## 📦') || !generatedCode.includes('### 🚀 Quick Start')) {
      return `## 📦 Generated Application

### 🚀 Quick Start
1. Copy the code below into separate files
2. Open index.html in your browser
3. Your application is ready!

### 💻 Generated Code

${generatedCode}

### 🔧 How to Run
1. Save the HTML code as 'index.html'
2. Save any CSS code as 'style.css' 
3. Save any JavaScript code as 'script.js'
4. Open index.html in your web browser
5. Your application should be working!`;
    }
    
    return generatedCode;
  } catch (error) {
    console.error('Code generation error:', error);
    return `## ❌ Code Generation Error

I encountered an issue generating your code. Here's a basic template to get started:

### 💻 Basic HTML Template

\`\`\`html
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Your Project</title>
    <style>
        body { font-family: Arial, sans-serif; margin: 20px; }
        .container { max-width: 800px; margin: 0 auto; }
    </style>
</head>
<body>
    <div class="container">
        <h1>Your Project</h1>
        <p>Please try generating code again for a complete application.</p>
    </div>
</body>
</html>
\`\`\`

### 🔧 How to Run
1. Save as 'index.html'
2. Open in your browser
3. Try requesting code generation again for a complete application`;
  }
}