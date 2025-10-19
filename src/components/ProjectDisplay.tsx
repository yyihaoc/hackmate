'use client';

import { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronRight, ChevronDown, File, Folder, Copy, Download, Play, Check, FileText, Code, Palette, Settings, Image } from 'lucide-react';

interface ProjectFile {
  name: string;
  content: string;
  language: string;
}

interface ProjectDisplayProps {
  content: string;
  title?: string;
  files?: ProjectFile[]; // Optional structured files data
  setupInstructions?: string; // Optional structured setup instructions
}

export const ProjectDisplay = ({ content, title = "Generated Project", files: structuredFiles, setupInstructions }: ProjectDisplayProps) => {
  const [selectedFile, setSelectedFile] = useState<string | null>(null);
  const [expandedFolders, setExpandedFolders] = useState<Set<string>>(new Set());
  const [copied, setCopied] = useState(false);
  const [isRunning, setIsRunning] = useState(false);

  // Use structured files if available, otherwise parse from content
  const projectFiles = useMemo(() => {
    if (structuredFiles && structuredFiles.length > 0) {
      return structuredFiles;
    }
    
    // Fallback to parsing content
    const files: ProjectFile[] = [];
    
    // Extract file sections using markdown headers and code blocks
    const filePattern = /####\s+([^\n]+)\n```(\w+)\n([\s\S]*?)```/g;
    let match;
    
    while ((match = filePattern.exec(content)) !== null) {
      const fileName = match[1].trim();
      const language = match[2] || 'text';
      const fileContent = match[3].trim();
      
      if (fileContent && !fileContent.includes('[') && !fileContent.includes('TODO')) {
        files.push({
          name: fileName,
          content: fileContent,
          language: language.toLowerCase()
        });
      }
    }
    
    return files;
  }, [structuredFiles, content]);

  // Organize files into folder structure
  const fileStructure = useMemo(() => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const structure: Record<string, any> = {};
    
    projectFiles.forEach(file => {
      const parts = file.name.split('/');
      let current = structure;
      
      for (let i = 0; i < parts.length - 1; i++) {
        const folder = parts[i];
        if (!current[folder]) {
          current[folder] = { type: 'folder', children: {} };
        }
        current = current[folder].children;
      }
      
      const fileName = parts[parts.length - 1];
      current[fileName] = { 
        type: 'file', 
        file: file 
      };
    });
    
    return structure;
  }, [projectFiles]);

  const toggleFolder = (folderPath: string) => {
    const newExpanded = new Set(expandedFolders);
    if (newExpanded.has(folderPath)) {
      newExpanded.delete(folderPath);
    } else {
      newExpanded.add(folderPath);
    }
    setExpandedFolders(newExpanded);
  };

  // Helper function to get file icon based on file type
  const getFileIcon = (fileName: string, language: string) => {
    const extension = fileName.split('.').pop()?.toLowerCase();
    
    switch (extension) {
      case 'html':
      case 'htm':
        return <Code className="w-4 h-4 text-orange-500" />;
      case 'css':
      case 'scss':
      case 'sass':
      case 'less':
        return <Palette className="w-4 h-4 text-blue-500" />;
      case 'js':
      case 'jsx':
      case 'mjs':
        return <FileText className="w-4 h-4 text-yellow-500" />;
      case 'ts':
      case 'tsx':
        return <FileText className="w-4 h-4 text-blue-600" />;
      case 'json':
      case 'xml':
        return <Settings className="w-4 h-4 text-gray-500" />;
      case 'md':
      case 'txt':
        return <FileText className="w-4 h-4 text-gray-600" />;
      case 'png':
      case 'jpg':
      case 'jpeg':
      case 'gif':
      case 'svg':
        return <Image className="w-4 h-4 text-green-500" />;
      case 'py':
        return <Code className="w-4 h-4 text-green-600" />;
      case 'php':
        return <Code className="w-4 h-4 text-purple-500" />;
      default:
        // Fallback to language detection
        if (language === 'html') return <Code className="w-4 h-4 text-orange-500" />;
        if (language === 'css') return <Palette className="w-4 h-4 text-blue-500" />;
        if (language === 'javascript') return <FileText className="w-4 h-4 text-yellow-500" />;
        if (language === 'typescript') return <FileText className="w-4 h-4 text-blue-600" />;
        if (language === 'json') return <Settings className="w-4 h-4 text-gray-500" />;
        if (language === 'python') return <Code className="w-4 h-4 text-green-600" />;
        if (language === 'php') return <Code className="w-4 h-4 text-purple-500" />;
        return <File className="w-4 h-4 text-gray-500" />;
    }
  };

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const renderFileTree = (structure: Record<string, any>, basePath = '', level = 0) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return Object.entries(structure).map(([name, item]: [string, any]) => {
      const fullPath = basePath ? `${basePath}/${name}` : name;
      const isExpanded = expandedFolders.has(fullPath);
      
      if (item.type === 'folder') {
        return (
          <div key={fullPath} className={`ml-${level * 4}`}>
            <motion.div
              className="flex items-center gap-2 py-1 px-2 hover:bg-gray-100 rounded cursor-pointer"
              onClick={() => toggleFolder(fullPath)}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
            >
              {isExpanded ? (
                <ChevronDown className="w-4 h-4 text-gray-600" />
              ) : (
                <ChevronRight className="w-4 h-4 text-gray-600" />
              )}
              <Folder className="w-4 h-4 text-blue-500" />
              <span className="text-sm font-medium text-gray-700">{name}</span>
            </motion.div>
            
            <AnimatePresence>
              {isExpanded && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.2 }}
                >
                  {renderFileTree(item.children, fullPath, level + 1)}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        );
      } else {
        const isSelected = selectedFile === fullPath;
        return (
          <motion.div
            key={fullPath}
            className={`ml-${level * 4} flex items-center gap-2 py-1 px-2 rounded cursor-pointer ${
              isSelected ? 'bg-blue-100 border-l-2 border-blue-500' : 'hover:bg-gray-50'
            }`}
            onClick={() => setSelectedFile(fullPath)}
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
          >
            {getFileIcon(name, item.file.language)}
            <span className={`text-sm ${isSelected ? 'font-medium text-blue-700' : 'text-gray-700'}`}>
              {name}
            </span>
            <span className="ml-auto text-xs text-gray-400">
              {item.file.language.toUpperCase()}
            </span>
          </motion.div>
        );
      }
    });
  };

  const selectedFileData = useMemo(() => {
    if (!selectedFile) return null;
    return projectFiles.find(file => file.name === selectedFile || file.name.endsWith(selectedFile));
  }, [selectedFile, projectFiles]);

  const handleCopy = async () => {
    if (selectedFileData) {
      await navigator.clipboard.writeText(selectedFileData.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleDownload = () => {
    if (selectedFileData) {
      const blob = new Blob([selectedFileData.content], { type: 'text/plain' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = selectedFileData.name.split('/').pop() || 'file.txt';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }
  };

  const handleDownloadAll = () => {
    // Create a zip-like download of all files (simplified as individual downloads)
    projectFiles.forEach(file => {
      const blob = new Blob([file.content], { type: 'text/plain' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = file.name.replace('/', '_');
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    });
  };

  const handleRun = () => {
    setIsRunning(true);
    
    // Find the main HTML file
    const htmlFile = projectFiles.find(file => 
      file.name.toLowerCase().includes('index.html') || file.language === 'html'
    );
    
    if (htmlFile) {
      const newWindow = window.open('', '_blank');
      if (newWindow) {
        // Replace relative CSS/JS links with the actual content
        let htmlContent = htmlFile.content;
        
        // Inject CSS
        const cssFile = projectFiles.find(file => file.language === 'css');
        if (cssFile) {
          htmlContent = htmlContent.replace(
            /<link[^>]*href="[^"]*\.css"[^>]*>/g,
            `<style>${cssFile.content}</style>`
          );
        }
        
        // Inject JS
        const jsFile = projectFiles.find(file => file.language === 'javascript');
        if (jsFile) {
          htmlContent = htmlContent.replace(
            /<script[^>]*src="[^"]*\.js"[^>]*><\/script>/g,
            `<script>${jsFile.content}</script>`
          );
        }
        
        newWindow.document.write(htmlContent);
        newWindow.document.close();
      }
    }
    
    setTimeout(() => setIsRunning(false), 1000);
  };

  // Auto-select first file if none selected
  if (projectFiles.length > 0 && !selectedFile) {
    setSelectedFile(projectFiles[0].name);
  }

  if (projectFiles.length === 0) {
    return (
      <div className="bg-gray-100 rounded-lg p-4">
        <p className="text-gray-600">No code files detected in the generated content.</p>
      </div>
    );
  }

  return (
    <motion.div
      className="bg-white rounded-lg shadow-lg overflow-hidden border"
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.3 }}
    >
      {/* Header */}
      <div className="bg-gray-800 px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="flex gap-2">
            <div className="w-3 h-3 bg-red-500 rounded-full"></div>
            <div className="w-3 h-3 bg-yellow-500 rounded-full"></div>
            <div className="w-3 h-3 bg-green-500 rounded-full"></div>
          </div>
          <span className="text-gray-300 text-sm font-medium">{title}</span>
          <span className="px-2 py-1 bg-blue-600 text-blue-100 text-xs rounded">
            {projectFiles.length} Files
          </span>
        </div>
        
        <div className="flex items-center gap-2">
          {selectedFileData && (
            <>
              <motion.button
                onClick={handleCopy}
                className="p-2 text-gray-400 hover:text-white hover:bg-gray-700 rounded transition-colors"
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                title="Copy file content"
              >
                {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              </motion.button>
              
              <motion.button
                onClick={handleDownload}
                className="p-2 text-gray-400 hover:text-white hover:bg-gray-700 rounded transition-colors"
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                title="Download file"
              >
                <Download className="w-4 h-4" />
              </motion.button>
            </>
          )}
          
          <motion.button
            onClick={handleDownloadAll}
            className="px-3 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 transition-colors text-xs"
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
          >
            Download All
          </motion.button>
          
          <motion.button
            onClick={handleRun}
            disabled={isRunning}
            className="flex items-center gap-2 px-3 py-2 bg-green-600 text-white rounded hover:bg-green-700 disabled:opacity-50 transition-colors"
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
          >
            <Play className="w-4 h-4" />
            {isRunning ? 'Running...' : 'Run'}
          </motion.button>
        </div>
      </div>
      
      {/* Setup Instructions */}
      {setupInstructions && (
        <div className="bg-blue-50 border-b px-4 py-3">
          <div className="text-sm text-blue-800">
            <strong>Setup Instructions:</strong>
            <div className="mt-1 text-blue-700 whitespace-pre-line">
              {setupInstructions.replace(/### 🚀[^#]*/g, '').trim()}
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex h-96">
        {/* File Explorer */}
        <div className="w-1/3 bg-gray-50 border-r overflow-y-auto p-3">
          <h3 className="text-sm font-semibold text-gray-700 mb-2">Project Files</h3>
          <div className="space-y-1">
            {renderFileTree(fileStructure)}
          </div>
        </div>
        
        {/* Code Viewer */}
        <div className="flex-1 flex flex-col">
          {selectedFileData ? (
            <>
              <div className="bg-gray-100 px-4 py-2 border-b">
                <span className="text-sm font-medium text-gray-700">
                  {selectedFileData.name}
                </span>
                <span className="ml-2 px-2 py-1 bg-gray-200 text-gray-600 text-xs rounded">
                  {selectedFileData.language.toUpperCase()}
                </span>
              </div>
              <div className="flex-1 overflow-auto p-4 bg-gray-900">
                <pre className="text-gray-300 text-sm leading-relaxed">
                  <code>{selectedFileData.content}</code>
                </pre>
              </div>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center text-gray-500">
              Select a file to view its content
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
};