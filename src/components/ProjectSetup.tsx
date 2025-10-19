'use client';

import { useState } from 'react';
import { useChatStore } from '@/store/chatStore';
import { Project } from '@/types';
import { motion } from 'framer-motion';
import { Rocket, Users, Code, Lightbulb, Palette, Zap, Heart, ArrowRight } from 'lucide-react';

export const ProjectSetup = () => {
  const [projectName, setProjectName] = useState('');
  const [projectDescription, setProjectDescription] = useState('');
  const { setProject, project } = useChatStore();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!projectName.trim() || !projectDescription.trim()) return;

    const newProject: Project = {
      id: crypto.randomUUID(),
      name: projectName.trim(),
      description: projectDescription.trim(),
      status: 'planning',
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    setProject(newProject);
  };

  if (project) return null;

  return (
    <motion.div
      className="h-screen bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 flex flex-col overflow-hidden"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
    >
      {/* Hero Section */}
      <div className="flex-1 flex">
        {/* Left Side - Problem & Solution */}
        <div className="flex-1 flex flex-col justify-center px-12 py-8">
          <motion.div
            initial={{ opacity: 0, x: -50 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.6 }}
          >
            <div className="mb-8">
              <div className="inline-flex items-center gap-2 bg-blue-100 text-blue-700 px-4 py-2 rounded-full text-sm font-medium mb-6">
                <Heart className="w-4 h-4" />
                Struggling to find hackathon teammates?
              </div>
              
              <h1 className="text-5xl font-bold text-gray-900 mb-6 leading-tight">
                Meet <span className="text-blue-600">HackMate</span>
                <br />
                Your AI Dream Team
              </h1>
              
              <p className="text-xl text-gray-600 mb-8 leading-relaxed max-w-2xl">
                Skip the stress of finding teammates. Get an instant AI-powered team of experts ready to help you build, design, and ship amazing projects at any hackathon.
              </p>

              <div className="flex items-center gap-4 text-gray-600 mb-8">
                <div className="flex items-center gap-2">
                  <Zap className="w-5 h-5 text-yellow-500" />
                  <span>Instant team formation</span>
                </div>
                <div className="flex items-center gap-2">
                  <Lightbulb className="w-5 h-5 text-orange-500" />
                  <span>Expert guidance 24/7</span>
                </div>
                <div className="flex items-center gap-2">
                  <Code className="w-5 h-5 text-green-500" />
                  <span>Real code generation</span>
                </div>
              </div>
            </div>
          </motion.div>
        </div>

        {/* Right Side - Team & Form */}
        <div className="flex-1 flex flex-col justify-center px-12 py-8">
          <motion.div
            initial={{ opacity: 0, x: 50 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.6, delay: 0.2 }}
          >
            {/* Team Introduction */}
            <div className="mb-8">
              <div className="text-center mb-6">
                <motion.div
                  className="inline-flex items-center justify-center w-20 h-20 bg-blue-100 rounded-full mb-4"
                  initial={{ rotate: -10, scale: 0.8 }}
                  animate={{ rotate: 0, scale: 1 }}
                  transition={{ duration: 0.5, delay: 0.4 }}
                >
                  <Rocket className="w-10 h-10 text-blue-600" />
                </motion.div>
                <h2 className="text-2xl font-bold text-gray-900 mb-2">
                  Your AI Teammates
                </h2>
                <p className="text-gray-600">
                  Each AI specialist brings unique expertise to your project
                </p>
              </div>

              <div className="grid grid-cols-3 gap-4 mb-8">
                <motion.div
                  className="text-center p-6 bg-white rounded-xl shadow-sm border border-blue-100 hover:shadow-md transition-shadow"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.5 }}
                >
                  <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-3">
                    <Users className="w-6 h-6 text-blue-600" />
                  </div>
                  <h3 className="font-bold text-gray-900 mb-1">Alex</h3>
                  <p className="text-sm text-blue-600 font-medium mb-2">Product Manager</p>
                  <p className="text-xs text-gray-500">Strategy, roadmaps, user research & feature planning</p>
                </motion.div>
                
                <motion.div
                  className="text-center p-6 bg-white rounded-xl shadow-sm border border-green-100 hover:shadow-md transition-shadow"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.6 }}
                >
                  <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-3">
                    <Palette className="w-6 h-6 text-green-600" />
                  </div>
                  <h3 className="font-bold text-gray-900 mb-1">Maya</h3>
                  <p className="text-sm text-green-600 font-medium mb-2">Designer</p>
                  <p className="text-xs text-gray-500">UI/UX design, prototypes & visual assets</p>
                </motion.div>
                
                <motion.div
                  className="text-center p-6 bg-white rounded-xl shadow-sm border border-purple-100 hover:shadow-md transition-shadow"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.7 }}
                >
                  <div className="w-12 h-12 bg-purple-100 rounded-full flex items-center justify-center mx-auto mb-3">
                    <Code className="w-6 h-6 text-purple-600" />
                  </div>
                  <h3 className="font-bold text-gray-900 mb-1">Sam</h3>
                  <p className="text-sm text-purple-600 font-medium mb-2">Developer</p>
                  <p className="text-xs text-gray-500">Full-stack development & technical architecture</p>
                </motion.div>
              </div>
            </div>

            {/* Project Form */}
            <motion.div
              className="bg-white rounded-xl shadow-lg p-8 border border-gray-100"
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.8 }}
            >
              <h3 className="text-xl font-bold text-gray-900 mb-6 text-center">
                Ready to start building?
              </h3>
              
              <form onSubmit={handleSubmit} className="space-y-6">
                <div>
                  <label htmlFor="projectName" className="block text-sm font-medium text-gray-700 mb-2">
                    Project Name
                  </label>
                  <input
                    type="text"
                    id="projectName"
                    value={projectName}
                    onChange={(e) => setProjectName(e.target.value)}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                    placeholder="Give your project a catchy name..."
                    required
                  />
                </div>

                <div>
                  <label htmlFor="projectDescription" className="block text-sm font-medium text-gray-700 mb-2">
                    Project Description
                  </label>
                  <textarea
                    id="projectDescription"
                    value={projectDescription}
                    onChange={(e) => setProjectDescription(e.target.value)}
                    rows={3}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none transition-all"
                    placeholder="What problem will you solve? Be specific so your AI team can help effectively!"
                    required
                  />
                </div>

                <motion.button
                  type="submit"
                  className="w-full bg-gradient-to-r from-blue-600 to-purple-600 text-white py-4 px-6 rounded-lg font-semibold hover:from-blue-700 hover:to-purple-700 transition-all flex items-center justify-center gap-2"
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                >
                  Start Building with Your AI Team
                  <ArrowRight className="w-5 h-5" />
                </motion.button>
              </form>
            </motion.div>
          </motion.div>
        </div>
      </div>
    </motion.div>
  );
};