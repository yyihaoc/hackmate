'use client';

import { useChatStore } from '@/store/chatStore';
import { AgentCard } from './AgentCard';
import { motion } from 'framer-motion';
import { Users, Trophy } from 'lucide-react';

export const TeamPanel = () => {
  const { agents, currentSpeaker, project } = useChatStore();

  return (
    <div className="h-full flex flex-col bg-white">
      <div className="panel-header">
        <h2 className="panel-title">Team & Project</h2>
        <p className="panel-subtitle">AI team coordination and project overview</p>
      </div>
      <div className="panel-content px-4 py-6 space-y-6">
      {/* Project Info */}
      {project && (
        <motion.div
          className="modern-card p-5 space-section"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <div className="flex items-center gap-2 mb-2">
            <Trophy className="w-5 h-5 text-blue-600" />
            <h3 className="font-semibold text-gray-900">Current Project</h3>
          </div>
          <h4 className="font-medium text-gray-800 mb-1">{project.name}</h4>
          <p className="text-sm text-gray-600 leading-relaxed">
            {project.description}
          </p>
        </motion.div>
      )}


      {/* Team Section */}
      <div>
        <div className="flex items-center gap-2 mb-4">
          <Users className="w-5 h-5 text-gray-600" />
          <h3 className="font-semibold text-gray-900">Your AI Team</h3>
        </div>
        
        <div className="space-y-3 mx-1">
          {agents.map((agent, index) => (
            <motion.div
              key={agent.id}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: index * 0.1 }}
            >
              <AgentCard
                agent={agent}
                isCurrentSpeaker={currentSpeaker === agent.id}
              />
            </motion.div>
          ))}
        </div>
      </div>
      </div>
    </div>
  );
};