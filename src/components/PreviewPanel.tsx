'use client';

import React, { useState, useEffect, useMemo, useCallback, memo } from 'react';
import { 
  SandpackProvider, 
  SandpackLayout, 
  SandpackPreview
} from '@codesandbox/sandpack-react';
import { RefreshCw, ExternalLink, Code, Eye, FileText, Globe, Palette, Zap, AlertTriangle } from 'lucide-react';
import { motion } from 'framer-motion';

interface ProjectFile {
  name: string;
  content: string;
  language: string;
}

interface PreviewPanelProps {
  files: ProjectFile[];
  framework: 'react' | 'nextjs' | 'vanilla';
  messageId?: string;
  version?: string;
  versionDescription?: string;
}

export const PreviewPanel = memo(({ 
  files, 
  framework, 
  messageId: _messageId, 
  version: _version, 
  versionDescription: _versionDescription 
}: PreviewPanelProps) => {
  const [viewMode, setViewMode] = useState<'preview' | 'code'>('preview');
  const [selectedFileIndex, setSelectedFileIndex] = useState(0);
  const [previewKey, setPreviewKey] = useState(0);
  const [error, setError] = useState<string | null>(null);

  // Helper function to convert Next.js components to React
  const convertNextJSToReact = useCallback((content: string, fileName: string): string => {
    console.log(`[PreviewPanel] Converting Next.js content in ${fileName}`);
    
    let converted = content;
    
    // Remove Next.js specific imports
    converted = converted.replace(/import\s+.*from\s+['"]next\/.*['"];?\s*/g, '');
    converted = converted.replace(/import\s+Head\s+from\s+['"]next\/head['"];?\s*/g, '');
    converted = converted.replace(/import\s+Link\s+from\s+['"]next\/link['"];?\s*/g, '');
    converted = converted.replace(/import\s+Image\s+from\s+['"]next\/image['"];?\s*/g, '');
    
    // Replace Next.js components with regular HTML
    converted = converted.replace(/<Head>/g, '<div style={{display: "none"}}>');
    converted = converted.replace(/<\/Head>/g, '</div>');
    converted = converted.replace(/<Link\s+href=['"]([^'"]*)['"]\s*>/g, '<a href="$1">');
    converted = converted.replace(/<\/Link>/g, '</a>');
    converted = converted.replace(/<Image\s+src=['"]([^'"]*)['"]\s+alt=['"]([^'"]*)['"]\s*[^>]*>/g, '<img src="$1" alt="$2" />');
    
    // Remove server-side functions
    converted = converted.replace(/export\s+(?:async\s+)?function\s+(?:getStaticProps|getServerSideProps|getStaticPaths)[\s\S]*?^}/gm, '');
    
    // Clean up router usage
    converted = converted.replace(/import\s+.*from\s+['"]next\/router['"];?\s*/g, '');
    converted = converted.replace(/useRouter\(\)/g, '{}');
    converted = converted.replace(/router\.(push|replace|back|forward|reload)\([^)]*\)/g, '() => {}');
    
    // Ensure React import
    if (!converted.includes('import React')) {
      converted = `import React from 'react';\n\n${converted}`;
    }
    
    console.log(`[PreviewPanel] Converted Next.js to React (${converted.length} chars)`);
    return converted;
  }, []);

  // Helper function to ensure React dependencies in package.json
  const ensureReactDependencies = useCallback((packageJsonContent: string): string => {
    try {
      const packageJson = JSON.parse(packageJsonContent);
      
      if (!packageJson.dependencies) {
        packageJson.dependencies = {};
      }
      
      // Ensure React dependencies
      if (!packageJson.dependencies.react) {
        packageJson.dependencies.react = '^18.2.0';
      }
      if (!packageJson.dependencies['react-dom']) {
        packageJson.dependencies['react-dom'] = '^18.2.0';
      }
      
      return JSON.stringify(packageJson, null, 2);
    } catch {
      console.warn('[PreviewPanel] Failed to parse package.json, using default');
      return `{
  "name": "react-app",
  "version": "1.0.0",
  "dependencies": {
    "react": "^18.2.0",
    "react-dom": "^18.2.0"
  }
}`;
    }
  }, []);

  // Generate vanilla HTML for non-React projects
  const generateVanillaHTML = useCallback(() => {
    if (files.length === 0) {
      return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>No Preview Available</title>
  <style>
    body { 
      font-family: system-ui, sans-serif;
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
  </style>
</head>
<body>
  <div class="message">
    <h2>🔍 No Code to Preview</h2>
    <p>Ask your AI team to generate some HTML, CSS, or JavaScript code to see a live preview here!</p>
  </div>
</body>
</html>`;
    }

    const htmlFile = files.find(f => f.language === 'html');
    const cssFile = files.find(f => f.language === 'css');
    const jsFile = files.find(f => f.language === 'javascript' || f.language === 'js');
    
    if (!htmlFile) {
      // Create basic HTML structure with CSS/JS
      return `<!DOCTYPE html>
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
    <p>Generated code preview</p>
  </div>
  ${jsFile ? `<script>\n${jsFile.content}\n</script>` : ''}
</body>
</html>`;
    }

    let html = htmlFile.content;
    
    // Inject CSS if available
    if (cssFile) {
      const cssContent = `<style>\n${cssFile.content}\n</style>`;
      if (html.includes('</head>')) {
        html = html.replace('</head>', `${cssContent}\n</head>`);
      }
    }
    
    // Inject JavaScript if available  
    if (jsFile) {
      const jsContent = `<script>\n${jsFile.content}\n</script>`;
      if (html.includes('</body>')) {
        html = html.replace('</body>', `${jsContent}\n</body>`);
      }
    }
    
    return html;
  }, [files]);

  // Convert project files to Sandpack format or vanilla HTML
  const processedFiles = useMemo(() => {
    console.log(`[PreviewPanel] Processing ${files.length} files for ${framework} framework`);
    
    if (framework === 'vanilla') {
      // For vanilla projects, return HTML string for iframe
      return { html: generateVanillaHTML() };
    }
    
    // For React/Next.js projects, convert to Sandpack format
    const sandpackFiles: Record<string, string> = {};
    
    if (files.length === 0) {
      // Return default React app
      return {
        sandpack: {
          '/App.js': `import React, { useState } from 'react';

export default function App() {
  const [message, setMessage] = useState('Hello from Sandpack! 🎉');
  
  return (
    <div style={{
      fontFamily: 'system-ui, sans-serif',
      padding: '2rem',
      textAlign: 'center',
      background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
      minHeight: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      color: 'white'
    }}>
      <div style={{
        background: 'rgba(255, 255, 255, 0.1)',
        padding: '2rem',
        borderRadius: '12px',
        backdropFilter: 'blur(10px)',
        maxWidth: '500px'
      }}>
        <h1 style={{ marginBottom: '1rem', fontSize: '2rem' }}>
          Preview Working! ✅
        </h1>
        <p style={{ marginBottom: '1.5rem', fontSize: '1.1rem' }}>
          {message}
        </p>
        <button
          onClick={() => setMessage(
            message === 'Hello from Sandpack! 🎉' 
              ? 'Button clicked! 🚀' 
              : 'Hello from Sandpack! 🎉'
          )}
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
}`,
          '/package.json': `{
  "name": "react-app",
  "version": "1.0.0",
  "dependencies": {
    "react": "^18.2.0",
    "react-dom": "^18.2.0"
  }
}`
        }
      };
    }
    
    files.forEach(file => {
      let fileName = file.name;
      let content = file.content;
      
      console.log(`[PreviewPanel] Processing file: ${fileName} (${file.language})`);
      
      // Handle different file types and naming conventions
      if (fileName === 'App.js' || fileName === 'App.jsx') {
        fileName = '/App.js';
      } else if (fileName === 'index.js' || fileName === 'main.jsx') {
        fileName = '/index.js';
      } else if (fileName.includes('pages/index') || fileName.includes('App')) {
        fileName = '/App.js';
        
        // Convert Next.js to React if needed
        if (framework === 'nextjs' && content.includes('export default')) {
          console.log('[PreviewPanel] Converting Next.js component to React');
          content = convertNextJSToReact(content, fileName);
        }
      } else if (fileName.endsWith('.css')) {
        fileName = fileName.startsWith('/') ? fileName : `/${fileName}`;
      } else if (fileName === 'package.json') {
        fileName = '/package.json';
        content = ensureReactDependencies(content);
      } else {
        // Add leading slash if not present
        fileName = fileName.startsWith('/') ? fileName : `/${fileName}`;
      }
      
      sandpackFiles[fileName] = content;
      console.log(`[PreviewPanel] Mapped ${file.name} → ${fileName}`);
    });
    
    // Ensure we have required files for React projects
    if (!sandpackFiles['/App.js'] && !sandpackFiles['/index.js']) {
      console.log('[PreviewPanel] Adding default App.js');
      sandpackFiles['/App.js'] = `import React from 'react';

export default function App() {
  return (
    <div style={{ padding: '2rem', fontFamily: 'system-ui' }}>
      <h1>React App</h1>
      <p>Generated from AI team discussion</p>
    </div>
  );
}`;
    }
    
    if (!sandpackFiles['/package.json']) {
      console.log('[PreviewPanel] Adding default package.json');
      sandpackFiles['/package.json'] = `{
  "name": "react-app",
  "version": "1.0.0",
  "dependencies": {
    "react": "^18.2.0",
    "react-dom": "^18.2.0"
  }
}`;
    }
    
    console.log('[PreviewPanel] Final file structure:', Object.keys(sandpackFiles));
    return { sandpack: sandpackFiles };
  }, [files, framework, convertNextJSToReact, ensureReactDependencies, generateVanillaHTML]);

  // Get Sandpack template - memoized for performance
  const sandpackTemplate = useMemo(() => {
    switch (framework) {
      case 'react':
      case 'nextjs':
        return 'react';
      case 'vanilla':
        return 'vanilla';
      default:
        return 'react';
    }
  }, [framework]);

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
    setIsLoading(true);
    setError(null);
    setPreviewKey(prev => prev + 1);
    
    // Reset loading state after a delay
    setTimeout(() => setIsLoading(false), 1000);
  };

  const openInNewTab = () => {
    if (framework === 'vanilla' && processedFiles.html) {
      const newWindow = window.open('', '_blank');
      if (newWindow) {
        newWindow.document.write(processedFiles.html);
        newWindow.document.close();
      }
    } else {
      alert('Open in new tab functionality coming soon for React projects!');
    }
  };

  // Reset selected file index when files change
  useEffect(() => {
    if (selectedFileIndex >= files.length && files.length > 0) {
      setSelectedFileIndex(0);
    }
  }, [files, selectedFileIndex]);

  // Enhanced error boundary for Sandpack and preview issues
  useEffect(() => {
    const handleError = (error: ErrorEvent) => {
      if (error.message.includes('Sandpack') || error.message.includes('Preview')) {
        console.error('[PreviewPanel] Error caught:', error);
        setError(`Preview Error: ${error.message.split('Error: ')[1] || error.message}`);
      }
    };

    const handleUnhandledRejection = (event: PromiseRejectionEvent) => {
      if (event.reason && typeof event.reason === 'string' && event.reason.includes('Sandpack')) {
        console.error('[PreviewPanel] Promise rejection:', event.reason);
        setError(`Preview Loading Error: ${event.reason}`);
      }
    };

    window.addEventListener('error', handleError);
    window.addEventListener('unhandledrejection', handleUnhandledRejection);
    
    return () => {
      window.removeEventListener('error', handleError);
      window.removeEventListener('unhandledrejection', handleUnhandledRejection);
    };
  }, []);

  if (error) {
    return (
      <div className="h-full flex items-center justify-center bg-gradient-to-br from-red-50 to-orange-50">
        <div className="text-center p-6 max-w-md bg-white rounded-xl shadow-lg border border-red-200">
          <AlertTriangle className="w-12 h-12 text-red-500 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-gray-900 mb-2">Preview Error</h3>
          <p className="text-sm text-gray-600 mb-4 bg-gray-50 p-3 rounded-lg border">
            {error}
          </p>
          <div className="space-y-2">
            <button
              onClick={refreshPreview}
              className="w-full px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium"
            >
              Refresh Preview
            </button>
            <button
              onClick={() => setError(null)}
              className="w-full px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition-colors text-sm"
            >
              Dismiss Error
            </button>
          </div>
          <p className="text-xs text-gray-500 mt-4">
            💡 Try refreshing the preview or check the console for more details
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col">
      {/* Minimal Header with Toggle and Actions */}
      <div className="bg-white border-b border-gray-200 px-3 py-2 flex-shrink-0">
        <div className="flex items-center justify-between">
          {/* View Mode Toggle */}
          <div className="flex bg-gray-100 rounded-md p-0.5">
            <button
              onClick={() => setViewMode('preview')}
              className={`flex items-center justify-center gap-1 py-1 px-2 rounded text-xs font-medium transition-all ${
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
              className={`flex items-center justify-center gap-1 py-1 px-2 rounded text-xs font-medium transition-all ${
                viewMode === 'code' 
                  ? 'bg-white text-blue-600 shadow-sm' 
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              <Code className="w-3 h-3" />
              Code Files
            </button>
          </div>

          {/* Action Buttons */}
          <div className="flex gap-1">
            <motion.button
              onClick={refreshPreview}
              className="flex items-center justify-center gap-1 py-1 px-2 bg-gray-600 text-white rounded text-xs font-medium hover:bg-gray-700 transition-colors"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              title="Refresh preview"
            >
              <RefreshCw className="w-3 h-3" />
              Refresh
            </motion.button>
            <motion.button
              onClick={openInNewTab}
              className="flex items-center justify-center gap-1 py-1 px-2 bg-blue-600 text-white rounded text-xs font-medium hover:bg-blue-700 transition-colors"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              title="Open in new tab"
            >
              <ExternalLink className="w-3 h-3" />
              Open
            </motion.button>
          </div>
        </div>
      </div>

        {/* File Navigation for Code View */}
        {viewMode === 'code' && files.length > 0 && (
          <div className="bg-gray-50 border-b border-gray-200 px-3 py-2">
            <div className="text-xs text-gray-600 mb-1 font-medium flex items-center gap-2">
              <Code className="w-3 h-3" />
              Project Files ({files.length})
            </div>
            <div className="space-y-1 max-h-32 overflow-y-auto">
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


      {/* Content Area */}
      <div className="flex-1 overflow-hidden">
        {viewMode === 'preview' ? (
          <div className="h-full bg-gray-100">
            {framework === 'vanilla' ? (
              // Vanilla HTML/CSS/JS preview using iframe
              <div className="bg-white h-full overflow-auto">
                <iframe
                  key={previewKey}
                  className="w-full h-full border-0"
                  title="Website Preview"
                  sandbox="allow-scripts allow-same-origin"
                  srcDoc={processedFiles.html}
                />
              </div>
            ) : (
              // React/Next.js preview using Sandpack
              <div className="h-full">
                {processedFiles.sandpack && (
                  <SandpackProvider
                    key={previewKey}
                    template={sandpackTemplate}
                    files={processedFiles.sandpack}
                    theme="light"
                    options={{
                      showConsole: false,
                      showConsoleButton: false,
                      showRefreshButton: false,
                      editorHeight: '100%',
                      autorun: true,
                      autoReload: true,
                      recompileMode: 'immediate',
                      recompileDelay: 300,
                    }}
                    customSetup={{
                      entry: '/App.jsx'
                    }}
                  >
                    <SandpackLayout>
                      <SandpackPreview 
                        style={{ height: '100%', minHeight: '400px' }}
                        showOpenInCodeSandbox={false}
                        showRefreshButton={false}
                        showNavigator={false}
                      />
                    </SandpackLayout>
                  </SandpackProvider>
                )}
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
                    Ask your AI team to generate some code to see it here!
                  </p>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
});

PreviewPanel.displayName = 'PreviewPanel';