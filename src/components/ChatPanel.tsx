'use client';

import { useState, useRef, useEffect } from 'react';
import { useChatStore } from '@/store/chatStore';
import { useDiscussion } from '@/hooks/useDiscussion';
import { useAutoBuild } from '@/hooks/useAutoBuild';
import { useMemoryStatus } from '@/hooks/useMemoryStatus';
import { ChatMessage } from './ChatMessage';
import { motion, AnimatePresence } from 'framer-motion';
import { Send, Play, Pause, RotateCcw, Zap, Square, AlertTriangle } from 'lucide-react';

export const ChatPanel = () => {
  const [userInput, setUserInput] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);
  
  const {
    messages,
    agents,
    isDiscussionActive,
    clearChat,
  } = useChatStore();
  
  const {
    isLoading,
    startDiscussion,
    continueDiscussion,
    pauseDiscussion,
    addUserMessage,
    canStart,
    canContinue,
  } = useDiscussion();

  const {
    isAutoBuildActive,
    autoBuildPhase,
    currentStep,
    consensusReached,
    bugsDetected,
    codeValidationStatus,
    startAutoBuild,
    stopAutoBuild,
    canStart: canStartAutoBuild,
  } = useAutoBuild();

  const {
    isConfigured: isMemoryConfigured,
    isLoading: isMemoryLoading,
    canStore,
    canRetrieve,
    errors: memoryErrors,
    isWorking: isMemoryWorking
  } = useMemoryStatus();

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleUserSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!userInput.trim()) return;
    
    addUserMessage(userInput);
    setUserInput('');
    
    // Auto-start discussion if not active and user provides input
    if (!isDiscussionActive && !isAutoBuildActive && canStart) {
      console.log('[Auto-Start] User provided input while discussion inactive - starting discussion');
      setTimeout(() => {
        startDiscussion();
      }, 500); // Small delay to allow user message to be processed
    }
  };

  const handleStartDiscussion = () => {
    startDiscussion();
  };

  const handleContinueDiscussion = () => {
    continueDiscussion();
  };

  return (
    <div className="flex flex-col h-full bg-white">
      <div className="panel-header">
        <h2 className="panel-title">Team Discussion</h2>
        <p className="panel-subtitle">AI team collaboration and conversation</p>
      </div>
      {/* Control Panel */}
      <div className="bg-white border-b border-gray-200 px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            {/* Primary Status - Only show the most important one */}
            {isAutoBuildActive ? (
              <div className="flex items-center gap-2 px-3 py-1 bg-green-50 border border-green-200 rounded-lg">
                <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                <span className="text-sm text-green-700 font-medium">
                  Auto-Build: {autoBuildPhase.charAt(0).toUpperCase() + autoBuildPhase.slice(1)}
                </span>
                {currentStep && currentStep.includes('Duplicate') && (
                  <span className="text-xs text-amber-600 bg-amber-100 px-2 py-1 rounded">
                    Paused
                  </span>
                )}
              </div>
            ) : consensusReached ? (
              <div className="flex items-center gap-1 px-3 py-1 bg-green-50 border border-green-200 rounded-lg">
                <span className="text-sm text-green-700 font-medium">✓ Team Consensus</span>
              </div>
            ) : bugsDetected.length > 0 ? (
              <div className="flex items-center gap-1 px-3 py-1 bg-red-50 border border-red-200 rounded-lg">
                <span className="text-sm text-red-700 font-medium">
                  {bugsDetected.length} Issue{bugsDetected.length > 1 ? 's' : ''} Found
                </span>
              </div>
            ) : null}
            
            {/* Memory Status - Simplified */}
            {!isMemoryLoading && !isMemoryWorking && (
              <div className="flex items-center gap-1 px-2 py-1 bg-gray-100 rounded" title={memoryErrors.join(', ') || 'Add MEM0_API_KEY to enable memory'}>
                <AlertTriangle className="w-3 h-3 text-gray-500" />
                <span className="text-xs text-gray-600">Memory Off</span>
              </div>
            )}
          </div>
          
          <div className="flex items-center gap-2">
            {/* Auto-Build Button */}
            {canStartAutoBuild && !isAutoBuildActive && (
              <motion.button
                onClick={startAutoBuild}
                className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-purple-600 to-pink-600 text-white rounded-lg hover:from-purple-700 hover:to-pink-700 transition-all shadow-lg"
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
              >
                <Zap className="w-4 h-4" />
                Auto-Build Project
              </motion.button>
            )}
            
            {/* Stop Auto-Build */}
            {isAutoBuildActive && (
              <motion.button
                onClick={stopAutoBuild}
                className="flex items-center gap-2 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
              >
                <Square className="w-4 h-4" />
                Stop Auto-Build
              </motion.button>
            )}
            
            {/* Manual Discussion Controls */}
            {!isAutoBuildActive && (
              <>
                {canStart && (
                  <motion.button
                    onClick={handleStartDiscussion}
                    className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    disabled={isLoading}
                  >
                    <Play className="w-4 h-4" />
                    Start Discussion
                  </motion.button>
                )}
                
                {isDiscussionActive && (
                  <motion.button
                    onClick={pauseDiscussion}
                    className="flex items-center gap-2 px-4 py-2 bg-orange-600 text-white rounded-lg hover:bg-orange-700 transition-colors"
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                  >
                    <Pause className="w-4 h-4" />
                    Pause
                  </motion.button>
                )}
                
                {canContinue && (
                  <motion.button
                    onClick={handleContinueDiscussion}
                    className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    disabled={isLoading}
                  >
                    <Play className="w-4 h-4" />
                    Continue
                  </motion.button>
                )}
              </>
            )}
            
            <motion.button
              onClick={clearChat}
              className="flex items-center gap-2 px-3 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition-colors"
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
            >
              <RotateCcw className="w-4 h-4" />
              Reset
            </motion.button>
          </div>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-6 space-y-4">
        <AnimatePresence>
          {/* Regular completed messages */}
          {messages.map((message) => {
            const agent = agents.find(a => a.id === message.agentId);
            const isUser = message.agentId === 'user';
            
            return (
              <ChatMessage
                key={message.id}
                message={message}
                agent={agent}
                isUser={isUser}
              />
            );
          })}
          
        </AnimatePresence>
        
        {isLoading && (
          <motion.div
            className="flex items-center gap-3 p-4 bg-blue-50 rounded-lg"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
          >
            <div className="w-6 h-6 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
            <span className="text-blue-700">AI teammate is thinking...</span>
          </motion.div>
        )}
        
        <div ref={messagesEndRef} />
      </div>

      {/* User Input */}
      <div className="bg-white border-t border-gray-200 p-6">
        <form onSubmit={handleUserSubmit} className="flex gap-2">
          <input
            type="text"
            value={userInput}
            onChange={(e) => setUserInput(e.target.value)}
            placeholder={isAutoBuildActive ? "Auto-build in progress... (You can still interrupt)" : "Jump into the conversation..."}
            className="flex-1 px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
            disabled={isAutoBuildActive && !userInput.trim()}
          />
          <motion.button
            type="submit"
            className="px-4 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50"
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            disabled={!userInput.trim()}
          >
            <Send className="w-4 h-4" />
          </motion.button>
        </form>
        
        {/* Enhanced Auto-Build Progress */}
        {isAutoBuildActive && currentStep && (
          <div className={`mt-2 p-3 rounded border ${
            currentStep.includes('Duplicate') 
              ? 'bg-amber-50 border-amber-200' 
              : 'bg-blue-50 border-blue-200'
          }`}>
            <div className={`text-xs font-medium ${
              currentStep.includes('Duplicate')
                ? 'text-amber-700'
                : 'text-blue-700'
            }`}>
              {currentStep}
            </div>
            {currentStep.includes('Duplicate') && (
              <div className="mt-2 flex items-center gap-2">
                <button
                  onClick={startAutoBuild}
                  className="text-xs bg-blue-600 text-white px-2 py-1 rounded hover:bg-blue-700 transition-colors"
                >
                  Resume Auto-Build
                </button>
                <span className="text-xs text-amber-600">
                  💡 Try adjusting requirements or adding new discussion to continue
                </span>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};