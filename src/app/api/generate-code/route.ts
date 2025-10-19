import { NextRequest, NextResponse } from 'next/server';
import { generateCode } from '@/lib/apiProvider';

interface ProjectFile {
  name: string;
  content: string;
  language: string;
}

export async function POST(request: NextRequest) {
  try {
    const { requirements, technology, projectName, projectDescription, teamContext } = await request.json();

    if (!requirements || !projectDescription) {
      return NextResponse.json(
        { error: 'Requirements and project description are required' },
        { status: 400 }
      );
    }

    // Extract team feedback for focused implementation
    const teamFeedback = extractTeamFeedback(requirements, teamContext);
    
    // Handle improvement vs initial generation
    const isImprovement = teamContext?.isImprovement || false;

    // Clean the requirements to prevent system path leakage
    const cleanRequirements = requirements.replace(/\/Users\/[^\/\s]+\/[^\s]*/g, '[user file path removed]');
    
    // Enhanced framework detection with better accuracy and logging
    const detectFramework = (discussion: string, projectDesc: string) => {
      const combinedText = (discussion + ' ' + projectDesc).toLowerCase();
      console.log(`[Framework Detection] Analyzing text: "${combinedText.substring(0, 200)}..."`);
      
      // Priority 1: Explicit framework mentions
      if (combinedText.includes('next.js') || combinedText.includes('nextjs') || combinedText.includes('next js')) {
        console.log(`[Framework Detection] ✅ Detected Next.js from explicit mention`);
        return 'nextjs';
      }
      
      if (combinedText.includes('react.js') || (combinedText.includes('react') && !combinedText.includes('create react'))) {
        console.log(`[Framework Detection] ✅ Detected React from explicit mention`);
        return 'react';
      }
      
      // Priority 2: Static/vanilla indicators
      if (combinedText.includes('html') || combinedText.includes('vanilla') || 
          combinedText.includes('static') || combinedText.includes('simple webpage') ||
          combinedText.includes('landing page') && !combinedText.includes('react') && !combinedText.includes('next')) {
        console.log(`[Framework Detection] ✅ Detected Vanilla from static indicators`);
        return 'vanilla';
      }
      
      // Priority 3: Project type inference
      if (combinedText.includes('dashboard') || combinedText.includes('admin') || 
          combinedText.includes('complex') || combinedText.includes('application') ||
          combinedText.includes('interactive')) {
        console.log(`[Framework Detection] ✅ Detected React from project complexity`);
        return 'react';
      }
      
      // Priority 4: Default to vanilla for simpler, more reliable generation
      console.log(`[Framework Detection] ⚠️ No clear framework detected, defaulting to vanilla HTML`);
      return 'vanilla';
    };
    
    const framework = detectFramework(cleanRequirements + ' ' + teamFeedback.technicalNotes, projectDescription);
    
    console.log(`[Code Generation] Starting generation for project: "${projectName}"`);
    console.log(`[Code Generation] Framework: ${framework}`);
    console.log(`[Code Generation] Is improvement: ${isImprovement}`);
    console.log(`[Code Generation] Requirements length: ${cleanRequirements.length} chars`);
    
    const fullRequirements = `You are a senior developer creating a SIMPLE, WORKING project.

PROJECT: "${projectName || 'Unnamed Project'}"
DESCRIPTION: ${projectDescription}
FRAMEWORK DETECTED: ${framework.toUpperCase()}

${isImprovement ? `TASK: Improve existing code based on feedback
EXISTING CODE: ${teamContext.existingCode}
FEEDBACK: ${teamContext.feedbackMessages?.join(' | ') || 'General improvements needed'}
` : `TASK: Create a SIMPLE, COMPLETE ${framework} project`}

TEAM REQUIREMENTS:
${teamFeedback.productRequirements}
${teamFeedback.designDecisions}
${teamFeedback.technicalNotes}

DISCUSSION CONTEXT: ${cleanRequirements}

🎯 SIMPLICITY RULES:
- Keep it SIMPLE: Prefer 2-5 files over complex nested structures
- Make it COMPLETE: Include ALL necessary files to run the project
- Make it WORKING: Generate actual runnable code, not fragments
- Avoid deep nesting unless specifically requested

CRITICAL FORMAT REQUIREMENTS:
1. Use exactly this structure: #### filename.ext
2. Immediately follow with: \`\`\`language
3. Add complete production-ready code
4. End with: \`\`\`
5. NO extra text between #### and \`\`\`

CREATE A SIMPLE, COMPLETE ${framework.toUpperCase()} PROJECT:

${framework === 'nextjs' ? `
FOR NEXT.JS: Generate these files in EXACT ORDER (functional code FIRST):

#### pages/index.js
\`\`\`jsx
// REQUIRED: Create a COMPLETE Next.js page based on requirements
// Include ALL functionality in this single page
// Make it immediately runnable and functional
// This is the MOST IMPORTANT file - spend most effort here!
\`\`\`

#### styles/globals.css
\`\`\`css
/* REQUIRED: Add complete, working styles */
/* Make the page look good and responsive */
/* Include all visual styling needed */
\`\`\`

#### package.json
\`\`\`json
{
  "name": "${(projectName || 'project').toLowerCase().replace(/\s+/g, '-')}",
  "version": "0.1.0",
  "private": true,
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start"
  },
  "dependencies": {
    "next": "14.0.0",
    "react": "^18.0.0",
    "react-dom": "^18.0.0"
  }
}
\`\`\`
` : framework === 'react' ? `
FOR REACT: Generate these files in EXACT ORDER (functional code FIRST):

IMPORTANT: This is for LiveCodes preview, so NO index.html needed - LiveCodes will handle the HTML structure automatically.

#### App.jsx
\`\`\`jsx
import React, { useState } from 'react';
import ReactDOM from 'react-dom';

// REQUIRED: Create a COMPLETE React application based on requirements
// Include ALL components and functionality here
// Use functional components with hooks and proper imports
// Make it immediately usable and interactive
// This is the MOST IMPORTANT file - spend most effort here!

function App() {
  const [count, setCount] = useState(0);

  return (
    <div style={{
      fontFamily: 'system-ui, -apple-system, sans-serif',
      padding: '2rem',
      textAlign: 'center',
      maxWidth: '800px',
      margin: '0 auto',
      lineHeight: '1.6'
    }}>
      <h1 style={{ 
        color: '#2563eb', 
        marginBottom: '2rem',
        fontSize: '2.5rem'
      }}>
        Welcome to Your React App! 🎉
      </h1>
      
      <div style={{
        background: '#f8fafc',
        padding: '2rem',
        borderRadius: '12px',
        marginBottom: '2rem',
        border: '2px solid #e2e8f0'
      }}>
        <h2 style={{ color: '#1e293b', marginBottom: '1rem' }}>
          Interactive Counter
        </h2>
        <p style={{ 
          fontSize: '3rem', 
          margin: '1rem 0',
          color: '#059669',
          fontWeight: 'bold'
        }}>
          {count}
        </p>
        <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center' }}>
          <button 
            onClick={() => setCount(count - 1)}
            style={{
              padding: '0.75rem 1.5rem',
              fontSize: '1rem',
              borderRadius: '8px',
              border: 'none',
              background: '#dc2626',
              color: 'white',
              cursor: 'pointer',
              fontWeight: '600'
            }}
          >
            Decrease
          </button>
          <button 
            onClick={() => setCount(0)}
            style={{
              padding: '0.75rem 1.5rem',
              fontSize: '1rem',
              borderRadius: '8px',
              border: '2px solid #6b7280',
              background: 'white',
              color: '#374151',
              cursor: 'pointer',
              fontWeight: '600'
            }}
          >
            Reset
          </button>
          <button 
            onClick={() => setCount(count + 1)}
            style={{
              padding: '0.75rem 1.5rem',
              fontSize: '1rem',
              borderRadius: '8px',
              border: 'none',
              background: '#16a34a',
              color: 'white',
              cursor: 'pointer',
              fontWeight: '600'
            }}
          >
            Increase
          </button>
        </div>
      </div>

      <div style={{
        background: '#fef3c7',
        padding: '1.5rem',
        borderRadius: '8px',
        border: '1px solid #f59e0b'
      }}>
        <h3 style={{ color: '#92400e', margin: '0 0 0.5rem 0' }}>
          🚀 Ready to Build Something Amazing?
        </h3>
        <p style={{ color: '#78350f', margin: 0 }}>
          This is your starting point! Replace this content with your actual application based on the requirements.
        </p>
      </div>
      
      {/* REPLACE THE ABOVE WITH YOUR ACTUAL APPLICATION CONTENT */}
    </div>
  );
}

// Render the app (React 17 style for LiveCodes compatibility)
ReactDOM.render(<App />, document.getElementById('root'));

export default App;
\`\`\`

#### App.css
\`\`\`css
/* REQUIRED: Add complete, modern styling */
/* Make it responsive and visually appealing */
/* Include all necessary styles for the app */

/* Global styles for better defaults */
* {
  box-sizing: border-box;
}

body {
  margin: 0;
  font-family: system-ui, -apple-system, sans-serif;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  min-height: 100vh;
}

#root {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
}

/* Utility classes for the app */
.text-center { text-align: center; }
.font-bold { font-weight: bold; }
.mb-4 { margin-bottom: 1rem; }
.p-4 { padding: 1rem; }

/* Custom button hover effects */
button:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(0,0,0,0.15);
  transition: all 0.2s ease;
}

button:active {
  transform: translateY(0);
}

/* Add any additional custom styles here */
\`\`\`
` : `
FOR VANILLA WEB: Generate these files in EXACT ORDER (functional code FIRST):

#### index.html
\`\`\`html
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${projectName || 'Web App'}</title>
    <link rel="stylesheet" href="styles.css">
</head>
<body>
    <!-- REQUIRED: Create COMPLETE HTML based on requirements -->
    <!-- Include ALL necessary elements and content -->
    <!-- Make it functional and interactive -->
    <!-- This is the MOST IMPORTANT file - spend most effort here! -->
    
    <script src="script.js"></script>
</body>
</html>
\`\`\`

#### styles.css
\`\`\`css
/* REQUIRED: Add complete, modern CSS styling */
/* Make it responsive and visually appealing */
/* Include all necessary styles */
\`\`\`

#### script.js
\`\`\`javascript
// REQUIRED: Add complete JavaScript functionality
// Make the page interactive and responsive
// Include all required features
\`\`\`
`}

🎯 FINAL REQUIREMENTS:
- Generate COMPLETE, working code (not fragments)
- Use SIMPLE file structures (2-5 files maximum)
- Include ALL necessary files to make it run
- NO deep nesting (app/components/nested/file.js) unless specifically requested
- NO placeholders, brackets, or "TODO" comments
- Make it immediately runnable and functional

Write actual implementation code that works out of the box!`;

    // Use high-quality Claude API for superior code generation with increased tokens
    console.log(`[Code Generation] Calling API with ${fullRequirements.length} char prompt...`);
    const result = await generateCode(fullRequirements, {
      maxTokens: 6000, // Increased from 4000 to reduce truncation and ensure complete files
      temperature: 0.2,
      technology: technology || 'web technologies'
    });
    const generatedContent = result.response;
    
    console.log(`[Code Generation] API response received: ${generatedContent.length} chars from ${result.provider}`);
    console.log(`[Code Generation] Latency: ${result.latency}ms`);
    
    // Parse the generated content to extract files
    let files = parseGeneratedFiles(generatedContent);
    
    // ENHANCED VALIDATION: Check for missing import dependencies and auto-generate if needed
    let autoGeneratedFiles: string[] = [];
    if (files.length > 0) {
      const { missingFiles } = analyzeImportDependencies(files);
      
      if (missingFiles.length > 0) {
        console.log(`[VALIDATION] Auto-generating ${missingFiles.length} missing files:`, missingFiles);
        const generatedFiles = generateMissingFiles(missingFiles, files);
        files = [...files, ...generatedFiles];
        autoGeneratedFiles = missingFiles;
        
        console.log(`[VALIDATION] ✅ Enhanced file set with auto-generated dependencies`);
        console.log(`[VALIDATION] Final file count: ${files.length} (${generatedFiles.length} auto-generated)`);
      }
    }
    
    // VALIDATION: Ensure functional files were generated (not just config files)
    if (files.length > 0 && !hasRequiredFunctionalFiles(files, framework)) {
      console.error('[VALIDATION] Generated files missing functional code - only config/package files found');
      console.error('[VALIDATION] Files generated:', files.map(f => f.name).join(', '));
      
      return NextResponse.json({
        error: 'Generated code is incomplete - missing functional files. Only configuration files were generated.',
        files: [], // Don't return incomplete projects
        debugInfo: {
          generatedFiles: files.map(f => f.name),
          expectedFiles: getExpectedFunctionalFiles(framework),
          suggestion: 'Try regenerating with more specific requirements about the main functionality needed.'
        }
      }, { status: 422 }); // 422 Unprocessable Entity
    }
    
    // If parsing failed, try to automatically reformat the content
    if (files.length === 0) {
      console.log('[Code Parser] Attempting automatic reformatting...');
      const reformattedContent = attemptAutoReformat(generatedContent);
      
      if (reformattedContent !== generatedContent) {
        console.log('[Code Parser] Content was reformatted, trying to parse again...');
        files = parseGeneratedFiles(reformattedContent);
      }
    }
    
    // If still no files found, try emergency extraction before falling back
    if (files.length === 0) {
      console.error('[Code Parser] PARSING FAILED - attempting emergency extraction');
      
      // Emergency extraction: try to find any code blocks and create pseudo-files
      const emergencyFiles = attemptEmergencyExtraction(generatedContent);
      
      if (emergencyFiles.length > 0) {
        console.log(`[Code Parser] ✅ Emergency extraction found ${emergencyFiles.length} files`);
        return NextResponse.json({ 
          files: emergencyFiles,
          projectName: projectName || 'Generated Project',
          setupInstructions: 'Emergency extraction - files may need manual verification',
          isRunnable: true,
          technology: technology || 'web technologies',
          provider: result.provider,
          latency: result.latency,
          parseWarning: 'Used emergency extraction due to formatting issues'
        });
      }
      
      console.error('[Code Parser] ❌ ALL PARSING METHODS FAILED - falling back to legacy format');
      console.error('[Code Parser] This indicates the AI completely ignored formatting instructions');
      console.error('[Code Parser] Raw content will be displayed as single block');
      
      return NextResponse.json({ 
        code: generatedContent,
        isRunnable: true,
        technology: technology || 'web technologies',
        provider: result.provider,
        latency: result.latency,
        parseError: 'Complete parsing failure - AI did not follow required format. Consider regenerating with clearer instructions.',
        debugInfo: {
          contentLength: generatedContent.length,
          hasCodeBlocks: generatedContent.includes('```'),
          hasHeaders: generatedContent.includes('####') || generatedContent.includes('###'),
          contentPreview: generatedContent.substring(0, 200)
        }
      });
    }
    
    // Return structured format
    return NextResponse.json({ 
      files,
      projectName: projectName || 'Generated Project',
      setupInstructions: extractSetupInstructions(generatedContent),
      isRunnable: true,
      technology: technology || 'web technologies',
      provider: result.provider,
      latency: result.latency,
      autoGeneratedFiles: autoGeneratedFiles.length > 0 ? autoGeneratedFiles : undefined,
      completionInfo: autoGeneratedFiles.length > 0 ? {
        autoGenerated: autoGeneratedFiles.length,
        aiGenerated: files.length - autoGeneratedFiles.length,
        message: `Auto-generated ${autoGeneratedFiles.length} missing files: ${autoGeneratedFiles.join(', ')}`
      } : undefined
    });
  } catch (error) {
    console.error('Code generation API error:', error);
    return NextResponse.json(
      { error: 'Failed to generate code' },
      { status: 500 }
    );
  }
}

// Emergency extraction function - tries to salvage any code blocks
function attemptEmergencyExtraction(content: string): ProjectFile[] {
  console.log('[Emergency Extractor] Attempting to extract any usable code blocks...');
  const files: ProjectFile[] = [];
  
  // Find all code blocks, regardless of context
  const allCodeBlocks = content.match(/```(\w+)?\n([\s\S]*?)```/g);
  
  if (!allCodeBlocks) {
    console.log('[Emergency Extractor] No code blocks found at all');
    return files;
  }
  
  console.log(`[Emergency Extractor] Found ${allCodeBlocks.length} code blocks`);
  
  // Try to identify content types and create reasonable file names
  allCodeBlocks.forEach((block, index) => {
    const match = block.match(/```(\w+)?\n([\s\S]*?)```/);
    if (!match) return;
    
    const language = (match[1] || '').toLowerCase();
    const code = match[2].trim();
    
    if (!code || code.length < 20) return; // Skip very short blocks
    
    // Try to infer file type and create a reasonable filename
    let fileName = `file${index + 1}`;
    let detectedLang = language;
    
    if (language === 'html' || code.includes('<!DOCTYPE') || code.includes('<html')) {
      fileName = 'index.html';
      detectedLang = 'html';
    } else if (language === 'css' || code.includes('body {') || code.includes('@media')) {
      fileName = index === 0 ? 'styles.css' : `style${index + 1}.css`;
      detectedLang = 'css';
    } else if (language === 'javascript' || language === 'js' || code.includes('function') || code.includes('addEventListener')) {
      fileName = index === 0 ? 'script.js' : `script${index + 1}.js`;
      detectedLang = 'javascript';
    } else if (language === 'json' || code.startsWith('{')) {
      fileName = `data${index + 1}.json`;
      detectedLang = 'json';
    } else {
      fileName = `file${index + 1}.${language || 'txt'}`;
      detectedLang = language || 'text';
    }
    
    // Avoid duplicates
    const existingNames = files.map(f => f.name);
    let finalName = fileName;
    let counter = 1;
    while (existingNames.includes(finalName)) {
      const parts = fileName.split('.');
      const ext = parts.pop();
      const base = parts.join('.');
      finalName = `${base}_${counter}.${ext}`;
      counter++;
    }
    
    files.push({
      name: finalName,
      content: code,
      language: detectedLang
    });
    
    console.log(`[Emergency Extractor] Created file: ${finalName} (${detectedLang}, ${code.length} chars)`);
  });
  
  console.log(`[Emergency Extractor] Successfully extracted ${files.length} files`);
  return files;
}

// Helper function to infer language from file extension
function inferLanguageFromExtension(fileName: string): string {
  const extension = fileName.split('.').pop()?.toLowerCase();
  const languageMap: { [key: string]: string } = {
    'html': 'html',
    'htm': 'html',
    'css': 'css',
    'js': 'javascript',
    'mjs': 'javascript',
    'jsx': 'javascript',
    'ts': 'typescript',
    'tsx': 'typescript',
    'json': 'json',
    'py': 'python',
    'php': 'php',
    'md': 'markdown',
    'txt': 'text'
  };
  return languageMap[extension || ''] || 'text';
}

// Helper function to parse generated content into structured files
function parseGeneratedFiles(content: string): ProjectFile[] {
  const files: ProjectFile[] = [];
  
  console.log('[Code Parser] Starting file parsing...');
  console.log('[Code Parser] Content length:', content.length);
  console.log('[Code Parser] Content preview:', content.substring(0, 200) + '...');
  
  // Primary pattern: #### filename\n```language\ncontent```
  const primaryPattern = /####\s+([^\n]+)\n```(\w+)\n([\s\S]*?)```/g;
  
  // Backup patterns for common variations
  const backupPatterns = [
    // Pattern with extra whitespace
    /####\s+([^\n]+)\s*\n\s*```(\w+)\s*\n([\s\S]*?)```/g,
    // Pattern without language specifier
    /####\s+([^\n]+)\n```\n([\s\S]*?)```/g,
    // Pattern with different heading levels (### instead of ####)
    /###\s+([^\n]+)\n```(\w+)\n([\s\S]*?)```/g,
    // Pattern with colon after filename (#### file.html:)
    /####\s+([^\n:]+):\s*\n```(\w+)\n([\s\S]*?)```/g,
    // Pattern with bold filename (**filename**)
    /\*\*([^\*\n]+\.(html|css|js|json))\*\*\s*\n```(\w+)?\n([\s\S]*?)```/g,
    // Pattern with file: prefix (File: filename)
    /(?:File:|Filename:)\s*([^\n]+)\n```(\w+)?\n([\s\S]*?)```/g,
    // Pattern with markdown-style code blocks but different header format
    /#{2,6}\s*([^\n]+\.(html|css|js|json))\s*\n```(\w+)?\n([\s\S]*?)```/g,
  ];
  
  // Try primary pattern first
  let match;
  console.log('[Code Parser] Trying primary pattern...');
  
  while ((match = primaryPattern.exec(content)) !== null) {
    const fileName = match[1].trim();
    const language = match[2] || 'text';
    const fileContent = match[3].trim();
    
    console.log(`[Code Parser] Found file: ${fileName} (${language}, ${fileContent.length} chars)`);
    
    // Skip empty files or placeholder content
    if (isValidFileContent(fileContent)) {
      files.push({
        name: fileName,
        content: fileContent,
        language: language.toLowerCase()
      });
      console.log(`[Code Parser] Added file: ${fileName}`);
    } else {
      console.log(`[Code Parser] Skipped invalid file: ${fileName}`);
    }
  }
  
  // If no files found with primary pattern, try backup patterns
  if (files.length === 0) {
    console.log('[Code Parser] Primary pattern failed, trying backup patterns...');
    
    const patternNames = [
      'whitespace-tolerant', 
      'no-language', 
      'triple-hash', 
      'colon-suffix', 
      'bold-filename', 
      'file-prefix', 
      'any-markdown-header'
    ];
    
    for (let i = 0; i < backupPatterns.length; i++) {
      const pattern = backupPatterns[i];
      const patternName = patternNames[i] || `pattern-${i}`;
      
      console.log(`[Code Parser] Trying ${patternName} pattern...`);
      pattern.lastIndex = 0; // Reset regex
      
      while ((match = pattern.exec(content)) !== null) {
        let fileName = match[1].trim();
        let language = 'text';
        let fileContent = '';
        
        // Handle different match group structures for different patterns
        if (i === 4) { // bold-filename pattern: **file.ext**
          language = match[3] || inferLanguageFromExtension(fileName);
          fileContent = match[4];
        } else if (i === 5) { // file-prefix pattern: File: filename
          language = match[2] || inferLanguageFromExtension(fileName);
          fileContent = match[3];
        } else if (i === 6) { // any-markdown-header pattern
          language = match[3] || inferLanguageFromExtension(fileName);
          fileContent = match[4];
        } else {
          // Standard 3-group pattern
          language = match[2] || inferLanguageFromExtension(fileName);
          fileContent = (match[3] || match[2]).trim();
        }
        
        if (!fileContent && match[match.length - 1]) {
          fileContent = match[match.length - 1];
        }
        
        fileContent = fileContent.trim();
        console.log(`[Code Parser] Backup found: ${fileName} (${language}, ${fileContent.length} chars)`);
        
        if (isValidFileContent(fileContent)) {
          files.push({
            name: fileName,
            content: fileContent,
            language: language.toLowerCase()
          });
          console.log(`[Code Parser] Added backup file: ${fileName}`);
        }
      }
      
      if (files.length > 0) {
        console.log(`[Code Parser] Success with ${patternName} pattern!`);
        break;
      }
    }
  }
  
  console.log(`[Code Parser] Final result: ${files.length} files parsed`);
  if (files.length === 0) {
    console.error('[Code Parser] ❌ PARSING COMPLETELY FAILED - NO FILES EXTRACTED');
    console.error('[Code Parser] This means the AI did not follow the required format at all');
    
    // Detailed debugging information
    console.error('[Code Parser] Content analysis:');
    console.error(`  - Total length: ${content.length} characters`);
    console.error(`  - Contains "####": ${content.includes('####')}`);
    console.error(`  - Contains "###": ${content.includes('###')}`);
    console.error(`  - Contains "**": ${content.includes('**')}`);
    console.error(`  - Contains "\`\`\`": ${content.includes('```')}`);
    console.error(`  - Contains "index.html": ${content.includes('index.html')}`);
    console.error(`  - Contains "style.css": ${content.includes('style.css') || content.includes('styles.css')}`);
    console.error(`  - Contains "script.js": ${content.includes('script.js')}`);
    
    // Show first few lines to understand structure
    const lines = content.split('\n').slice(0, 10);
    console.error('[Code Parser] First 10 lines of content:');
    lines.forEach((line, i) => console.error(`  ${i + 1}: ${line}`));
    
    // Look for any code blocks at all
    const codeBlocks = content.match(/```[\s\S]*?```/g);
    if (codeBlocks) {
      console.error(`[Code Parser] Found ${codeBlocks.length} code blocks total, but could not parse them`);
      codeBlocks.slice(0, 3).forEach((block, i) => {
        console.error(`[Code Parser] Code block ${i + 1} preview:`, block.substring(0, 100) + '...');
      });
    } else {
      console.error('[Code Parser] No code blocks found at all!');
    }
    
    // Look for file-like headers
    const possibleHeaders = content.match(/^[#*].*\.(html|css|js|json|ts|tsx|jsx|py|php).*$/gm);
    if (possibleHeaders) {
      console.error(`[Code Parser] Found ${possibleHeaders.length} possible file headers:`);
      possibleHeaders.forEach(header => console.error(`  - "${header}"`));
    } else {
      console.error('[Code Parser] No file headers found at all!');
    }
  }
  
  return files;
}

// Helper function to analyze import statements and find missing dependencies
function analyzeImportDependencies(files: ProjectFile[]): { 
  missingFiles: string[], 
  importMap: Record<string, string[]> 
} {
  const importMap: Record<string, string[]> = {};
  const allFileNames = new Set(files.map(f => f.name.toLowerCase()));
  const missingFiles: string[] = [];
  
  console.log('[IMPORT ANALYSIS] Analyzing import dependencies...');
  
  files.forEach(file => {
    if (!file.name.match(/\.(jsx?|tsx?)$/i)) return;
    
    const imports: string[] = [];
    const content = file.content;
    
    // Match various import patterns
    const importPatterns = [
      /import\s+.*from\s+['"](\.[^'"]+)['"]/g,  // import ... from './file'
      /import\s+['"](\.[^'"]+)['"]/g,          // import './file'
      /require\(['"](\.[^'"]+)['"]\)/g         // require('./file')
    ];
    
    importPatterns.forEach(pattern => {
      let match;
      while ((match = pattern.exec(content)) !== null) {
        const importPath = match[1];
        imports.push(importPath);
        
        // Convert import path to actual filename
        const possibleFiles = [
          importPath,
          importPath + '.js',
          importPath + '.jsx',
          importPath + '.ts',
          importPath + '.tsx',
          importPath + '.css',
          importPath + '/index.js',
          importPath + '/index.jsx'
        ].map(path => path.replace(/^\.\//, '').toLowerCase());
        
        const existingFile = possibleFiles.find(possible => allFileNames.has(possible));
        if (!existingFile) {
          const primaryExpected = importPath.endsWith('.css') ? 
            importPath.replace(/^\.\//, '') : 
            importPath.replace(/^\.\//, '') + '.jsx';
          
          if (!missingFiles.includes(primaryExpected)) {
            missingFiles.push(primaryExpected);
          }
        }
      }
    });
    
    if (imports.length > 0) {
      importMap[file.name] = imports;
      console.log(`[IMPORT ANALYSIS] ${file.name} imports:`, imports);
    }
  });
  
  if (missingFiles.length > 0) {
    console.warn('[IMPORT ANALYSIS] Missing files detected:', missingFiles);
  } else {
    console.log('[IMPORT ANALYSIS] ✅ All imports resolved');
  }
  
  return { missingFiles, importMap };
}

// Helper function to auto-generate missing files based on imports
function generateMissingFiles(missingFiles: string[], _existingFiles: ProjectFile[]): ProjectFile[] {
  const generatedFiles: ProjectFile[] = [];
  
  console.log('[AUTO-GENERATION] Creating missing files:', missingFiles);
  
  missingFiles.forEach(fileName => {
    const lowerName = fileName.toLowerCase();
    
    if (lowerName.endsWith('.css')) {
      // Generate basic CSS file
      const content = `/* Auto-generated CSS file */
/* Add your custom styles here */

* {
  box-sizing: border-box;
}

body {
  margin: 0;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', sans-serif;
  line-height: 1.6;
  color: #333;
}

.container {
  max-width: 1200px;
  margin: 0 auto;
  padding: 1rem;
}

.btn {
  padding: 0.5rem 1rem;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  font-size: 1rem;
  transition: all 0.2s ease;
}

.btn-primary {
  background-color: #007bff;
  color: white;
}

.btn-primary:hover {
  background-color: #0056b3;
}
`;
      
      generatedFiles.push({
        name: fileName,
        content: content,
        language: 'css'
      });
      
    } else if (lowerName.endsWith('.jsx') || lowerName.endsWith('.js')) {
      // Generate basic React component
      const componentName = fileName.replace(/\.(jsx?|tsx?)$/, '').replace(/[^a-zA-Z0-9]/g, '');
      const capitalizedName = componentName.charAt(0).toUpperCase() + componentName.slice(1);
      
      const content = `import React from 'react';

// Auto-generated component - customize as needed
export default function ${capitalizedName}() {
  return (
    <div>
      <h2>${capitalizedName} Component</h2>
      <p>This component was auto-generated. Replace this with your actual implementation.</p>
    </div>
  );
}
`;
      
      generatedFiles.push({
        name: fileName,
        content: content,
        language: 'javascript'
      });
    }
  });
  
  console.log(`[AUTO-GENERATION] Generated ${generatedFiles.length} missing files`);
  return generatedFiles;
}

// Helper function to validate that functional files were generated (not just config)
function hasRequiredFunctionalFiles(files: ProjectFile[], framework: string): boolean {
  const fileNames = files.map(f => f.name.toLowerCase());
  
  console.log(`[VALIDATION] Checking ${files.length} files for framework '${framework}'`);
  console.log(`[VALIDATION] File names:`, fileNames);
  
  // First check: Reject if ONLY package.json (critical fix)
  if (files.length === 1 && fileNames[0] === 'package.json') {
    console.error('[VALIDATION] ❌ CRITICAL: Only package.json generated - this is incomplete!');
    return false;
  }
  
  // Enhanced validation: Check for missing import dependencies
  const { missingFiles } = analyzeImportDependencies(files);
  if (missingFiles.length > 0) {
    console.warn(`[VALIDATION] ⚠️ Import dependencies missing: ${missingFiles.join(', ')}`);
    // Don't fail validation here - we'll auto-generate the missing files
  }
  
  // Second check: Reject if only config files
  const configFiles = ['package.json', 'package-lock.json', 'yarn.lock', 'tsconfig.json', '.gitignore', 'readme.md'];
  const nonConfigFiles = fileNames.filter(name => !configFiles.some(config => name.includes(config)));
  
  if (nonConfigFiles.length === 0) {
    console.error('[VALIDATION] ❌ CRITICAL: Only configuration files generated, no functional code!');
    console.error('[VALIDATION] Config files found:', fileNames);
    return false;
  }
  
  console.log(`[VALIDATION] Non-config files found:`, nonConfigFiles);
  
  // Third check: Framework-specific functional file requirements
  let hasFrameworkFiles = false;
  
  switch (framework) {
    case 'nextjs':
      // Must have at least pages/index.js or app/ structure
      hasFrameworkFiles = fileNames.some(name => 
        name.includes('pages/index.') || 
        name.includes('app/page.') ||
        name.includes('index.js') || 
        name.includes('index.tsx') ||
        name.includes('app.js') || 
        name.includes('app.jsx')
      );
      console.log(`[VALIDATION] Next.js check: ${hasFrameworkFiles}`);
      break;
      
    case 'react':
      // Must have App.jsx, App.js, or index.js (NO index.html for LiveCodes)
      hasFrameworkFiles = fileNames.some(name => 
        name.includes('app.jsx') || 
        name.includes('app.js') || 
        name.includes('index.js') ||
        name.includes('main.jsx') ||
        name.endsWith('app.tsx')
      );
      
      // For React, we specifically DON'T want index.html (LiveCodes provides it)
      const hasUnwantedHtml = fileNames.some(name => name.includes('index.html'));
      if (hasUnwantedHtml) {
        console.warn(`[VALIDATION] React project contains index.html - this may cause LiveCodes import issues`);
      }
      
      console.log(`[VALIDATION] React check: ${hasFrameworkFiles} (has unwanted HTML: ${hasUnwantedHtml})`);
      break;
      
    case 'vanilla':
    default:
      // Must have index.html
      hasFrameworkFiles = fileNames.some(name => name.includes('index.html'));
      console.log(`[VALIDATION] Vanilla check: ${hasFrameworkFiles}`);
      break;
  }
  
  const result = hasFrameworkFiles && nonConfigFiles.length > 0;
  console.log(`[VALIDATION] Final result: ${result} (framework: ${hasFrameworkFiles}, non-config: ${nonConfigFiles.length > 0})`);
  
  return result;
}

// Helper function to get expected functional files for error messaging
function getExpectedFunctionalFiles(framework: string): string[] {
  switch (framework) {
    case 'nextjs':
      return ['pages/index.js', 'styles/globals.css'];
    case 'react':
      return ['App.jsx', 'App.css', 'index.html'];
    case 'vanilla':
    default:
      return ['index.html', 'styles.css', 'script.js'];
  }
}

// Helper function to validate file content
function isValidFileContent(content: string): boolean {
  if (!content || content.length < 20) {
    return false;
  }
  
  // Check for placeholder content
  const placeholders = [
    '[COMPLETE', 'TODO', 'PLACEHOLDER', 
    'ADD ALL NECESSARY', 'ADD ALL JAVASCRIPT',
    'NO PLACEHOLDERS', 'ACTUAL STYLES FOR ALL'
  ];
  
  for (const placeholder of placeholders) {
    if (content.includes(placeholder)) {
      return false;
    }
  }
  
  return true;
}

// Helper function to attempt automatic reformatting of content
function attemptAutoReformat(content: string): string {
  console.log('[Auto Reformatter] Attempting to fix common formatting issues...');
  
  let reformatted = content;
  let changes = 0;
  
  // Fix 1: Convert ### headers to #### headers for files
  const headerFix = reformatted.replace(/^### ([^\n]+\.(?:html|css|js|json|ts|tsx|jsx|py|php))/gm, '#### $1');
  if (headerFix !== reformatted) {
    console.log('[Auto Reformatter] Fixed ### headers to #### headers');
    reformatted = headerFix;
    changes++;
  }
  
  // Fix 2: Convert ## headers to #### headers for files
  const doubleHeaderFix = reformatted.replace(/^## ([^\n]+\.(?:html|css|js|json|ts|tsx|jsx|py|php))/gm, '#### $1');
  if (doubleHeaderFix !== reformatted) {
    console.log('[Auto Reformatter] Fixed ## headers to #### headers');
    reformatted = doubleHeaderFix;
    changes++;
  }
  
  // Fix 3: Add missing language specifiers
  const languageFix = reformatted.replace(/#### ([^\n]*\.(html|css|js|json|ts|tsx|jsx|py|php))\n```\n/g, (match, filename, ext) => {
    const lang = inferLanguageFromExtension(filename);
    console.log(`[Auto Reformatter] Added ${lang} language specifier for ${filename}`);
    changes++;
    return `#### ${filename}\n\`\`\`${lang}\n`;
  });
  reformatted = languageFix;
  
  // Fix 4: Ensure proper spacing around code blocks
  const spacingFix = reformatted.replace(/####\s+([^\n]+)\s*```(\w+)/g, '#### $1\n```$2');
  if (spacingFix !== reformatted) {
    console.log('[Auto Reformatter] Fixed spacing around code blocks');
    reformatted = spacingFix;
    changes++;
  }
  
  // Fix 5: Convert **filename** format to #### format
  const boldFix = reformatted.replace(/\*\*([^\*\n]+\.(?:html|css|js|json|ts|tsx|jsx|py|php))\*\*\s*\n```(\w+)/g, '#### $1\n```$2');
  if (boldFix !== reformatted) {
    console.log('[Auto Reformatter] Converted **filename** format to #### format');
    reformatted = boldFix;
    changes++;
  }
  
  // Fix 6: Convert "File: filename" format to #### format
  const filePrefixFix = reformatted.replace(/(?:File:|Filename:)\s*([^\n]+\.(?:html|css|js|json|ts|tsx|jsx|py|php))\s*\n```(\w+)/g, '#### $1\n```$2');
  if (filePrefixFix !== reformatted) {
    console.log('[Auto Reformatter] Converted File: prefix format to #### format');
    reformatted = filePrefixFix;
    changes++;
  }
  
  // Fix 7: Remove colons after filenames
  const colonFix = reformatted.replace(/#### ([^\n:]+):\s*\n```/g, '#### $1\n```');
  if (colonFix !== reformatted) {
    console.log('[Auto Reformatter] Removed colons after filenames');
    reformatted = colonFix;
    changes++;
  }
  
  // Fix 8: Fix language specifiers that are on the same line as ####
  const sameLineFix = reformatted.replace(/#### ([^\n]+)\s+```(\w+)/g, '#### $1\n```$2');
  if (sameLineFix !== reformatted) {
    console.log('[Auto Reformatter] Fixed same-line language specifiers');
    reformatted = sameLineFix;
    changes++;
  }
  
  console.log(`[Auto Reformatter] Applied ${changes} fixes`);
  return reformatted;
}

// Helper function to extract setup instructions
function extractSetupInstructions(content: string): string {
  const setupMatch = content.match(/### 🚀[^#]*((?:.|\n)*?)(?=###|$)/);
  if (setupMatch) {
    return setupMatch[0].trim();
  }
  return '1. Download all files\n2. Open index.html in your browser\n3. Enjoy your application!';
}

// Extract team feedback and organize by role for focused implementation
function extractTeamFeedback(requirements: string, teamContext: any) {
  const productRequirements: string[] = [];
  const designDecisions: string[] = [];
  const technicalNotes: string[] = [];
  const consensus: string[] = [];

  // Split requirements into individual contributions
  const contributions = requirements.split(/\n\n(?=\w+\s*\([^)]+\):)/);
  
  contributions.forEach(contribution => {
    const roleMatch = contribution.match(/^(\w+)\s*\(([^)]+)\):\s*([\s\S]*)/);
    if (!roleMatch) return;
    
    const [, name, role, content] = roleMatch;
    const cleanContent = content.trim();
    
    if (role.includes('product-manager') || name.toLowerCase() === 'alex') {
      // Extract Alex's business requirements and feature priorities
      if (cleanContent.includes('feature') || cleanContent.includes('requirement') || 
          cleanContent.includes('should') || cleanContent.includes('need') ||
          cleanContent.includes('priority') || cleanContent.includes('user')) {
        productRequirements.push(`${name}: ${cleanContent}`);
      }
    } else if (role.includes('designer') || name.toLowerCase() === 'maya') {
      // Extract Maya's design and UX decisions
      if (cleanContent.includes('design') || cleanContent.includes('ui') || 
          cleanContent.includes('ux') || cleanContent.includes('interface') ||
          cleanContent.includes('color') || cleanContent.includes('layout') ||
          cleanContent.includes('user experience') || cleanContent.includes('visual')) {
        designDecisions.push(`${name}: ${cleanContent}`);
      }
    } else if (role.includes('developer') || name.toLowerCase() === 'sam') {
      // Extract Sam's technical considerations and architecture decisions
      if (cleanContent.includes('tech') || cleanContent.includes('implement') || 
          cleanContent.includes('code') || cleanContent.includes('framework') ||
          cleanContent.includes('architecture') || cleanContent.includes('api')) {
        technicalNotes.push(`${name}: ${cleanContent}`);
      }
    }
    
    // Extract consensus points and agreements
    if (cleanContent.includes('agree') || cleanContent.includes('consensus') || 
        cleanContent.includes('decided') || cleanContent.includes('let\'s') ||
        cleanContent.includes('we should') || cleanContent.includes('perfect')) {
      consensus.push(`${name}: ${cleanContent}`);
    }
  });

  // Create focused summary
  const summary = consensus.length > 0 
    ? `TEAM CONSENSUS: ${consensus.slice(-3).join('; ')}`
    : `Based on ${teamContext?.recentParticipants?.join(', ') || 'team'} discussion with ${teamContext?.totalMessages || 0} messages.`;

  return {
    summary,
    productRequirements: productRequirements.length > 0 
      ? productRequirements.join('\n\n') 
      : 'No specific product requirements identified from Alex.',
    designDecisions: designDecisions.length > 0 
      ? designDecisions.join('\n\n') 
      : 'No specific design decisions identified from Maya.',
    technicalNotes: technicalNotes.length > 0 
      ? technicalNotes.join('\n\n') 
      : 'No specific technical considerations identified from previous Sam discussions.'
  };
}