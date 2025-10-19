'use client';

import { useState, useEffect } from 'react';

interface APIStats {
  openai: { available: boolean; latency: number };
  groq: { available: boolean; latency: number };
  claude: { available: boolean; latency: number };
}

export const APIStatus = () => {
  const [stats, setStats] = useState<APIStats | null>(null);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const updateStats = async () => {
      try {
        const response = await fetch('/api/status');
        if (response.ok) {
          const currentStats = await response.json();
          setStats(currentStats);
        }
      } catch (error) {
        console.error('Failed to fetch API status:', error);
        // Fallback stats when API fails
        setStats({
          openai: { available: false, latency: 0 },
          groq: { available: false, latency: 0 },
          claude: { available: false, latency: 0 }
        });
      }
    };

    updateStats();
    const interval = setInterval(updateStats, 5000); // Update every 5 seconds

    return () => clearInterval(interval);
  }, []);

  if (!stats) return null;

  const getLatencyColor = (latency: number) => {
    if (latency < 500) return 'text-green-500';
    if (latency < 2000) return 'text-yellow-500';
    return 'text-red-500';
  };

  const getLatencyLabel = (latency: number) => {
    if (latency < 500) return 'Ultra Fast';
    if (latency < 2000) return 'Fast';
    return 'Normal';
  };

  return (
    <div className="fixed bottom-4 right-4 z-50">
      {/* Toggle Button */}
      <button
        onClick={() => setIsVisible(!isVisible)}
        className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-2 rounded-lg shadow-lg transition-all duration-200 mb-2 flex items-center gap-2"
      >
        <div className="flex gap-1">
          <div className={`w-2 h-2 rounded-full ${stats.groq.available ? 'bg-green-400' : 'bg-gray-400'}`}></div>
          <div className={`w-2 h-2 rounded-full ${stats.claude.available ? 'bg-blue-400' : 'bg-gray-400'}`}></div>
          <div className={`w-2 h-2 rounded-full ${stats.openai.available ? 'bg-orange-400' : 'bg-gray-400'}`}></div>
        </div>
        API Status
      </button>

      {/* Status Panel */}
      {isVisible && (
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-xl p-4 min-w-72 border border-gray-200 dark:border-gray-700">
          <h3 className="font-semibold text-gray-900 dark:text-white mb-3 text-sm">
            🚀 Multi-API System Status
          </h3>
          
          <div className="space-y-3">
            {/* Groq - Speed */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className={`w-3 h-3 rounded-full ${stats.groq.available ? 'bg-green-500' : 'bg-gray-400'}`}></div>
                <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                  Groq ⚡
                </span>
                <span className="text-xs text-gray-500 dark:text-gray-400">Speed</span>
              </div>
              <div className="text-right">
                <div className={`text-xs font-medium ${getLatencyColor(stats.groq.latency)}`}>
                  {getLatencyLabel(stats.groq.latency)}
                </div>
                <div className="text-xs text-gray-500 dark:text-gray-400">
                  {stats.groq.latency}ms
                </div>
              </div>
            </div>

            {/* Claude - Quality */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className={`w-3 h-3 rounded-full ${stats.claude.available ? 'bg-blue-500' : 'bg-gray-400'}`}></div>
                <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                  Claude 🧠
                </span>
                <span className="text-xs text-gray-500 dark:text-gray-400">Quality</span>
              </div>
              <div className="text-right">
                <div className={`text-xs font-medium ${getLatencyColor(stats.claude.latency)}`}>
                  {getLatencyLabel(stats.claude.latency)}
                </div>
                <div className="text-xs text-gray-500 dark:text-gray-400">
                  {stats.claude.latency}ms
                </div>
              </div>
            </div>

            {/* OpenAI - Fallback */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className={`w-3 h-3 rounded-full ${stats.openai.available ? 'bg-orange-500' : 'bg-gray-400'}`}></div>
                <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                  OpenAI 🔄
                </span>
                <span className="text-xs text-gray-500 dark:text-gray-400">Fallback</span>
              </div>
              <div className="text-right">
                <div className={`text-xs font-medium ${getLatencyColor(stats.openai.latency)}`}>
                  {getLatencyLabel(stats.openai.latency)}
                </div>
                <div className="text-xs text-gray-500 dark:text-gray-400">
                  {stats.openai.latency}ms
                </div>
              </div>
            </div>
          </div>

          <div className="mt-3 pt-3 border-t border-gray-200 dark:border-gray-600">
            <div className="text-xs text-gray-500 dark:text-gray-400 space-y-1">
              <div>• Groq: Llama 3.3 (ultra-fast chat)</div>
              <div>• Claude: Sonnet 4.5 (world's best coding)</div>
              <div>• OpenAI: GPT-4o (strategic & fallback)</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};