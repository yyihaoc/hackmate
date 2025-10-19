'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useChatStore } from '@/store/chatStore';
import { PreviewPanel } from './PreviewPanel';

interface ProjectFile {
  name: string;
  content: string;
  language: string;
}

type ViewMode = 'preview' | 'code';

interface SimplePreviewPanelProps {
  isCollapsed?: boolean;
  onToggleCollapse?: () => void;
}

export const SimplePreviewPanel = ({ 
  isCollapsed: externalIsCollapsed, 
  onToggleCollapse 
}: SimplePreviewPanelProps = {}) => {
  const [viewMode, setViewMode] = useState<ViewMode>('preview');
  const [selectedFileIndex, setSelectedFileIndex] = useState(0);
  const [internalIsCollapsed, setInternalIsCollapsed] = useState(false);
  const [activeMessageId, setActiveMessageId] = useState<string | null>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  
  // Use external collapse state if provided, otherwise use internal
  const isCollapsed = externalIsCollapsed !== undefined ? externalIsCollapsed : internalIsCollapsed;
  const toggleCollapse = onToggleCollapse || (() => setInternalIsCollapsed(!internalIsCollapsed));
  
  const { messages } = useChatStore();

  // Detect framework based on project files
  const detectFramework = (files: ProjectFile[]): 'react' | 'nextjs' | 'vanilla' => {
    // Check for package.json with framework dependencies
    const packageJsonFile = files.find(f => f.name === 'package.json');
    if (packageJsonFile) {
      const content = packageJsonFile.content.toLowerCase();
      if (content.includes('next') || content.includes('nextjs')) {
        return 'nextjs';
      }
      if (content.includes('react')) {
        return 'react';
      }
    }
    
    // Check for Next.js specific files
    const hasNextConfig = files.some(f => f.name.includes('next.config'));
    const hasPagesDir = files.some(f => f.name.startsWith('pages/'));
    if (hasNextConfig || hasPagesDir) {
      return 'nextjs';
    }
    
    // Check for React specific patterns
    const hasReactFiles = files.some(f => 
      f.content.includes('import React') || 
      f.content.includes('from "react"') || 
      f.content.includes('useState') ||
      f.content.includes('useEffect') ||
      f.content.includes('JSX.Element') ||
      (f.name.endsWith('.jsx') || f.name.endsWith('.tsx'))
    );
    if (hasReactFiles) {
      return 'react';
    }
    
    // Default to vanilla for HTML/CSS/JS
    return 'vanilla';
  };

  // Extract project files from a specific message or latest if no specific message
  const extractCodeFromMessage = (targetMessageId?: string) => {
    console.log('[Code Extractor] Looking for code...', { targetMessageId, totalMessages: messages.length });
    
    // If looking for a specific message, find it directly
    if (targetMessageId) {
      const targetMessage = messages.find(msg => msg.id === targetMessageId);
      if (targetMessage) {
        console.log('[Code Extractor] Found target message:', targetMessage.id, 'has files:', !!targetMessage.files);
        
        // Check for structured files first
        if (targetMessage.files && targetMessage.files.length > 0) {
          console.log('[Code Extractor] Using structured files:', targetMessage.files.length);
          return {
            files: targetMessage.files.map(file => ({
              name: file.name,
              content: file.content,
              language: file.language
            })),
            messageId: targetMessage.id,
            agentName: targetMessage.agentId,
            version: targetMessage.codeVersion?.version,
            versionDescription: targetMessage.codeVersion?.description
          };
        }
        
        // Fallback to parsing content
        if (targetMessage.type === 'code') {
          console.log('[Code Extractor] Parsing content for target message');
          const parsedFiles = parseCodeBlocks(targetMessage.content);
          if (parsedFiles.length > 0) {
            return {
              files: parsedFiles,
              messageId: targetMessage.id,
              agentName: targetMessage.agentId,
              version: targetMessage.codeVersion?.version,
              versionDescription: targetMessage.codeVersion?.description
            };
          }
        }
      }
      console.log('[Code Extractor] Target message not found or has no code');
      return { files: [], messageId: null, agentName: null, version: null, versionDescription: null };
    }
    
    // Look through messages in reverse order to find the latest code
    const reversedMessages = messages.slice().reverse();
    console.log('[Code Extractor] Searching through', reversedMessages.length, 'messages');
    
    for (const msg of reversedMessages) {
      console.log('[Code Extractor] Checking message:', msg.id, 'type:', msg.type, 'has files:', !!msg.files);
      
      // Check for structured file format first (from API responses)
      if (msg.files && msg.files.length > 0) {
        console.log('[Code Extractor] Found structured files:', msg.files.length);
        return {
          files: msg.files.map(file => ({
            name: file.name,
            content: file.content,
            language: file.language
          })),
          messageId: msg.id,
          agentName: msg.agentId,
          version: msg.codeVersion?.version,
          versionDescription: msg.codeVersion?.description
        };
      }
      
      // Only process code messages as fallback
      if (msg.type === 'code' && msg.content.includes('```')) {
        console.log('[Code Extractor] Parsing content for code message');
        const parsedFiles = parseCodeBlocks(msg.content);
        if (parsedFiles.length > 0) {
          return {
            files: parsedFiles.sort((a, b) => {
              const order = { 'html': 1, 'css': 2, 'javascript': 3, 'js': 3 };
              return (order[a.language as keyof typeof order] || 4) - (order[b.language as keyof typeof order] || 4);
            }),
            messageId: msg.id,
            agentName: msg.agentId,
            version: msg.codeVersion?.version,
            versionDescription: msg.codeVersion?.description
          };
        }
      }
    }
    
    console.log('[Code Extractor] No code found in any message');
    return { files: [], messageId: null, agentName: null, version: null, versionDescription: null };
  };

  const parseCodeBlocks = (content: string): ProjectFile[] => {
    const files: ProjectFile[] = [];
    
    console.log('[Code Parser] Starting to parse content...');
    console.log('[Code Parser] Content preview:', content.substring(0, 200));
    
    // Primary pattern: #### filename\n```language\ncontent``` (the format we expect)
    const primaryPattern = /####\s+([^\n]+)\s*\n```(\w+)\s*\n([\s\S]*?)```/g;
    let match;
    
    while ((match = primaryPattern.exec(content)) !== null) {
      const fileName = match[1].trim();
      const language = match[2].toLowerCase();
      const fileContent = match[3].trim();
      
      console.log(`[Code Parser] Found file: ${fileName} (${language})`);
      
      if (fileContent && fileContent.length > 10 && !fileContent.includes('[CREATE COMPLETE') && !fileContent.includes('[user file path removed]')) {
        files.push({
          name: fileName,
          content: fileContent,
          language: language === 'js' ? 'javascript' : language
        });
      }
    }
    
    // Fallback pattern 1: Relaxed spacing
    if (files.length === 0) {
      console.log('[Code Parser] Trying fallback pattern 1...');
      const fallbackPattern1 = /####\s*([^\n]+)\s*\n\s*```\s*(\w+)\s*\n([\s\S]*?)```/g;
      
      while ((match = fallbackPattern1.exec(content)) !== null) {
        const fileName = match[1].trim();
        const language = match[2]?.toLowerCase() || getLanguageFromFilename(fileName);
        const fileContent = match[3].trim();
        
        if (fileContent && fileContent.length > 10) {
          files.push({
            name: fileName,
            content: fileContent,
            language: language === 'js' ? 'javascript' : language
          });
        }
      }
    }
    
    // Fallback pattern 2: ### instead of ####
    if (files.length === 0) {
      console.log('[Code Parser] Trying fallback pattern 2...');
      const fallbackPattern2 = /###\s+([^\n]+\.(?:html|css|js|jsx|ts|tsx|json))\s*\n```(\w+)?\s*\n([\s\S]*?)```/g;
      
      while ((match = fallbackPattern2.exec(content)) !== null) {
        const fileName = match[1].trim();
        const language = match[2]?.toLowerCase() || getLanguageFromFilename(fileName);
        const fileContent = match[3].trim();
        
        if (fileContent && fileContent.length > 10) {
          files.push({
            name: fileName,
            content: fileContent,
            language: language === 'js' ? 'javascript' : language
          });
        }
      }
    }
    
    // Fallback pattern 3: Any code blocks with reasonable content
    if (files.length === 0) {
      console.log('[Code Parser] Trying fallback pattern 3...');
      const fallbackPattern3 = /```(\w+)\s*\n([\s\S]*?)```/g;
      let fileIndex = 1;
      
      while ((match = fallbackPattern3.exec(content)) !== null) {
        const language = match[1].toLowerCase();
        const fileContent = match[2].trim();
        
        if (['html', 'css', 'javascript', 'js'].includes(language) && fileContent.length > 20) {
          const extension = language === 'javascript' ? 'js' : language;
          files.push({
            name: `index${fileIndex > 1 ? fileIndex : ''}.${extension}`,
            content: fileContent,
            language: language === 'js' ? 'javascript' : language
          });
          fileIndex++;
        }
      }
    }
    
    console.log(`[Code Parser] Final result: ${files.length} files found`);
    return files;
  };

  // Helper function to determine language from filename
  const getLanguageFromFilename = (filename: string): string => {
    // Handle special framework files
    if (filename.includes('next.config')) return 'javascript';
    if (filename.includes('vite.config')) return 'typescript';
    if (filename.includes('package.json')) return 'json';
    if (filename.includes('tailwind.config')) return 'javascript';
    if (filename.includes('tsconfig.json')) return 'json';
    
    const ext = filename.split('.').pop()?.toLowerCase();
    switch (ext) {
      case 'html': return 'html';
      case 'css': return 'css';
      case 'js': return 'javascript';
      case 'jsx': return 'javascript';
      case 'ts': return 'typescript';
      case 'tsx': return 'typescript';
      case 'json': return 'json';
      case 'vue': return 'vue';
      case 'svelte': return 'javascript';
      case 'py': return 'python';
      case 'yml':
      case 'yaml': return 'yaml';
      case 'md': return 'markdown';
      default: return 'text';
    }
  };


  const codeData = extractCodeFromMessage(activeMessageId || undefined);
  const projectFiles = codeData.files;
  
  // Function to view code from a specific message
  const viewMessageCode = useCallback((messageId: string) => {
    console.log('[Preview Panel] Viewing code from message:', messageId);
    setActiveMessageId(messageId);
    setViewMode('code');
    setSelectedFileIndex(0);
    
    // Scroll to this panel
    const previewPanel = document.querySelector('[data-preview-panel]');
    if (previewPanel) {
      previewPanel.scrollIntoView({ behavior: 'smooth' });
    }
  }, []);
  
  // Expose function to window for ChatMessage button to use
  useEffect(() => {
    (window as { viewMessageCode?: (id: string) => void }).viewMessageCode = viewMessageCode;
    return () => {
      delete (window as { viewMessageCode?: (id: string) => void }).viewMessageCode;
    };
  }, [viewMessageCode]);

  // Extract setup instructions from the latest code message
  const _extractSetupInstructions = () => {
    const reversedMessages = messages.slice().reverse();
    
    for (const msg of reversedMessages) {
      if (msg.content.includes('Setup Instructions') || msg.content.includes('📋')) {
        return msg.content.match(/Setup Instructions[\s\S]*?(?=###|Project Files|$)/i)?.[0];
      }
    }
    
    return null;
  };

  // Generate preview HTML by combining all files
  const generatePreviewHTML = useCallback(() => {
    if (projectFiles.length === 0) {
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

    const htmlFile = projectFiles.find(f => f.language === 'html');
    const cssFile = projectFiles.find(f => f.language === 'css');
    const jsFile = projectFiles.find(f => f.language === 'javascript' || f.language === 'js');
    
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
              <p>Found ${projectFiles.length} file(s) but no HTML structure.</p>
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
        // Replace existing styles
        html = html.replace(/<style[\s\S]*?<\/style>/gi, cssContent);
      } else if (html.includes('<link') && html.includes('.css')) {
        // Replace CSS links with inline styles
        html = html.replace(/<link[^>]*\.css[^>]*>/gi, cssContent);
      } else if (html.includes('</head>')) {
        // Add CSS to head
        html = html.replace('</head>', `    ${cssContent}\n</head>`);
      } else {
        // If no head section, add CSS after opening html tag
        html = html.replace('<html', `<html lang="en">\n<head>\n    ${cssContent}\n</head>`);
      }
    }
    
    // Inject JavaScript if available  
    if (jsFile) {
      const jsContent = `<script>\n${jsFile.content}\n</script>`;
      
      if (html.includes('<script>') && !html.includes('<script src')) {
        // Replace existing inline scripts
        html = html.replace(/<script>[\s\S]*?<\/script>/gi, jsContent);
      } else if (html.includes('<script src')) {
        // Replace external scripts with inline
        html = html.replace(/<script[^>]*src[^>]*><\/script>/gi, jsContent);
      } else if (html.includes('</body>')) {
        // Add JS before closing body
        html = html.replace('</body>', `    ${jsContent}\n</body>`);
      } else {
        // If no body, add script at the end
        html += `\n${jsContent}`;
      }
    }
    
    return html;
  }, [projectFiles]);


  // Update iframe when content changes
  useEffect(() => {
    if (iframeRef.current && viewMode === 'preview') {
      const html = generatePreviewHTML();
      iframeRef.current.src = 'data:text/html;charset=utf-8,' + encodeURIComponent(html);
    }
  }, [projectFiles, viewMode, generatePreviewHTML]);

  // Reset selected file index when files change
  useEffect(() => {
    if (selectedFileIndex >= projectFiles.length && projectFiles.length > 0) {
      setSelectedFileIndex(0);
    }
  }, [projectFiles, selectedFileIndex]);

  if (isCollapsed) {
    return (
      <div className="w-full bg-gray-50 border-l border-gray-200 flex flex-col items-center justify-center h-full">
        <motion.button
          onClick={toggleCollapse}
          className="p-3 text-gray-600 hover:text-gray-900 hover:bg-gray-200 rounded-lg transition-colors mb-2"
          whileHover={{ scale: 1.1 }}
          whileTap={{ scale: 0.9 }}
        >
          <ChevronLeft className="w-6 h-6" />
        </motion.button>
        <div className="transform -rotate-90 text-xs text-gray-500 whitespace-nowrap font-medium">
          Code Preview
        </div>
        <div className="mt-4 w-2 h-2 bg-blue-500 rounded-full animate-pulse"></div>
      </div>
    );
  }

  return (
    <motion.div 
      className="flex-1 bg-white flex flex-col h-full" 
      data-preview-panel
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.3 }}
    >
      {/* Compact Header */}
      <div className="bg-gray-50 border-b border-gray-200 px-3 py-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-semibold text-gray-900">Code Preview</h3>
            {codeData.version && (
              <span className="inline-flex items-center px-1.5 py-0.5 bg-green-100 text-green-700 text-xs font-medium rounded">
                {codeData.version}
              </span>
            )}
            {projectFiles.length > 0 && (
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-blue-50 text-blue-700 text-xs rounded" title={`${projectFiles.length} files: ${projectFiles.filter(f => f.language === 'html').length} HTML, ${projectFiles.filter(f => f.language === 'css').length} CSS, ${projectFiles.filter(f => f.language === 'javascript').length} JS`}>
                <div className="w-1.5 h-1.5 bg-green-500 rounded-full"></div>
                {projectFiles.length} files
              </span>
            )}
          </div>
          <div className="flex items-center gap-1">
            {activeMessageId && (
              <motion.button
                onClick={() => {
                  setActiveMessageId(null);
                  setSelectedFileIndex(0);
                }}
                className="px-1.5 py-0.5 text-xs bg-blue-100 text-blue-700 hover:bg-blue-200 rounded transition-colors"
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                title="View latest version"
              >
                Latest
              </motion.button>
            )}
            <motion.button
              onClick={toggleCollapse}
              className="p-1 text-gray-600 hover:text-gray-900 hover:bg-gray-200 rounded transition-colors"
              whileHover={{ scale: 1.1 }}
              whileTap={{ scale: 0.9 }}
              title="Collapse preview panel"
            >
              <ChevronRight className="w-3 h-3" />
            </motion.button>
          </div>
        </div>
      </div>

      {/* Live Preview Content */}
      <div className="flex-1 overflow-hidden">
        <PreviewPanel
          files={projectFiles}
          framework={detectFramework(projectFiles)}
          messageId={codeData.messageId || undefined}
          version={codeData.version || undefined}
          versionDescription={codeData.versionDescription || undefined}
        />
      </div>
    </motion.div>
  );
};