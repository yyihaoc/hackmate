'use client';

import { useState, useEffect, useMemo, useCallback } from 'react';
import { 
  SandpackProvider, 
  SandpackLayout, 
  SandpackFileExplorer, 
  SandpackCodeEditor, 
  SandpackPreview
} from '@codesandbox/sandpack-react';
import { RefreshCw, ExternalLink, Code, Eye, AlertTriangle } from 'lucide-react';
import { motion } from 'framer-motion';

interface ProjectFile {
  name: string;
  content: string;
  language: string;
}

interface SandpackPreviewProps {
  files: ProjectFile[];
  framework: 'react' | 'nextjs' | 'vanilla';
  messageId?: string;
  version?: string;
  versionDescription?: string;
}

export const SandpackPreviewComponent = ({ 
  files, 
  framework, 
  messageId, 
  version, 
  versionDescription 
}: SandpackPreviewProps) => {
  const [viewMode, setViewMode] = useState<'preview' | 'code'>('preview');
  const [previewKey, setPreviewKey] = useState(0);
  const [error, setError] = useState<string | null>(null);

  // Helper function to convert Next.js components to React
  const convertNextJSToReact = useCallback((content: string, fileName: string): string => {
    console.log(`[Sandpack] Converting Next.js content in ${fileName}`);
    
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
    
    // Ensure React import
    if (!converted.includes('import React')) {
      converted = `import React from 'react';\n\n${converted}`;
    }
    
    console.log(`[Sandpack] Converted Next.js to React (${converted.length} chars)`);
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
      console.warn('[Sandpack] Failed to parse package.json, using default');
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

  // Convert project files to Sandpack format
  const sandpackFiles = useMemo(() => {
    console.log('[Sandpack] Converting files:', files.map(f => f.name));
    
    if (files.length === 0) {
      // Return default React app
      return {
        '/App.js': `import React, { useState } from 'react';

export default function App() {
  const [message, setMessage] = useState('Hello, Sandpack! 🎉');
  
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
          React Preview Working! ✅
        </h1>
        <p style={{ marginBottom: '1.5rem', fontSize: '1.1rem' }}>
          {message}
        </p>
        <button
          onClick={() => setMessage(
            message === 'Hello, Sandpack! 🎉' 
              ? 'Button clicked! 🚀' 
              : 'Hello, Sandpack! 🎉'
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
      };
    }
    
    const sandpackFileMap: Record<string, string> = {};
    
    files.forEach(file => {
      let fileName = file.name;
      let content = file.content;
      
      console.log(`[Sandpack] Processing file: ${fileName} (${file.language})`);
      
      // Handle different file types and naming conventions
      if (framework === 'react' || framework === 'nextjs') {
        // Map common React file names to Sandpack conventions
        if (fileName === 'App.js' || fileName === 'App.jsx') {
          fileName = '/App.js';
        } else if (fileName === 'index.js' || fileName === 'main.jsx') {
          fileName = '/index.js';
        } else if (fileName.includes('pages/index') || fileName.includes('App')) {
          fileName = '/App.js';
          
          // Convert Next.js to React if needed
          if (framework === 'nextjs' && content.includes('export default')) {
            console.log('[Sandpack] Converting Next.js component to React');
            content = convertNextJSToReact(content, fileName);
          }
        } else if (fileName.endsWith('.css')) {
          fileName = fileName.startsWith('/') ? fileName : `/${fileName}`;
        } else if (fileName === 'package.json') {
          fileName = '/package.json';
          // Ensure React dependencies
          content = ensureReactDependencies(content);
        } else {
          // Add leading slash if not present
          fileName = fileName.startsWith('/') ? fileName : `/${fileName}`;
        }
      } else {
        // For vanilla projects, keep original names but add leading slash
        fileName = fileName.startsWith('/') ? fileName : `/${fileName}`;
      }
      
      sandpackFileMap[fileName] = content;
      console.log(`[Sandpack] Mapped ${file.name} → ${fileName}`);
    });
    
    // Ensure we have required files for React projects
    if (framework === 'react' || framework === 'nextjs') {
      if (!sandpackFileMap['/App.js'] && !sandpackFileMap['/index.js']) {
        console.log('[Sandpack] Adding default App.js');
        sandpackFileMap['/App.js'] = `import React from 'react';

export default function App() {
  return (
    <div style={{ padding: '2rem', fontFamily: 'system-ui' }}>
      <h1>React App</h1>
      <p>Generated from AI team discussion</p>
    </div>
  );
}`;
      }
      
      if (!sandpackFileMap['/package.json']) {
        console.log('[Sandpack] Adding default package.json');
        sandpackFileMap['/package.json'] = `{
  "name": "react-app",
  "version": "1.0.0",
  "dependencies": {
    "react": "^18.2.0",
    "react-dom": "^18.2.0"
  }
}`;
      }
    }
    
    console.log('[Sandpack] Final file structure:', Object.keys(sandpackFileMap));
    return sandpackFileMap;
  }, [files, framework, convertNextJSToReact, ensureReactDependencies]);

  // Get Sandpack template
  const getSandpackTemplate = () => {
    switch (framework) {
      case 'react':
      case 'nextjs':
        return 'react';
      case 'vanilla':
        return 'vanilla';
      default:
        return 'react';
    }
  };

  const refreshPreview = () => {
    setPreviewKey(prev => prev + 1);
    setError(null);
  };

  const openInNewTab = () => {
    // Sandpack doesn't have built-in new tab functionality
    // Could implement by creating a CodeSandbox from the files
    alert('Open in new tab functionality coming soon for Sandpack preview!');
  };

  // Error boundary for Sandpack
  useEffect(() => {
    const handleError = (error: ErrorEvent) => {
      if (error.message.includes('Sandpack')) {
        console.error('[Sandpack] Error caught:', error);
        setError(error.message);
      }
    };

    window.addEventListener('error', handleError);
    return () => window.removeEventListener('error', handleError);
  }, []);

  if (error) {
    return (
      <div className="h-full flex items-center justify-center bg-gray-50">
        <div className="text-center p-6 max-w-md">
          <AlertTriangle className="w-12 h-12 text-red-500 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-gray-900 mb-2">Sandpack Error</h3>
          <p className="text-sm text-gray-600 mb-4">{error}</p>
          <button
            onClick={refreshPreview}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
          >
            Try Again
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="bg-gray-50 border-b border-gray-200 p-4 flex-shrink-0">
        <div className="flex items-center justify-between mb-3">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-semibold text-gray-900">Sandpack Preview</h3>
              {version && (
                <span className="inline-flex items-center px-2 py-1 bg-blue-100 text-blue-800 text-xs font-medium rounded-full">
                  {version}
                </span>
              )}
              <span className={`inline-flex items-center px-2 py-1 text-xs font-medium rounded-full ${
                framework === 'react' ? 'bg-blue-100 text-blue-800' :
                framework === 'nextjs' ? 'bg-gray-100 text-gray-800' :
                'bg-orange-100 text-orange-800'
              }`}>
                {framework === 'nextjs' ? 'Next.js→React' : framework.toUpperCase()}
              </span>
            </div>
            {messageId && (
              <div className="flex items-center gap-2 mt-1">
                <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                <p className="text-xs text-gray-600">
                  Sandpack live preview - Better React compatibility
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
            Code Editor
          </button>
        </div>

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

      {/* Sandpack Content */}
      <div className="flex-1 overflow-hidden">
        <SandpackProvider
          key={previewKey}
          template={getSandpackTemplate()}
          files={sandpackFiles}
          theme="light"
          options={{
            showConsole: true,
            showConsoleButton: true,
            showRefreshButton: true,
            editorHeight: '100%',
            autorun: true,
            autoReload: true,
            recompileMode: 'immediate',
            recompileDelay: 300,
          }}
        >
          {viewMode === 'preview' ? (
            <SandpackLayout>
              <SandpackPreview 
                style={{ height: '100%' }}
                showOpenInCodeSandbox={false}
                showRefreshButton={true}
              />
            </SandpackLayout>
          ) : (
            <SandpackLayout>
              <SandpackFileExplorer style={{ width: '200px' }} />
              <SandpackCodeEditor 
                style={{ flex: 1, height: '100%' }}
                showTabs={true}
                showLineNumbers={true}
                wrapContent={true}
              />
            </SandpackLayout>
          )}
        </SandpackProvider>
      </div>
    </div>
  );
};