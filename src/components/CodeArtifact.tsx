'use client';

import { useState } from 'react';
import { motion } from 'framer-motion';
import { 
  Code2, 
  Play, 
  FileText, 
  Layers,
  Sparkles,
  GitBranch,
  Clock
} from 'lucide-react';

interface ProjectFile {
  name: string;
  content: string;
  language: string;
}

interface CodeVersion {
  version: string;
  description: string;
  changeType?: 'initial' | 'improvement' | 'feedback' | 'refactor';
  timestamp: Date;
}

interface CodeArtifactProps {
  title: string;
  framework: 'react' | 'nextjs' | 'vanilla';
  files: ProjectFile[];
  version?: CodeVersion;
  onViewCode: () => void;
  agentName?: string;
}

export const CodeArtifact = ({ 
  title, 
  framework, 
  files, 
  version, 
  onViewCode, 
  agentName 
}: CodeArtifactProps) => {
  const [isHovered, setIsHovered] = useState(false);

  // Get framework-specific styling and icons
  const getFrameworkConfig = () => {
    switch (framework) {
      case 'react':
        return {
          icon: '⚛️',
          gradient: 'from-blue-500 to-cyan-500',
          bgGradient: 'from-blue-50 to-cyan-50',
          borderColor: 'border-blue-200',
          name: 'React'
        };
      case 'nextjs':
        return {
          icon: '▲',
          gradient: 'from-gray-800 to-gray-600',
          bgGradient: 'from-gray-50 to-slate-50',
          borderColor: 'border-gray-200',
          name: 'Next.js'
        };
      case 'vanilla':
        return {
          icon: '🌐',
          gradient: 'from-orange-500 to-red-500',
          bgGradient: 'from-orange-50 to-red-50',
          borderColor: 'border-orange-200',
          name: 'HTML/CSS/JS'
        };
      default:
        return {
          icon: '💻',
          gradient: 'from-purple-500 to-indigo-500',
          bgGradient: 'from-purple-50 to-indigo-50',
          borderColor: 'border-purple-200',
          name: 'Code'
        };
    }
  };

  const config = getFrameworkConfig();

  // Get change type styling
  const getChangeTypeConfig = (changeType?: string) => {
    switch (changeType) {
      case 'initial':
        return { color: 'text-green-600', bg: 'bg-green-100', label: 'Initial' };
      case 'improvement':
        return { color: 'text-blue-600', bg: 'bg-blue-100', label: 'Enhanced' };
      case 'feedback':
        return { color: 'text-purple-600', bg: 'bg-purple-100', label: 'Updated' };
      case 'refactor':
        return { color: 'text-orange-600', bg: 'bg-orange-100', label: 'Refactored' };
      default:
        return { color: 'text-gray-600', bg: 'bg-gray-100', label: 'Code' };
    }
  };

  const changeConfig = getChangeTypeConfig(version?.changeType);

  // Calculate total file size
  const totalSize = files.reduce((acc, file) => acc + file.content.length, 0);
  const sizeInKB = Math.round(totalSize / 1024) || 1;

  return (
    <motion.div
      className={`relative overflow-hidden rounded-xl bg-gradient-to-br ${config.bgGradient} border ${config.borderColor} transition-all duration-300 hover:shadow-lg hover:shadow-black/5 backdrop-blur-sm`}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
    >
      {/* Glassmorphism overlay */}
      <div className="absolute inset-0 bg-white/60 backdrop-blur-sm" />
      
      {/* Animated background particles */}
      <motion.div 
        className="absolute inset-0 opacity-30"
        animate={{ 
          background: isHovered 
            ? 'radial-gradient(circle at 50% 50%, rgba(59, 130, 246, 0.1) 0%, transparent 50%)'
            : 'radial-gradient(circle at 0% 0%, rgba(59, 130, 246, 0.05) 0%, transparent 50%)'
        }}
        transition={{ duration: 0.5 }}
      />
      
      <div className="relative p-6">
        {/* Header */}
        <div className="flex items-start justify-between mb-4">
          <div className="flex items-center gap-3">
            {/* Framework Icon */}
            <motion.div 
              className={`w-12 h-12 rounded-xl bg-gradient-to-br ${config.gradient} flex items-center justify-center text-white text-xl font-bold shadow-lg`}
              whileHover={{ scale: 1.05, rotate: 5 }}
              transition={{ type: "spring", stiffness: 400, damping: 10 }}
            >
              {config.icon}
            </motion.div>
            
            <div>
              <h3 className="text-lg font-bold text-gray-900 leading-tight">
                {title}
              </h3>
              <div className="flex items-center gap-2 mt-1">
                <span className="text-sm text-gray-600 font-medium">
                  {config.name}
                </span>
                {version && (
                  <>
                    <span className="text-gray-400">•</span>
                    <span className={`px-2 py-1 text-xs font-bold rounded-full ${changeConfig.bg} ${changeConfig.color}`}>
                      {version.version}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-2">
            <motion.button
              onClick={onViewCode}
              className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-indigo-600 to-purple-600 text-white rounded-lg font-medium text-sm hover:from-indigo-700 hover:to-purple-700 transition-all duration-200 shadow-lg hover:shadow-xl"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
            >
              <Play className="w-4 h-4" />
              View Artifact
            </motion.button>
          </div>
        </div>

        {/* Version Info */}
        {version && version.description && (
          <div className="mb-4 p-3 bg-white/70 rounded-lg border border-white/20">
            <div className="flex items-center gap-2 mb-1">
              <GitBranch className="w-4 h-4 text-gray-500" />
              <span className="text-sm font-medium text-gray-700">
                {changeConfig.label} Release
              </span>
              <span className="text-xs text-gray-500">
                by {agentName || 'Developer'}
              </span>
            </div>
            <p className="text-sm text-gray-600">{version.description}</p>
          </div>
        )}

        {/* File Stats */}
        <div className="grid grid-cols-3 gap-4 mb-4">
          <div className="bg-white/70 rounded-lg p-3 text-center border border-white/20">
            <div className="flex items-center justify-center gap-1 mb-1">
              <FileText className="w-4 h-4 text-gray-500" />
              <span className="text-lg font-bold text-gray-900">{files.length}</span>
            </div>
            <span className="text-xs text-gray-600 font-medium">
              File{files.length !== 1 ? 's' : ''}
            </span>
          </div>
          
          <div className="bg-white/70 rounded-lg p-3 text-center border border-white/20">
            <div className="flex items-center justify-center gap-1 mb-1">
              <Layers className="w-4 h-4 text-gray-500" />
              <span className="text-lg font-bold text-gray-900">{sizeInKB}</span>
            </div>
            <span className="text-xs text-gray-600 font-medium">KB</span>
          </div>
          
          <div className="bg-white/70 rounded-lg p-3 text-center border border-white/20">
            <div className="flex items-center justify-center gap-1 mb-1">
              <Sparkles className="w-4 h-4 text-gray-500" />
              <span className="text-lg font-bold text-gray-900">Live</span>
            </div>
            <span className="text-xs text-gray-600 font-medium">Preview</span>
          </div>
        </div>

        {/* File List Preview */}
        <div className="space-y-2">
          <div className="flex items-center gap-2 mb-2">
            <Code2 className="w-4 h-4 text-gray-500" />
            <span className="text-sm font-medium text-gray-700">Project Files</span>
          </div>
          
          <div className="grid grid-cols-2 gap-2 max-h-20 overflow-hidden">
            {files.slice(0, 4).map((file, index) => (
              <div 
                key={index}
                className="flex items-center gap-2 px-3 py-2 bg-white/70 rounded-lg border border-white/20 text-xs"
              >
                <div className={`w-2 h-2 rounded-full ${
                  file.language === 'html' ? 'bg-orange-500' :
                  file.language === 'css' ? 'bg-blue-500' :
                  file.language === 'javascript' || file.language === 'jsx' ? 'bg-yellow-500' :
                  file.language === 'typescript' || file.language === 'tsx' ? 'bg-blue-600' :
                  'bg-gray-500'
                }`} />
                <span className="truncate font-medium text-gray-700">{file.name}</span>
              </div>
            ))}
            {files.length > 4 && (
              <div className="flex items-center justify-center px-3 py-2 bg-white/70 rounded-lg border border-white/20 text-xs text-gray-500 font-medium">
                +{files.length - 4} more
              </div>
            )}
          </div>
        </div>

        {/* Timestamp */}
        {version?.timestamp && (
          <div className="flex items-center gap-2 mt-4 pt-3 border-t border-white/20">
            <Clock className="w-3 h-3 text-gray-400" />
            <span className="text-xs text-gray-500">
              Created {version.timestamp.toLocaleString()}
            </span>
          </div>
        )}
      </div>

      {/* Hover Effects */}
      <motion.div
        className="absolute inset-0 rounded-xl bg-gradient-to-br from-transparent via-white/5 to-white/10 opacity-0 pointer-events-none"
        animate={{ opacity: isHovered ? 1 : 0 }}
        transition={{ duration: 0.3 }}
      />
    </motion.div>
  );
};