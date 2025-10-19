'use client';

import { Agent } from '@/types';
import { motion } from 'framer-motion';

interface AgentCardProps {
  agent: Agent;
  isCurrentSpeaker?: boolean;
}

export const AgentCard = ({ agent, isCurrentSpeaker = false }: AgentCardProps) => {
  return (
    <motion.div
      className={`relative p-4 rounded-xl border transition-all duration-300 ${
        isCurrentSpeaker
          ? 'border-blue-400 bg-blue-50 shadow-lg'
          : agent.isActive
          ? 'border-gray-200 bg-white shadow-sm'
          : 'border-gray-150 bg-gray-50'
      }`}
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ scale: 1.01 }}
    >
      {/* Status indicator */}
      <div className="absolute top-2 right-2">
        <div
          className={`w-3 h-3 rounded-full ${
            isCurrentSpeaker
              ? 'bg-blue-500 animate-pulse'
              : agent.isActive
              ? 'bg-green-500'
              : 'bg-gray-300'
          }`}
        />
      </div>

      {/* Agent info */}
      <div className="flex items-center gap-3 mb-3">
        <div
          className="w-12 h-12 rounded-full flex items-center justify-center text-2xl"
          style={{ backgroundColor: `${agent.color}20` }}
        >
          {agent.avatar}
        </div>
        <div>
          <h3 className="font-semibold text-gray-900">{agent.name}</h3>
          <p className="text-sm text-gray-600 capitalize">
            {agent.role.replace('-', ' ')}
          </p>
        </div>
      </div>

      {/* Role Description - Simplified */}
      <p className="text-xs text-gray-500">
        {agent.role === 'product-manager' && 'Defines requirements and priorities'}
        {agent.role === 'designer' && 'Creates user experience and visual design'}
        {agent.role === 'developer' && 'Builds applications and implements features'}
      </p>

      {/* Current speaker indicator */}
      {isCurrentSpeaker && (
        <motion.div
          className="mt-3 flex items-center gap-2 text-blue-600"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
        >
          <div className="w-2 h-2 bg-blue-500 rounded-full animate-pulse" />
          <span className="text-xs font-medium">Speaking...</span>
        </motion.div>
      )}
    </motion.div>
  );
};