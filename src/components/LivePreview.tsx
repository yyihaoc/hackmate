'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import { RefreshCw, ExternalLink, Code, Eye, FileText, Globe, Palette, Zap, Settings } from 'lucide-react';
import { createPlayground } from 'livecodes';
import { SandpackPreviewComponent } from './SandpackPreview';

interface ProjectFile {
  name: string;
  content: string;
  language: string;
}

interface LivePreviewProps {
  files: ProjectFile[];
  framework: 'react' | 'nextjs' | 'vanilla';
  messageId?: string;
  version?: string;
  versionDescription?: string;
}

// Helper function to extract component name from Next.js export default
const extractComponentName = (content: string): string => {
  console.log('[LiveCodes] Starting component name extraction...');
  console.log('[LiveCodes] Content preview for extraction:', content.substring(0, 200));
  
  // Pattern 1: export default function ComponentName()
  const functionMatch = content.match(/export\s+default\s+function\s+(\w+)/);
  if (functionMatch) {
    console.log(`[LiveCodes] ✅ Pattern 1 match: export default function ${functionMatch[1]}`);
    return functionMatch[1];
  }
  
  // Pattern 2: export default ComponentName (where ComponentName is defined elsewhere)
  const namedMatch = content.match(/export\s+default\s+(\w+)/);
  if (namedMatch) {
    const potentialName = namedMatch[1];
    console.log(`[LiveCodes] Pattern 2 candidate: ${potentialName}`);
    // Check if it's a component (starts with capital letter) and not a primitive
    if (/^[A-Z][a-zA-Z0-9]*$/.test(potentialName) && !['Number', 'String', 'Boolean', 'Object', 'Array'].includes(potentialName)) {
      console.log(`[LiveCodes] ✅ Pattern 2 match: export default ${potentialName}`);
      return potentialName;
    } else {
      console.log(`[LiveCodes] Pattern 2 rejected: ${potentialName} (not a valid component name)`);
    }
  }
  
  // Pattern 3: const ComponentName = () => ... followed by export default ComponentName
  const arrowFunctionMatch = content.match(/(?:const|let|var)\s+(\w+)\s*=\s*\([^)]*\)\s*=>/);
  if (arrowFunctionMatch && content.includes(`export default ${arrowFunctionMatch[1]}`)) {
    console.log(`[LiveCodes] ✅ Pattern 3 match: const ${arrowFunctionMatch[1]} = () =>`);
    return arrowFunctionMatch[1];
  }
  
  // Pattern 4: function ComponentName() ... followed by export default ComponentName
  const functionDeclarationMatch = content.match(/function\s+(\w+)\s*\([^)]*\)/);
  if (functionDeclarationMatch && content.includes(`export default ${functionDeclarationMatch[1]}`)) {
    console.log(`[LiveCodes] ✅ Pattern 4 match: function ${functionDeclarationMatch[1]}`);
    return functionDeclarationMatch[1];
  }
  
  // Pattern 5: More flexible arrow function with multiline
  const multiLineArrowMatch = content.match(/(?:const|let|var)\s+([A-Z]\w+)\s*=\s*\([^)]*\)\s*=>\s*{/);
  if (multiLineArrowMatch) {
    console.log(`[LiveCodes] ✅ Pattern 5 match: multi-line arrow function ${multiLineArrowMatch[1]}`);
    return multiLineArrowMatch[1];
  }
  
  // Fallback: Look for any component-like function/const definitions
  const componentMatches = content.match(/(?:function|const|let|var)\s+([A-Z]\w+)/g);
  if (componentMatches && componentMatches.length > 0) {
    const componentName = componentMatches[0].replace(/^(?:function|const|let|var)\s+/, '');
    console.log(`[LiveCodes] ⚠️ Fallback match: ${componentName} (from ${componentMatches[0]})`);
    return componentName;
  }
  
  // Enhanced debugging for failed extractions
  console.warn('[LiveCodes] ❌ Failed to extract component name from content:');
  console.warn('[LiveCodes] Export statements found:', content.match(/export\s+.*$/gm) || 'None');
  console.warn('[LiveCodes] Function declarations found:', content.match(/function\s+\w+/g) || 'None');
  console.warn('[LiveCodes] Const declarations found:', content.match(/const\s+\w+/g) || 'None');
  
  // Last resort fallback with more descriptive name
  console.warn('[LiveCodes] Using fallback component name: NextPage');
  return 'NextPage';
};

// Helper function to clean Next.js specific imports
const cleanNextJSImports = (content: string): string => {
  console.log('[LiveCodes] Starting Next.js import cleaning...');
  let cleaned = content;
  const originalLength = content.length;
  
  // Track what we're cleaning for debugging
  const nextImports = content.match(/import\s+.*from\s+['"]next\/.*['"];?\s*/g) || [];
  const linkImports = content.match(/import\s+Link\s+from\s+['"]next\/link['"];?\s*/g) || [];
  const imageImports = content.match(/import\s+Image\s+from\s+['"]next\/image['"];?\s*/g) || [];
  const headImports = content.match(/import\s+Head\s+from\s+['"]next\/head['"];?\s*/g) || [];
  const scriptImports = content.match(/import\s+Script\s+from\s+['"]next\/script['"];?\s*/g) || [];
  const dynamicImports = content.match(/import\s+dynamic\s+from\s+['"]next\/dynamic['"];?\s*/g) || [];
  const linkTags = content.match(/<Link\s+[^>]*>/g) || [];
  const imageTags = content.match(/<Image\s+[^>]*>/g) || [];
  const headTags = content.match(/<Head\s*>/g) || [];
  const scriptTags = content.match(/<Script\s+[^>]*>/g) || [];
  const cssModules = content.match(/import\s+styles\s+from\s+['"][^'"]*\.module\.css['"];?\s*/g) || [];
  
  console.log('[LiveCodes] Found Next.js features to clean:', {
    nextImports: nextImports.length,
    linkImports: linkImports.length,
    imageImports: imageImports.length,
    headImports: headImports.length,
    scriptImports: scriptImports.length,
    dynamicImports: dynamicImports.length,
    linkTags: linkTags.length,
    imageTags: imageTags.length,
    headTags: headTags.length,
    scriptTags: scriptTags.length,
    cssModules: cssModules.length
  });
  
  // Remove Next.js specific imports
  cleaned = cleaned.replace(/import\s+.*from\s+['"]next\/.*['"];?\s*/g, '');
  
  // Replace next/link with regular anchor tags
  cleaned = cleaned.replace(/import\s+Link\s+from\s+['"]next\/link['"];?\s*/g, '');
  cleaned = cleaned.replace(/<Link\s+href=['"]([^'"]*)['"]\s*>/g, '<a href="$1">');
  cleaned = cleaned.replace(/<\/Link>/g, '</a>');
  
  // Replace next/image with regular img tags
  cleaned = cleaned.replace(/import\s+Image\s+from\s+['"]next\/image['"];?\s*/g, '');
  cleaned = cleaned.replace(/<Image\s+src=['"]([^'"]*)['"]\s+alt=['"]([^'"]*)['"]\s*[^>]*>/g, '<img src="$1" alt="$2" />');
  
  // Remove Next.js specific props like getStaticProps, getServerSideProps exports
  const serverSideFunctions = cleaned.match(/export\s+(?:async\s+)?function\s+(?:getStaticProps|getServerSideProps|getStaticPaths)[\s\S]*?^}/gm) || [];
  if (serverSideFunctions.length > 0) {
    console.log(`[LiveCodes] Removing ${serverSideFunctions.length} server-side functions`);
  }
  cleaned = cleaned.replace(/export\s+(?:async\s+)?function\s+(?:getStaticProps|getServerSideProps|getStaticPaths)[\s\S]*?^}/gm, '');
  
  // Clean up any remaining Next.js specific function calls
  const routerCalls = cleaned.match(/router\.(push|replace|back|forward|reload)\([^)]*\)/g) || [];
  if (routerCalls.length > 0) {
    console.log(`[LiveCodes] Replacing ${routerCalls.length} router calls with no-ops`);
  }
  cleaned = cleaned.replace(/router\.(push|replace|back|forward|reload)\([^)]*\)/g, '() => {}');
  cleaned = cleaned.replace(/useRouter\(\)/g, '{}');
  
  // Handle Next.js Head component
  cleaned = cleaned.replace(/import\s+Head\s+from\s+['"]next\/head['"];?\s*/g, '');
  cleaned = cleaned.replace(/<Head>/g, '<div style={{display: "none"}}>');
  cleaned = cleaned.replace(/<\/Head>/g, '</div>');
  
  // Handle Next.js Script component
  cleaned = cleaned.replace(/import\s+Script\s+from\s+['"]next\/script['"];?\s*/g, '');
  cleaned = cleaned.replace(/<Script\s+[^>]*>/g, '<script>');
  cleaned = cleaned.replace(/<\/Script>/g, '</script>');
  
  // Handle Next.js dynamic imports
  cleaned = cleaned.replace(/import\s+dynamic\s+from\s+['"]next\/dynamic['"];?\s*/g, '');
  cleaned = cleaned.replace(/dynamic\(\s*\(\)\s*=>\s*import\(['"][^'"]*['"]\)\s*\)/g, 'React.lazy(() => import("./Component"))');
  
  // Handle Next.js getServerSideProps and getStaticProps return types
  cleaned = cleaned.replace(/:\s*GetServerSideProps/g, ': any');
  cleaned = cleaned.replace(/:\s*GetStaticProps/g, ': any');
  cleaned = cleaned.replace(/:\s*NextPage/g, ': React.FC');
  
  // Handle Next.js API routes (remove them entirely)
  cleaned = cleaned.replace(/export\s+default\s+function\s+handler\s*\([^)]*\)\s*{[\s\S]*?}/g, '');
  
  // Handle Next.js _app and _document patterns
  cleaned = cleaned.replace(/import\s+.*from\s+['"]next\/app['"];?\s*/g, '');
  cleaned = cleaned.replace(/import\s+.*from\s+['"]next\/document['"];?\s*/g, '');
  
  // Remove any remaining Next.js specific imports that might have been missed
  cleaned = cleaned.replace(/import\s+.*from\s+['"]next['"]/g, '');
  cleaned = cleaned.replace(/from\s+['"]next\/[^'"]*['"]/g, 'from "react"');
  
  // Handle Next.js environment variables
  cleaned = cleaned.replace(/process\.env\.NEXT_PUBLIC_/g, 'process.env.');
  
  // Handle Next.js CSS modules
  cleaned = cleaned.replace(/import\s+styles\s+from\s+['"][^'"]*\.module\.css['"];?\s*/g, 'const styles = {};');
  cleaned = cleaned.replace(/className={styles\.\w+}/g, 'className="styled-component"');
  
  // Handle Next.js configuration and constants
  cleaned = cleaned.replace(/import\s+.*from\s+['"]next\/constants['"];?\s*/g, '');
  cleaned = cleaned.replace(/import\s+.*from\s+['"]next\/config['"];?\s*/g, '');
  
  // Handle Next.js auth patterns
  cleaned = cleaned.replace(/import\s+.*from\s+['"]next-auth[^'"]*['"];?\s*/g, '');
  cleaned = cleaned.replace(/getSession\(\)/g, 'null');
  cleaned = cleaned.replace(/signIn\(/g, '(() => {})');
  cleaned = cleaned.replace(/signOut\(/g, '(() => {})');
  
  // Handle Next.js middleware patterns
  cleaned = cleaned.replace(/export\s+{\s*default\s*}\s+from\s+['"][^'"]*middleware['"];?\s*/g, '');
  cleaned = cleaned.replace(/export\s+function\s+middleware\s*\([^)]*\)\s*{[\s\S]*?}/g, '');
  
  // Handle Next.js specific hooks
  cleaned = cleaned.replace(/import\s+.*from\s+['"]next\/router['"];?\s*/g, '');
  cleaned = cleaned.replace(/useRouter\(\)/g, '{ push: () => {}, replace: () => {}, back: () => {}, pathname: "/", query: {} }');
  
  // Handle Next.js error boundaries and error pages
  cleaned = cleaned.replace(/import\s+.*from\s+['"]next\/error['"];?\s*/g, '');
  cleaned = cleaned.replace(/<Error\s+[^>]*>/g, '<div>Error occurred</div>');
  
  // Handle Next.js font optimization
  cleaned = cleaned.replace(/import\s+.*from\s+['"]next\/font[^'"]*['"];?\s*/g, '');
  cleaned = cleaned.replace(/className={[^}]*\.className}/g, 'className="optimized-font"');
  
  const finalLength = cleaned.length;
  console.log(`[LiveCodes] Cleaning complete: ${originalLength} → ${finalLength} chars (-${originalLength - finalLength})`);
  
  // Validate cleaning success
  const remainingNextImports = cleaned.match(/next\//g) || [];
  if (remainingNextImports.length > 0) {
    console.warn(`[LiveCodes] ⚠️ ${remainingNextImports.length} Next.js references still remain:`, remainingNextImports);
  } else {
    console.log('[LiveCodes] ✅ All Next.js imports successfully cleaned');
  }
  
  return cleaned;
};

export const LivePreview = ({ files, framework, messageId, version, versionDescription }: LivePreviewProps) => {
  const [viewMode, setViewMode] = useState<'preview' | 'code'>('preview');
  const [selectedFileIndex, setSelectedFileIndex] = useState(0);
  const [previewKey, setPreviewKey] = useState(0);
  const [previewEngine, setPreviewEngine] = useState<'livecodes' | 'sandpack' | 'auto'>('auto');
  const [showEngineSelector, setShowEngineSelector] = useState(false);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const liveCodesRef = useRef<HTMLDivElement>(null);
  const playgroundRef = useRef<{ destroy?: () => void; getShareUrl?: () => Promise<string> } | null>(null);

  // Determine which preview engine to use
  const getActivePreviewEngine = useCallback(() => {
    if (previewEngine === 'livecodes') return 'livecodes';
    if (previewEngine === 'sandpack') return 'sandpack';
    
    // Auto mode: Use Sandpack for React/Next.js, LiveCodes for vanilla
    if (framework === 'react' || framework === 'nextjs') {
      return 'sandpack';
    }
    return 'livecodes';
  }, [previewEngine, framework]);

  const activeEngine = getActivePreviewEngine();

  // Convert files to LiveCodes format with enhanced JSX handling
  const convertFilesToLiveCodes = useCallback(() => {
    const liveCodesFiles: Record<string, string> = {};
    
    console.log(`[LiveCodes] Converting ${files.length} files for ${framework} framework`);
    
    files.forEach(file => {
      // Map file names to LiveCodes expected structure
      let fileName = file.name;
      let fileContent = file.content;
      
      console.log(`[LiveCodes] Processing file: ${file.name} (${file.language})`);
      
      // LiveCodes uses specific file naming conventions
      if (framework === 'react') {
        if (file.name === 'App.js' || file.name === 'App.jsx') {
          fileName = 'script.jsx';
          
          // Ensure proper React imports and structure for LiveCodes (React 17 compatible)
          if (!fileContent.includes('import React') && !fileContent.includes('React.')) {
            console.log(`[LiveCodes] Adding React 17 imports to ${file.name}`);
            // Add React imports if missing - use React 17 style for better LiveCodes compatibility
            fileContent = `import React from 'react';\nimport ReactDOM from 'react-dom';\n\n${fileContent}`;
          }
          
          // Convert React 18 createRoot to React 17 render for LiveCodes compatibility
          if (fileContent.includes('ReactDOM.createRoot')) {
            console.log(`[LiveCodes] Converting React 18 createRoot to React 17 render for ${file.name}`);
            fileContent = fileContent.replace(
              /const root = ReactDOM\.createRoot\(document\.getElementById\(['"]root['"]\)\);\s*root\.render\(<(\w+)\s*\/>\);/g,
              'ReactDOM.render(<$1 />, document.getElementById(\'root\'));'
            );
            fileContent = fileContent.replace(
              /ReactDOM\.createRoot\([^)]+\)\.render\(<(\w+)\s*\/>\);/g,
              'ReactDOM.render(<$1 />, document.getElementById(\'root\'));'
            );
            // Also fix imports
            fileContent = fileContent.replace(
              /import ReactDOM from ['"]react-dom\/client['"];/g,
              'import ReactDOM from \'react-dom\';'
            );
          }
          
          // Ensure React 17 style imports if React 18 imports are detected
          if (fileContent.includes('react-dom/client')) {
            console.log(`[LiveCodes] Converting React 18 imports to React 17 for ${file.name}`);
            fileContent = fileContent.replace(
              /import.*from ['"]react-dom\/client['"];/g,
              'import ReactDOM from \'react-dom\';'
            );
          }
          
          // Remove React.StrictMode for LiveCodes compatibility
          if (fileContent.includes('React.StrictMode')) {
            console.log(`[LiveCodes] Removing React.StrictMode for LiveCodes compatibility in ${file.name}`);
            fileContent = fileContent.replace(
              /<React\.StrictMode>\s*([\s\S]*?)\s*<\/React\.StrictMode>/g,
              '$1'
            );
          }
          
          // Remove CSS imports for LiveCodes compatibility (using inline styles instead)
          if (fileContent.includes('import \'./App.css\'') || fileContent.includes('import "./App.css"')) {
            console.log(`[LiveCodes] Removing CSS import from ${file.name} for LiveCodes compatibility`);
            fileContent = fileContent.replace(/import ['"]\.\/App\.css['"];\s*/g, '');
          }
          
          // Ensure the component is properly rendered with React 17 style
          if (!fileContent.includes('ReactDOM.render') && !fileContent.includes('root.render')) {
            console.log(`[LiveCodes] Adding ReactDOM.render to ${file.name}`);
            // Add React 17 style rendering
            fileContent += `\n\n// Auto-added by LiveCodes integration\nReactDOM.render(<App />, document.getElementById('root'));`;
          }
          
        } else if (file.name === 'index.js' || file.name === 'main.jsx') {
          fileName = 'script.jsx';
        } else if (file.name.endsWith('.css') || file.name.includes('App.css')) {
          fileName = 'style.css';
          // For CSS files, ensure they're processed correctly
          console.log(`[LiveCodes] Processing CSS file: ${file.name}`);
        } else if (file.name.endsWith('.jsx') || file.name.endsWith('.tsx')) {
          // Process JSX/TSX files for React
          fileName = 'script.jsx';
          
          console.log(`[LiveCodes] Processing JSX/TSX file: ${file.name}`);
          
          // Ensure React imports for JSX files
          if (!fileContent.includes('import React') && !fileContent.includes('React.')) {
            console.log(`[LiveCodes] Adding React imports to JSX file ${file.name}`);
            fileContent = `import React from 'react';\nimport ReactDOM from 'react-dom';\n\n${fileContent}`;
          }
          
          // Handle React 18 to React 17 conversion for JSX files
          if (fileContent.includes('ReactDOM.createRoot')) {
            console.log(`[LiveCodes] Converting React 18 to React 17 for JSX file ${file.name}`);
            fileContent = fileContent.replace(
              /const root = ReactDOM\.createRoot\(document\.getElementById\(['"]root['"]\)\);\s*root\.render\(<(\w+)\s*\/>\);/g,
              'ReactDOM.render(<$1 />, document.getElementById(\'root\'));'
            );
            fileContent = fileContent.replace(
              /ReactDOM\.createRoot\([^)]+\)\.render\(<(\w+)\s*\/>\);/g,
              'ReactDOM.render(<$1 />, document.getElementById(\'root\'));'
            );
            fileContent = fileContent.replace(
              /import ReactDOM from ['"]react-dom\/client['"];/g,
              'import ReactDOM from \'react-dom\';'
            );
          }
          
          // If JSX file has export default but no ReactDOM.render, add it
          if (fileContent.includes('export default') && !fileContent.includes('ReactDOM.render')) {
            // Extract component name for JSX files
            const jsxComponentName = extractComponentName(fileContent);
            console.log(`[LiveCodes] Adding ReactDOM.render for JSX component: ${jsxComponentName}`);
            fileContent += `\n\n// Auto-added React 17 rendering for JSX file\nReactDOM.render(<${jsxComponentName} />, document.getElementById('root'));`;
          }
          
          console.log(`[LiveCodes] JSX file processed: ${file.name} → ${fileName}`);
        }
      } else if (framework === 'nextjs') {
        // For Next.js, use React template as LiveCodes handles it similarly
        if (file.name.includes('pages/index') || file.name.includes('App') || file.name.includes('index.js')) {
          fileName = 'script.jsx';
          
          // Convert Next.js specific code to React-compatible
          if (fileContent.includes('export default')) {
            console.log(`[LiveCodes] Converting Next.js component to React for ${file.name}`);
            
            // Extract component name from export default statement
            const componentName = extractComponentName(fileContent);
            console.log(`[LiveCodes] Extracted component name: ${componentName}`);
            
            // Clean Next.js specific imports
            const cleanedContent = cleanNextJSImports(fileContent);
            
            // Validate component name extraction
            if (!componentName || componentName === 'HomePage') {
              console.warn(`[LiveCodes] Component name extraction may have failed. Using: ${componentName}`);
              console.warn(`[LiveCodes] Original content preview:`, fileContent.substring(0, 300));
            } else {
              console.log(`[LiveCodes] ✅ Successfully extracted component name: ${componentName}`);
            }
            
            // Validate cleaned content
            if (cleanedContent.includes('next/')) {
              console.warn('[LiveCodes] ⚠️ Some Next.js imports may not have been cleaned:', 
                cleanedContent.match(/next\/[a-zA-Z\/]+/g));
            }
            
            // Add React 17 imports and rendering with validation
            fileContent = `import React from 'react';
import ReactDOM from 'react-dom';

${cleanedContent}

// Auto-converted from Next.js to React 17 compatible code
// Component: ${componentName}
// Original file: ${file.name}
// Using React 17 ReactDOM.render for LiveCodes compatibility
ReactDOM.render(<${componentName} />, document.getElementById('root'));`;

            // Final validation
            console.log(`[LiveCodes] Final converted content length: ${fileContent.length} chars`);
            console.log(`[LiveCodes] Contains React import: ${fileContent.includes('import React')}`);
            console.log(`[LiveCodes] Contains ReactDOM.render: ${fileContent.includes('ReactDOM.render')}`);
            console.log(`[LiveCodes] Component being rendered: ${componentName}`);
          }
        } else if (file.name.endsWith('.css')) {
          fileName = 'style.css';
        }
      }
      
      // Skip index.html for React/Next.js as LiveCodes provides its own
      if ((framework === 'react' || framework === 'nextjs') && fileName.includes('index.html')) {
        console.log(`[LiveCodes] Skipping index.html for ${framework} - LiveCodes will provide HTML structure`);
        return;
      }
      
      liveCodesFiles[fileName] = fileContent;
      console.log(`[LiveCodes] Mapped ${file.name} → ${fileName} (${fileContent.length} chars)`);
    });
    
    console.log(`[LiveCodes] Final file structure:`, Object.keys(liveCodesFiles));
    return liveCodesFiles;
  }, [files, framework]);

  // Get LiveCodes template based on framework
  const getLiveCodesTemplate = useCallback(() => {
    switch (framework) {
      case 'react':
      case 'nextjs':
        return 'react';
      default:
        return 'html';
    }
  }, [framework]);

  // Generate preview HTML for vanilla projects
  const generateVanillaHTML = useCallback(() => {
    if (files.length === 0) {
      return `
        <!DOCTYPE html>
        <html lang="en">
          <head>
            <title>No Preview Available</title>
            <meta charset="UTF-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <style>
              body { 
                font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
                display: flex; 
                align-items: center; 
                justify-content: center; 
                min-height: 100vh; 
                margin: 0; 
                background: linear-gradient(135deg, #f8fafc 0%, #e2e8f0 100%);
                color: #64748b;
                text-align: center;
                padding: 2rem;
              }
              .message {
                max-width: 500px;
                padding: 3rem;
                background: white;
                border-radius: 1rem;
                box-shadow: 0 10px 25px rgba(0,0,0,0.1);
              }
              h2 { color: #1e293b; margin-bottom: 1rem; font-size: 1.5rem; }
              p { line-height: 1.6; margin-bottom: 1rem; }
              .hint { 
                background: #f1f5f9; 
                padding: 1rem; 
                border-radius: 0.5rem; 
                font-size: 0.9rem;
                color: #475569;
              }
            </style>
          </head>
          <body>
            <div class="message">
              <h2>🔍 No Code to Preview</h2>
              <p>Ask your AI team to generate some HTML, CSS, or JavaScript code to see a live preview here!</p>
              <div class="hint">
                💡 Try asking: "Create a simple web page" or "Build a calculator app"
              </div>
            </div>
          </body>
        </html>
      `;
    }

    const htmlFile = files.find(f => f.language === 'html');
    const cssFile = files.find(f => f.language === 'css');
    const jsFile = files.find(f => f.language === 'javascript' || f.language === 'js');
    
    if (!htmlFile) {
      // If no HTML file but we have CSS/JS, create a basic HTML structure
      return `
        <!DOCTYPE html>
        <html lang="en">
          <head>
            <meta charset="UTF-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <title>Generated Project</title>
            ${cssFile ? `<style>\n${cssFile.content}\n</style>` : ''}
          </head>
          <body>
            <div style="padding: 2rem; text-align: center; font-family: Arial, sans-serif;">
              <h1>🎉 Project Generated</h1>
              <p>Found ${files.length} file(s) but no HTML structure.</p>
              ${cssFile ? '<p>✓ CSS styles are loaded</p>' : ''}
              ${jsFile ? '<p>✓ JavaScript is included</p>' : ''}
            </div>
            ${jsFile ? `<script>\n${jsFile.content}\n</script>` : ''}
          </body>
        </html>
      `;
    }

    let html = htmlFile.content;
    
    // Ensure proper DOCTYPE and meta tags if missing
    if (!html.includes('<!DOCTYPE')) {
      html = '<!DOCTYPE html>\n' + html;
    }
    if (!html.includes('charset=') && html.includes('<head>')) {
      html = html.replace('<head>', '<head>\n    <meta charset="UTF-8">');
    }
    if (!html.includes('viewport=') && html.includes('<head>')) {
      html = html.replace('<head>', '<head>\n    <meta name="viewport" content="width=device-width, initial-scale=1.0">');
    }
    
    // Inject CSS if available
    if (cssFile) {
      const cssContent = `<style>\n${cssFile.content}\n</style>`;
      
      if (html.includes('<style>')) {
        html = html.replace(/<style[\s\S]*?<\/style>/gi, cssContent);
      } else if (html.includes('<link') && html.includes('.css')) {
        html = html.replace(/<link[^>]*\.css[^>]*>/gi, cssContent);
      } else if (html.includes('</head>')) {
        html = html.replace('</head>', `    ${cssContent}\n</head>`);
      } else {
        html = html.replace('<html', `<html lang="en">\n<head>\n    ${cssContent}\n</head>`);
      }
    }
    
    // Inject JavaScript if available  
    if (jsFile) {
      const jsContent = `<script>\n${jsFile.content}\n</script>`;
      
      if (html.includes('<script>') && !html.includes('<script src')) {
        html = html.replace(/<script>[\s\S]*?<\/script>/gi, jsContent);
      } else if (html.includes('<script src')) {
        html = html.replace(/<script[^>]*src[^>]*><\/script>/gi, jsContent);
      } else if (html.includes('</body>')) {
        html = html.replace('</body>', `    ${jsContent}\n</body>`);
      } else {
        html += `\n${jsContent}`;
      }
    }
    
    return html;
  }, [files]);

  // Get appropriate icon for file type
  const getFileIcon = (language: string) => {
    switch (language.toLowerCase()) {
      case 'html':
        return <Globe className="w-3 h-3 text-orange-500" />;
      case 'css':
        return <Palette className="w-3 h-3 text-blue-500" />;
      case 'javascript':
      case 'js':
        return <Zap className="w-3 h-3 text-yellow-500" />;
      case 'jsx':
      case 'tsx':
        return <Code className="w-3 h-3 text-cyan-500" />;
      default:
        return <FileText className="w-3 h-3 text-gray-500" />;
    }
  };

  const refreshPreview = () => {
    setPreviewKey(prev => prev + 1);
  };

  const openInNewTab = () => {
    if (framework === 'vanilla') {
      const html = generateVanillaHTML();
      const newWindow = window.open('', '_blank');
      if (newWindow) {
        newWindow.document.write(html);
        newWindow.document.close();
      }
    } else {
      // For React/Next.js, use LiveCodes export functionality
      if (playgroundRef.current) {
        playgroundRef.current.getShareUrl().then((url: string) => {
          window.open(url, '_blank');
        }).catch(() => {
          alert('Unable to export React/Next.js project. Use the live preview here.');
        });
      } else {
        alert('Preview is loading. Please try again in a moment.');
      }
    }
  };

  // Update iframe for vanilla projects when content changes (LiveCodes engine only)
  useEffect(() => {
    if (activeEngine === 'livecodes' && framework === 'vanilla' && iframeRef.current && viewMode === 'preview') {
      const html = generateVanillaHTML();
      iframeRef.current.src = 'data:text/html;charset=utf-8,' + encodeURIComponent(html);
    }
  }, [files, previewKey, viewMode, framework, generateVanillaHTML, activeEngine]);

  // Reset selected file index when files change
  useEffect(() => {
    if (selectedFileIndex >= files.length && files.length > 0) {
      setSelectedFileIndex(0);
    }
  }, [files, selectedFileIndex]);

  // Close engine selector when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (showEngineSelector) {
        setShowEngineSelector(false);
      }
    };

    if (showEngineSelector) {
      document.addEventListener('click', handleClickOutside);
      return () => document.removeEventListener('click', handleClickOutside);
    }
  }, [showEngineSelector]);

  // Initialize LiveCodes for React/Next.js projects with validation and fallback
  useEffect(() => {
    if (activeEngine === 'livecodes' && (framework === 'react' || framework === 'nextjs') && liveCodesRef.current && viewMode === 'preview') {
      // Clean up previous playground
      if (playgroundRef.current) {
        playgroundRef.current.destroy?.();
      }
      
      const liveCodesFiles = convertFilesToLiveCodes();
      
      // Validate files before sending to LiveCodes
      const hasJsxContent = Object.values(liveCodesFiles).some(content => 
        content.includes('React') || content.includes('jsx') || content.includes('<')
      );
      
      const hasActualContent = Object.values(liveCodesFiles).some(content => {
        // Check if content has actual renderable JSX (not just comments or empty divs)
        const withoutComments = content.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
        return withoutComments.includes('<') && 
               !withoutComments.includes('Your complete application goes here') &&
               !withoutComments.includes('Add your') &&
               !(withoutComments.includes('<div') && withoutComments.includes('</div>') && withoutComments.split('<').length <= 3);
      });
      
      if (!hasJsxContent) {
        console.warn('[LiveCodes] No JSX content detected - may not be suitable for React template');
      }
      
      if (!hasActualContent) {
        console.warn('[LiveCodes] Components appear to be empty or contain only placeholders');
        
        // Add fallback content to the script.jsx if it's mostly empty
        if (liveCodesFiles['script.jsx']) {
          const scriptContent = liveCodesFiles['script.jsx'];
          if (scriptContent.includes('Your complete application goes here') || 
              scriptContent.includes('{/* ') || 
              (scriptContent.includes('<div') && scriptContent.split('<').length <= 3)) {
            
            console.log('[LiveCodes] Adding React 17 compatible fallback content to empty component');
            liveCodesFiles['script.jsx'] = `import React, { useState } from 'react';
import ReactDOM from 'react-dom';

function App() {
  const [message, setMessage] = useState('Hello, LiveCodes! 🎉');
  
  return (
    <div style={{
      fontFamily: 'system-ui, sans-serif',
      padding: '2rem',
      textAlign: 'center',
      background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
      minHeight: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center'
    }}>
      <div style={{
        background: 'white',
        padding: '2rem',
        borderRadius: '12px',
        boxShadow: '0 10px 25px rgba(0,0,0,0.1)',
        maxWidth: '500px'
      }}>
        <h1 style={{ color: '#2563eb', marginBottom: '1rem' }}>
          React App Working! ✅
        </h1>
        <p style={{ color: '#374151', marginBottom: '1.5rem' }}>
          {message}
        </p>
        <button
          onClick={() => setMessage(message === 'Hello, LiveCodes! 🎉' ? 'You clicked the button! 🚀' : 'Hello, LiveCodes! 🎉')}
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
          Click me!
        </button>
      </div>
    </div>
  );
}

// Using React 17 ReactDOM.render for LiveCodes compatibility
ReactDOM.render(<App />, document.getElementById('root'));

export default App;`;
          }
        }
      }
      
      if (Object.keys(liveCodesFiles).length === 0) {
        console.error('[LiveCodes] No files to import - cannot create playground');
        return;
      }
      
      console.log(`[LiveCodes] Creating playground with template: ${getLiveCodesTemplate()}`);
      console.log(`[LiveCodes] Importing files:`, Object.keys(liveCodesFiles));
      
      // Enhanced debugging: log file contents for troubleshooting
      Object.entries(liveCodesFiles).forEach(([filename, content]) => {
        console.log(`[LiveCodes] File: ${filename} (${content.length} chars)`);
        console.log(`[LiveCodes] Content preview:`, content.substring(0, 200) + (content.length > 200 ? '...' : ''));
      });
      
      // Enhanced LiveCodes configuration with better React support
      const liveCodesConfig = {
        config: {
          template: getLiveCodesTemplate(),
          activeEditor: 'script',
          readonly: true,
          theme: 'light',
          layout: 'horizontal',
          tools: {
            enabled: 'open',
            active: 'console',
          },
          // Enhanced React-specific configuration
          autoupdate: true,
          delay: 1000,
          // Force React 17 compatibility
          customSettings: {
            react: {
              version: '17.0.2'
            },
            'react-dom': {
              version: '17.0.2'
            }
          }
        },
        import: liveCodesFiles,
        // Add debugging params
        params: {
          console: 'full',
          loading: 'click'
        }
      };
      
      console.log('[LiveCodes] Creating playground with enhanced config:', liveCodesConfig);
      
      // Create LiveCodes playground with enhanced error handling
      createPlayground(liveCodesRef.current, liveCodesConfig).then((playground) => {
        playgroundRef.current = playground;
        console.log('[LiveCodes] ✅ Playground created successfully');
        
        // Add event listeners for debugging
        if (playground.watchFiles) {
          playground.watchFiles((files) => {
            console.log('[LiveCodes] Files changed:', files);
          });
        }
        
        // Try to get playground info for debugging
        if (playground.getShareUrl) {
          playground.getShareUrl().then((url) => {
            console.log('[LiveCodes] Share URL generated:', url);
          }).catch((urlError) => {
            console.warn('[LiveCodes] Could not generate share URL:', urlError);
          });
        }
        
      }).catch((error) => {
        console.error('[LiveCodes] ❌ Failed to create playground:', error);
        console.error('[LiveCodes] Error details:', {
          message: error.message,
          stack: error.stack,
          name: error.name
        });
        console.error('[LiveCodes] Files that caused the error:', liveCodesFiles);
        console.error('[LiveCodes] Framework:', framework);
        console.error('[LiveCodes] Template:', getLiveCodesTemplate());
        
        // Analyze the error for specific issues
        let errorType = 'Unknown Error';
        const specificSuggestions = [];
        
        if (error.message && error.message.includes('import')) {
          errorType = 'Import Error';
          specificSuggestions.push('Check React import statements');
          specificSuggestions.push('Verify CSS imports are correct');
        } else if (error.message && error.message.includes('render')) {
          errorType = 'Rendering Error';
          specificSuggestions.push('Verify ReactDOM.render syntax');
          specificSuggestions.push('Check component export/import');
        } else if (error.message && error.message.includes('jsx')) {
          errorType = 'JSX Syntax Error';
          specificSuggestions.push('Check JSX syntax and brackets');
          specificSuggestions.push('Verify component structure');
        }
        
        // Show enhanced error information and attempt Sandpack fallback
        console.error('[LiveCodes] Attempting fallback to iframe preview...');
        
        if (liveCodesRef.current) {
          liveCodesRef.current.innerHTML = `
            <div style="
              display: flex; 
              align-items: center; 
              justify-content: center; 
              height: 100%; 
              background: #f8fafc; 
              font-family: system-ui;
              text-align: center;
              padding: 2rem;
              overflow-y: auto;
            ">
              <div style="
                background: white; 
                padding: 2rem; 
                border-radius: 8px; 
                box-shadow: 0 4px 6px rgba(0,0,0,0.1);
                max-width: 600px;
                width: 100%;
              ">
                <h3 style="color: #dc2626; margin-bottom: 1rem;">⚠️ LiveCodes Preview Error</h3>
                <div style="background: #fef2f2; padding: 1rem; border-radius: 6px; margin-bottom: 1rem; border-left: 4px solid #dc2626;">
                  <h4 style="color: #991b1b; margin: 0 0 0.5rem 0; font-size: 0.9rem;">Error Type: ${errorType}</h4>
                  <p style="color: #7f1d1d; margin: 0; font-size: 0.8rem; font-family: monospace;">
                    ${error.message || 'Unknown error occurred'}
                  </p>
                </div>
                <p style="color: #374151; margin-bottom: 1rem; font-size: 0.9rem;">
                  LiveCodes failed to load the ${framework} preview. Possible causes:
                </p>
                <ul style="text-align: left; color: #6b7280; margin-bottom: 1rem; font-size: 0.85rem;">
                  <li>React 19 compatibility issues (LiveCodes may prefer React 17/18)</li>
                  <li>Invalid JSX syntax or missing React imports</li>
                  <li>Component rendering issues</li>
                  <li>Next.js to React conversion problems</li>
                  ${specificSuggestions.map(s => `<li><strong>${s}</strong></li>`).join('')}
                </ul>
                <div style="background: #f0f9ff; padding: 1rem; border-radius: 6px; margin-bottom: 1rem;">
                  <h4 style="color: #0369a1; margin: 0 0 0.5rem 0; font-size: 0.85rem;">Debug Info:</h4>
                  <p style="color: #0c4a6e; margin: 0; font-size: 0.75rem; font-family: monospace;">
                    Files: ${Object.keys(liveCodesFiles).join(', ')}<br>
                    Framework: ${framework}<br>
                    Template: ${getLiveCodesTemplate()}<br>
                    React Version: Current (${typeof React !== 'undefined' ? 'Available' : 'Not Available'})
                  </p>
                </div>
                <div style="background: #ecfdf5; padding: 1rem; border-radius: 6px; margin-bottom: 1rem; border-left: 4px solid #10b981;">
                  <h4 style="color: #047857; margin: 0 0 0.5rem 0; font-size: 0.85rem;">🔄 Fallback Options:</h4>
                  <p style="color: #065f46; margin: 0; font-size: 0.8rem;">
                    Consider switching to Sandpack preview engine for better React compatibility, or check the "Code Files" view to inspect the generated code.
                  </p>
                </div>
                <p style="color: #374151; font-size: 0.8rem; margin: 0;">
                  💡 Check the browser console for detailed error logs and debugging information.
                </p>
              </div>
            </div>
          `;
        }
      });
    }
    
    // Cleanup on unmount
    return () => {
      if (playgroundRef.current) {
        playgroundRef.current.destroy?.();
      }
    };
  }, [framework, files, viewMode, previewKey, convertFilesToLiveCodes, getLiveCodesTemplate, activeEngine]);

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="bg-gray-50 border-b border-gray-200 p-4 flex-shrink-0">
        <div className="flex items-center justify-between mb-3">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-semibold text-gray-900">Live Preview</h3>
              {version && (
                <span className="inline-flex items-center px-2 py-1 bg-green-100 text-green-800 text-xs font-medium rounded-full">
                  {version}
                </span>
              )}
              <span className={`inline-flex items-center px-2 py-1 text-xs font-medium rounded-full ${
                framework === 'react' ? 'bg-blue-100 text-blue-800' :
                framework === 'nextjs' ? 'bg-gray-100 text-gray-800' :
                'bg-orange-100 text-orange-800'
              }`}>
                {framework === 'nextjs' ? 'Next.js' : framework.toUpperCase()}
              </span>
              <span className={`inline-flex items-center px-2 py-1 text-xs font-medium rounded-full ${
                activeEngine === 'sandpack' ? 'bg-purple-100 text-purple-800' :
                'bg-cyan-100 text-cyan-800'
              }`}>
                {activeEngine === 'sandpack' ? 'Sandpack' : 'LiveCodes'}
              </span>
              <div className="relative">
                <button
                  onClick={() => setShowEngineSelector(!showEngineSelector)}
                  className="p-1 text-gray-400 hover:text-gray-600 rounded-md transition-colors"
                  title="Preview Engine Settings"
                >
                  <Settings className="w-3 h-3" />
                </button>
                {showEngineSelector && (
                  <div className="absolute top-6 right-0 z-10 bg-white border border-gray-200 rounded-lg shadow-lg py-1 min-w-32">
                    <button
                      onClick={() => {
                        setPreviewEngine('auto');
                        setShowEngineSelector(false);
                      }}
                      className={`w-full px-3 py-1 text-xs text-left hover:bg-gray-50 ${
                        previewEngine === 'auto' ? 'bg-blue-50 text-blue-700' : 'text-gray-700'
                      }`}
                    >
                      Auto Select
                    </button>
                    <button
                      onClick={() => {
                        setPreviewEngine('sandpack');
                        setShowEngineSelector(false);
                      }}
                      className={`w-full px-3 py-1 text-xs text-left hover:bg-gray-50 ${
                        previewEngine === 'sandpack' ? 'bg-purple-50 text-purple-700' : 'text-gray-700'
                      }`}
                    >
                      Sandpack
                    </button>
                    <button
                      onClick={() => {
                        setPreviewEngine('livecodes');
                        setShowEngineSelector(false);
                      }}
                      className={`w-full px-3 py-1 text-xs text-left hover:bg-gray-50 ${
                        previewEngine === 'livecodes' ? 'bg-cyan-50 text-cyan-700' : 'text-gray-700'
                      }`}
                    >
                      LiveCodes
                    </button>
                  </div>
                )}
              </div>
            </div>
            {messageId && (
              <div className="flex items-center gap-2 mt-1">
                <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
                <p className="text-xs text-gray-600">
                  Live executable preview
                  {version && versionDescription && (
                    <span className="ml-1 text-blue-600 font-medium">
                      - {versionDescription}
                    </span>
                  )}
                </p>
              </div>
            )}
          </div>
        </div>
        
        {/* View Mode Toggle */}
        <div className="flex bg-gray-200 rounded-lg p-1 mb-3">
          <button
            onClick={() => setViewMode('preview')}
            className={`flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded text-xs font-medium transition-all ${
              viewMode === 'preview' 
                ? 'bg-white text-blue-600 shadow-sm' 
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            <Eye className="w-3 h-3" />
            Live Preview
          </button>
          <button
            onClick={() => setViewMode('code')}
            className={`flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded text-xs font-medium transition-all ${
              viewMode === 'code' 
                ? 'bg-white text-blue-600 shadow-sm' 
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            <Code className="w-3 h-3" />
            Code Files
          </button>
        </div>

        {/* File Navigation for Code View */}
        {viewMode === 'code' && files.length > 0 && (
          <div className="mb-3">
            <div className="text-xs text-gray-600 mb-2 font-medium flex items-center gap-2">
              <Code className="w-3 h-3" />
              Project Files ({files.length})
            </div>
            <div className="space-y-1 max-h-40 overflow-y-auto">
              {files.map((file, index) => {
                const fileIcon = getFileIcon(file.language);
                const isSelected = selectedFileIndex === index;
                
                return (
                  <button
                    key={index}
                    onClick={() => setSelectedFileIndex(index)}
                    className={`w-full flex items-center gap-2 p-2 rounded-lg text-xs transition-all group ${
                      isSelected 
                        ? 'bg-blue-100 text-blue-800 border border-blue-300 shadow-sm' 
                        : 'text-gray-600 hover:bg-gray-100 border border-transparent hover:border-gray-200'
                    }`}
                  >
                    {fileIcon}
                    <span className="truncate font-medium flex-1 text-left">{file.name}</span>
                    <div className="flex items-center gap-1">
                      <span className={`px-1.5 py-0.5 text-xs rounded uppercase font-bold ${
                        file.language === 'html' ? 'bg-orange-100 text-orange-600' :
                        file.language === 'css' ? 'bg-blue-100 text-blue-600' :
                        file.language === 'javascript' ? 'bg-yellow-100 text-yellow-600' :
                        file.language === 'jsx' ? 'bg-cyan-100 text-cyan-600' :
                        file.language === 'tsx' ? 'bg-cyan-100 text-cyan-600' :
                        'bg-gray-100 text-gray-600'
                      }`}>
                        {file.language.toUpperCase()}
                      </span>
                      <span className="text-xs text-gray-400 group-hover:text-gray-600">
                        {Math.round(file.content.length / 1024) || 1}KB
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Action Buttons */}
        {viewMode === 'preview' && (
          <div className="flex gap-2">
            <motion.button
              onClick={refreshPreview}
              className="flex-1 flex items-center justify-center gap-1 py-2 px-3 bg-gray-600 text-white rounded text-xs font-medium hover:bg-gray-700 transition-colors"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
            >
              <RefreshCw className="w-3 h-3" />
              Refresh
            </motion.button>
            <motion.button
              onClick={openInNewTab}
              className="flex-1 flex items-center justify-center gap-1 py-2 px-3 bg-blue-600 text-white rounded text-xs font-medium hover:bg-blue-700 transition-colors"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
            >
              <ExternalLink className="w-3 h-3" />
              Open
            </motion.button>
          </div>
        )}
      </div>

      {/* Content Area */}
      <div className="flex-1 overflow-hidden">
        {viewMode === 'preview' ? (
          <div className="h-full bg-gray-100">
            {framework === 'vanilla' && activeEngine === 'livecodes' ? (
              // Vanilla HTML/CSS/JS preview using iframe
              <div className="bg-white h-full overflow-auto">
                <iframe
                  key={previewKey}
                  ref={iframeRef}
                  className="w-full h-full border-0"
                  title="Website Preview"
                  sandbox="allow-scripts allow-same-origin"
                />
              </div>
            ) : activeEngine === 'sandpack' ? (
              // React/Next.js preview using Sandpack
              <div className="h-full">
                <SandpackPreviewComponent
                  files={files}
                  framework={framework}
                  messageId={messageId}
                  version={version}
                  versionDescription={versionDescription}
                />
              </div>
            ) : (
              // React/Next.js preview using LiveCodes
              <div className="h-full">
                <div 
                  ref={liveCodesRef}
                  className="w-full h-full"
                  style={{ minHeight: '400px' }}
                />
              </div>
            )}
          </div>
        ) : (
          // Code view
          <div className="h-full overflow-auto">
            {files.length > 0 ? (
              <div className="h-full">
                <div className="bg-gray-900 h-full flex flex-col">
                  {/* File Header */}
                  <div className="bg-gray-800 px-4 py-3 border-b border-gray-700 flex-shrink-0">
                    <div className="flex items-center gap-2">
                      <FileText className="w-4 h-4 text-gray-400" />
                      <span className="text-gray-300 text-sm font-medium">
                        {files[selectedFileIndex]?.name || 'No file selected'}
                      </span>
                      <span className={`px-2 py-1 text-xs rounded font-bold uppercase ${
                        files[selectedFileIndex]?.language === 'html' ? 'bg-orange-600 text-orange-100' :
                        files[selectedFileIndex]?.language === 'css' ? 'bg-blue-600 text-blue-100' :
                        files[selectedFileIndex]?.language === 'javascript' ? 'bg-yellow-600 text-yellow-100' :
                        files[selectedFileIndex]?.language === 'jsx' ? 'bg-cyan-600 text-cyan-100' :
                        files[selectedFileIndex]?.language === 'tsx' ? 'bg-cyan-600 text-cyan-100' :
                        'bg-gray-600 text-gray-100'
                      }`}>
                        {files[selectedFileIndex]?.language || ''}
                      </span>
                    </div>
                  </div>
                  
                  {/* Code Content */}
                  <div className="flex-1 p-4 overflow-auto">
                    <pre className="text-gray-300 text-sm leading-relaxed whitespace-pre-wrap font-mono">
                      <code>{files[selectedFileIndex]?.content || ''}</code>
                    </pre>
                  </div>
                </div>
              </div>
            ) : (
              <div className="h-full flex items-center justify-center text-gray-500 text-sm">
                <div className="text-center p-8">
                  <Code className="w-12 h-12 mx-auto mb-4 text-gray-400" />
                  <h3 className="text-lg font-medium text-gray-900 mb-2">No Code to Display</h3>
                  <p className="text-gray-600 max-w-sm">
                    Ask your AI team to generate some code in the chat to see it here!
                  </p>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};