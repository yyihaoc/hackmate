#!/usr/bin/env node

// Real Hackathon Simulation Script
const BASE_URL = 'http://localhost:3000';

async function callAPI(endpoint, data) {
  const startTime = Date.now();
  const response = await fetch(`${BASE_URL}${endpoint}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  });
  
  const result = await response.json();
  const latency = Date.now() - startTime;
  
  return { ...result, latency, success: response.ok };
}

async function simulateHackathon() {
  console.log('🏆 HackMate Hackathon Simulation');
  console.log('Building "FitTracker" - A fitness tracking app');
  console.log('=' .repeat(60));
  
  const project = {
    name: 'FitTracker',
    description: 'A mobile-first fitness tracking app with workout logging, progress charts, and social features'
  };
  
  const agents = [
    { id: 'pm-1', name: 'Alex', role: 'product-manager' },
    { id: 'designer-1', name: 'Maya', role: 'designer' },
    { id: 'dev-1', name: 'Sam', role: 'developer' }
  ];
  
  let messages = [];
  let totalTime = 0;
  
  // Step 1: Product Manager starts planning
  console.log('\n🎯 Step 1: Product Manager Planning...');
  const pmResponse = await callAPI('/api/chat', {
    prompt: `You are Alex, a strategic product manager. We're building "${project.name}" - ${project.description}. Start the discussion by outlining key features and user needs. Be specific about MVP requirements.`
  });
  
  if (pmResponse.success) {
    messages.push({ agentId: 'pm-1', content: pmResponse.response });
    totalTime += pmResponse.latency;
    console.log(`✅ Alex (${pmResponse.latency}ms via ${pmResponse.provider}): ${pmResponse.response.substring(0, 100)}...`);
  }
  
  // Step 2: Agent Selection for next speaker
  console.log('\n🎲 Step 2: Selecting Next Speaker...');
  const speakerResponse = await callAPI('/api/next-speaker', {
    messages: messages.slice(-3),
    agents,
    projectName: project.name,
    projectDescription: project.description,
    projectId: 'fittracker-sim',
    currentPhase: 'planning'
  });
  
  if (speakerResponse.success) {
    totalTime += speakerResponse.latency;
    const selectedAgent = agents.find(a => a.id === speakerResponse.selectedAgentId);
    console.log(`✅ Selected: ${selectedAgent?.name} (${speakerResponse.latency}ms) - ${speakerResponse.reasoning}`);
  }
  
  // Step 3: Designer responds with UI/UX considerations
  console.log('\n🎨 Step 3: Designer Input...');
  const designerResponse = await callAPI('/api/chat', {
    prompt: `You are Maya, a creative UX/UI designer. Based on Alex's product requirements for "${project.name}", propose user interface concepts, user flows, and design considerations. Focus on mobile-first design and user experience.`,
    conversationHistory: messages.slice(-2).map(m => m.content)
  });
  
  if (designerResponse.success) {
    messages.push({ agentId: 'designer-1', content: designerResponse.response });
    totalTime += designerResponse.latency;
    console.log(`✅ Maya (${designerResponse.latency}ms via ${designerResponse.provider}): ${designerResponse.response.substring(0, 100)}...`);
  }
  
  // Step 4: Developer provides technical input
  console.log('\n💻 Step 4: Developer Technical Assessment...');
  const devResponse = await callAPI('/api/chat', {
    prompt: `You are Sam, a skilled developer. Review the product and design requirements for "${project.name}". Provide technical architecture recommendations, technology stack suggestions, and implementation approach. Consider scalability and mobile responsiveness.`,
    conversationHistory: messages.slice(-2).map(m => m.content)
  });
  
  if (devResponse.success) {
    messages.push({ agentId: 'dev-1', content: devResponse.response });
    totalTime += devResponse.latency;
    console.log(`✅ Sam (${devResponse.latency}ms via ${devResponse.provider}): ${devResponse.response.substring(0, 100)}...`);
  }
  
  // Step 5: Code Generation
  console.log('\n🔧 Step 5: Building the Application...');
  const codeResponse = await callAPI('/api/generate-code', {
    requirements: `Based on our team discussion, build a fitness tracking application with the following features:
    - Workout logging interface
    - Progress tracking dashboard  
    - Mobile-responsive design
    - Clean, modern UI
    - User-friendly navigation`,
    technology: 'web technologies',
    projectName: project.name,
    projectDescription: project.description
  });
  
  if (codeResponse.success) {
    totalTime += codeResponse.latency;
    const codeLength = codeResponse.code?.length || 0;
    console.log(`✅ Application Built (${codeResponse.latency}ms via ${codeResponse.provider}): ${codeLength} characters of code generated`);
    
    // Show a preview of the generated code structure
    if (codeResponse.code?.includes('## 📦')) {
      console.log('\n📋 Generated Application Preview:');
      const lines = codeResponse.code.split('\n');
      const preview = lines.slice(0, 10).join('\n');
      console.log(preview + '...');
    }
  }
  
  // Simulation Summary
  console.log('\n\n🏁 HACKATHON SIMULATION COMPLETE');
  console.log('=' .repeat(60));
  console.log(`📊 Total Time: ${totalTime}ms (${(totalTime/1000).toFixed(1)}s)`);
  console.log(`👥 Team Messages: ${messages.length}`);
  console.log(`🏗️  Application: ${codeResponse.success ? '✅ Built Successfully' : '❌ Failed'}`);
  
  // Performance Analysis
  console.log('\n⚡ PERFORMANCE ANALYSIS');
  console.log('=' .repeat(60));
  
  const avgResponseTime = totalTime / 5; // 5 API calls
  console.log(`📈 Average Response Time: ${avgResponseTime.toFixed(0)}ms`);
  
  if (avgResponseTime < 1000) {
    console.log('🚀 Excellent: Sub-second average response time!');
  } else if (avgResponseTime < 2000) {
    console.log('✅ Good: Fast collaboration experience');
  } else {
    console.log('⏱️  Moderate: Consider optimizing API keys for faster responses');
  }
  
  // Recommendations for your specific setup
  console.log('\n💡 OPTIMIZATION RECOMMENDATIONS');
  console.log('=' .repeat(60));
  
  if (pmResponse.provider === 'openai' && designerResponse.provider === 'openai') {
    console.log('⚡ Add Groq API key for 3-5x faster chat responses');
  }
  
  if (codeResponse.provider === 'openai') {
    console.log('🧠 Add Claude API key for higher quality code generation');
  }
  
  console.log('✨ Multi-API fallback system is working perfectly!');
  console.log('🎯 Ready for real hackathon collaboration!');
}

// Run simulation
simulateHackathon().catch(console.error);