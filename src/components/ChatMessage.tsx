'use client';

import { Message, Agent } from '@/types';
import { motion } from 'framer-motion';
import { formatDistanceToNow } from 'date-fns';
import { Code, Eye, File, Palette } from 'lucide-react';
import { CodeArtifact } from './CodeArtifact';

interface ChatMessageProps {
  message: Message;
  agent?: Agent;
  isUser?: boolean;
}

// Component to display design artifacts with visual elements
const DesignArtifactDisplay = ({ content }: { content: string }) => {
  // Parse color palette from content
  const parseColorPalette = (content: string) => {
    const colors: { [key: string]: string } = {};
    const colorRegex = /\*\*(\w+):\*\* (#[A-Fa-f0-9]{6})/g;
    let match;
    
    while ((match = colorRegex.exec(content)) !== null) {
      colors[match[1].toLowerCase()] = match[2];
    }
    
    return colors;
  };

  const colors = parseColorPalette(content);
  const hasColorPalette = Object.keys(colors).length > 0;

  return (
    <div className="bg-gradient-to-r from-purple-50 to-pink-50 border border-purple-200 rounded-lg p-4">
      <div className="flex items-center gap-3 mb-3">
        <div className="w-10 h-10 bg-purple-100 rounded-lg flex items-center justify-center">
          <Palette className="w-5 h-5 text-purple-600" />
        </div>
        <div>
          <h3 className="font-medium text-gray-900">Design Artifact</h3>
          <p className="text-sm text-gray-600">Visual design elements generated</p>
        </div>
      </div>

      {/* Color Palette Visual Display */}
      {hasColorPalette && (
        <div className="mb-4">
          <h4 className="text-sm font-medium text-gray-900 mb-2">Color Palette</h4>
          <div className="flex flex-wrap gap-2">
            {Object.entries(colors).map(([name, hex]) => (
              <div key={name} className="flex items-center gap-2">
                <div 
                  className="w-8 h-8 rounded-lg border-2 border-white shadow-sm"
                  style={{ backgroundColor: hex }}
                  title={`${name}: ${hex}`}
                />
                <span className="text-xs text-gray-600 capitalize">{name}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Design Content */}
      <div className="text-gray-700 leading-relaxed whitespace-pre-wrap text-sm">
        {content}
      </div>
    </div>
  );
};

export const ChatMessage = ({ message, agent, isUser = false }: ChatMessageProps) => {
  const isCodeMessage = message.type === 'code';
  const isDeveloperCodeMessage = isCodeMessage && agent?.role === 'developer';
  
  // Detect if content contains multiple files (project structure)
  const isMultiFileProject = (content: string) => {
    // Check for multiple file headers (#### filename)
    const fileHeaders = content.match(/####\s+[\w\-\.\/]+\s*\n```/g);
    return fileHeaders && fileHeaders.length > 1;
  };

  // Check if content is a project vs single code block
  // Prefer structured data if available, otherwise fall back to content parsing
  const isProjectStructure = isCodeMessage && (
    (message.files && message.files.length > 1) || 
    isMultiFileProject(message.content)
  );

  // Detect framework from files for CodeArtifact
  const detectFramework = (): 'react' | 'nextjs' | 'vanilla' => {
    if (!message.files) return 'vanilla';
    
    const hasPackageJson = message.files.some(f => f.name === 'package.json');
    if (hasPackageJson) {
      const packageJson = message.files.find(f => f.name === 'package.json');
      if (packageJson?.content.toLowerCase().includes('next')) return 'nextjs';
      if (packageJson?.content.toLowerCase().includes('react')) return 'react';
    }
    
    const hasNextConfig = message.files.some(f => f.name.includes('next.config'));
    const hasPagesDir = message.files.some(f => f.name.startsWith('pages/'));
    if (hasNextConfig || hasPagesDir) return 'nextjs';
    
    const hasReactFiles = message.files.some(f => 
      f.content.includes('import React') || 
      f.content.includes('from "react"') || 
      f.content.includes('useState') ||
      (f.name.endsWith('.jsx') || f.name.endsWith('.tsx'))
    );
    if (hasReactFiles) return 'react';
    
    return 'vanilla';
  };

  // Generate artifact title from project name or message content
  const getArtifactTitle = () => {
    const baseTitle = message.projectName || 'Code Project';
    const version = message.codeVersion?.version;
    
    if (version) {
      // Add change type to title for improvements
      const changeType = message.codeVersion?.changeType;
      if (changeType === 'improvement') {
        return `${baseTitle} ${version} (Enhanced)`;
      } else if (changeType === 'feedback') {
        return `${baseTitle} ${version} (Updated)`;
      } else if (changeType === 'refactor') {
        return `${baseTitle} ${version} (Refactored)`;
      } else {
        return `${baseTitle} ${version}`;
      }
    }
    
    return baseTitle;
  };

  return (
    <motion.div
      className={`flex gap-3 p-4 rounded-lg ${
        isUser 
          ? 'bg-gray-100 ml-8' 
          : message.type === 'deliverable'
          ? 'bg-green-50 border-l-4 border-green-500'
          : message.type === 'code'
          ? 'bg-blue-50 border-l-4 border-blue-500'
          : 'bg-white border border-gray-200'
      }`}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
    >
      {!isUser && agent && (
        <div
          className="w-10 h-10 rounded-full flex items-center justify-center text-lg flex-shrink-0"
          style={{ backgroundColor: `${agent.color}20` }}
        >
          {agent.avatar}
        </div>
      )}
      
      {isUser && (
        <div className="w-10 h-10 rounded-full bg-blue-500 flex items-center justify-center text-white flex-shrink-0">
          You
        </div>
      )}

      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-1">
          <span className="font-medium text-gray-900">
            {isUser ? 'You' : agent?.name}
          </span>
          {!isUser && agent && (
            <span className="text-xs text-gray-500 capitalize">
              {agent.role.replace('-', ' ')}
            </span>
          )}
          {message.type === 'deliverable' && (
            <span className="px-2 py-1 bg-green-100 text-green-800 text-xs rounded-full">
              Deliverable
            </span>
          )}
          {message.type === 'code' && (
            <span className="px-2 py-1 bg-blue-100 text-blue-800 text-xs rounded-full">
              Code Generated
            </span>
          )}
          {message.type === 'design' && (
            <span className="px-2 py-1 bg-purple-100 text-purple-800 text-xs rounded-full">
              Design Artifact
            </span>
          )}
          <span className="text-xs text-gray-400">
            {formatDistanceToNow(message.timestamp, { addSuffix: true })}
          </span>
        </div>
        
        {isCodeMessage ? (
          <div className="space-y-3">
            {/* Clean summary without raw code blocks */}
            <div className="text-gray-700 leading-relaxed">
              {message.content.split('```')[0].split('#### ')[0].trim() || 
               `I've generated ${message.files?.length || 'a'} file${message.files?.length !== 1 ? 's' : ''} for the project.`}
            </div>
            
            {/* Code preview button instead of inline display */}
            <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-lg p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
                    <Code className="w-5 h-5 text-blue-600" />
                  </div>
                  <div>
                    <h3 className="font-medium text-gray-900">
                      {message.projectName || `Code by ${agent?.name}`}
                    </h3>
                    <p className="text-sm text-gray-600">
                      {message.files ? 
                        `${message.files.length} file${message.files.length !== 1 ? 's' : ''} generated` :
                        isProjectStructure ? 'Project files available' : 'Code generated'
                      }
                    </p>
                  </div>
                </div>
                <button 
                  onClick={() => {
                    // Call the preview panel function to show this specific message's code
                    if ((window as { viewMessageCode?: (id: string) => void }).viewMessageCode) {
                      (window as { viewMessageCode: (id: string) => void }).viewMessageCode(message.id);
                    } else {
                      // Fallback: just scroll to preview panel
                      const previewPanel = document.querySelector('[data-preview-panel]');
                      if (previewPanel) {
                        previewPanel.scrollIntoView({ behavior: 'smooth' });
                      }
                    }
                  }}
                  className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm font-medium"
                >
                  <Eye className="w-4 h-4" />
                  View in Code Preview
                </button>
              </div>
              
              {/* Quick file summary */}
              {message.files && message.files.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {message.files.slice(0, 3).map((file, index) => (
                    <span 
                      key={index}
                      className="inline-flex items-center gap-1 px-2 py-1 bg-white border border-blue-200 rounded text-xs text-gray-700"
                    >
                      <File className="w-3 h-3" />
                      {file.name}
                    </span>
                  ))}
                  {message.files.length > 3 && (
                    <span className="inline-flex items-center px-2 py-1 bg-white border border-blue-200 rounded text-xs text-gray-500">
                      +{message.files.length - 3} more
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>
        ) : isDeveloperCodeMessage && message.files && message.files.length > 0 ? (
          <div className="space-y-3">
            {/* Developer's explanation/summary - cleaned of all code content */}
            <div className="text-gray-700 leading-relaxed">
              {(() => {
                // Clean the content more thoroughly to remove all code-related text
                let cleanContent = message.content;
                
                // Remove everything from first ``` to end of message
                cleanContent = cleanContent.split('```')[0];
                
                // Remove file headers like "#### filename"
                cleanContent = cleanContent.split('#### ')[0];
                
                // Remove "Here is" or "Here are" introductory phrases for code
                cleanContent = cleanContent.replace(/Here\s+(is|are)\s+.*$/gim, '');
                
                // Remove common code introduction patterns
                cleanContent = cleanContent.replace(/Here's?\s+.*code.*$/gim, '');
                cleanContent = cleanContent.replace(/Below\s+.*code.*$/gim, '');
                cleanContent = cleanContent.replace(/The\s+following.*$/gim, '');
                
                // Remove empty lines and trim
                cleanContent = cleanContent.replace(/\n\s*\n/g, '\n').trim();
                
                // If content is too short or empty, provide a default message
                if (cleanContent.length < 10) {
                  return `I've created a code artifact with ${message.files.length} file${message.files.length !== 1 ? 's' : ''}.`;
                }
                
                return cleanContent;
              })()}
            </div>
            
            {/* Code Artifact */}
            <CodeArtifact
              title={getArtifactTitle()}
              framework={detectFramework()}
              files={message.files}
              version={message.codeVersion}
              onViewCode={() => {
                if ((window as { viewMessageCode?: (id: string) => void }).viewMessageCode) {
                  (window as { viewMessageCode: (id: string) => void }).viewMessageCode(message.id);
                } else {
                  const previewPanel = document.querySelector('[data-preview-panel]');
                  if (previewPanel) {
                    previewPanel.scrollIntoView({ behavior: 'smooth' });
                  }
                }
              }}
              agentName={agent?.name}
            />
          </div>
        ) : message.type === 'design' ? (
          <div className="space-y-3">
            <DesignArtifactDisplay content={message.content} />
          </div>
        ) : (
          <div className="text-gray-700 leading-relaxed whitespace-pre-wrap">
            {message.content}
          </div>
        )}
      </div>
    </motion.div>
  );
};