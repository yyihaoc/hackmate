#!/usr/bin/env node

// Multi-API Performance Testing Script
const BASE_URL = 'http://localhost:3002';

async function testAPI(endpoint, data, description) {
  const startTime = Date.now();
  try {
    const response = await fetch(`${BASE_URL}${endpoint}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    
    const result = await response.json();
    const totalTime = Date.now() - startTime;
    
    console.log(`\n🧪 ${description}`);
    console.log(`📊 Results:`);
    console.log(`   Provider: ${result.provider || 'N/A'}`);
    console.log(`   API Latency: ${result.latency || 'N/A'}ms`);
    console.log(`   Total Time: ${totalTime}ms`);
    console.log(`   Status: ${response.ok ? '✅ Success' : '❌ Failed'}`);
    
    if (result.error) {
      console.log(`   Error: ${result.error}`);
    }
    
    return { 
      provider: result.provider, 
      latency: result.latency, 
      totalTime,
      success: response.ok 
    };
  } catch (error) {
    console.log(`\n🧪 ${description}`);
    console.log(`❌ Request Failed: ${error.message}`);
    return { success: false, error: error.message };
  }
}

async function runPerformanceTests() {
  console.log('🚀 HackMate Multi-API Performance Testing (October 2025 Models)');
  console.log('=' .repeat(60));
  console.log('🎯 Testing Latest Models:');
  console.log('   • Groq: Llama 3.3 (ultra-fast)');
  console.log('   • Claude: Sonnet 4.5 (world\'s best coding)');
  console.log('   • OpenAI: GPT-4o (strategic & fallback)');
  console.log('=' .repeat(60));
  
  const results = {};
  
  // Test 1: Fast Chat (Groq → OpenAI fallback)
  results.chat = await testAPI('/api/chat', {
    prompt: 'Hello! Please respond quickly for speed testing.'
  }, 'Fast Chat API (Groq → OpenAI fallback)');
  
  // Test 2: Agent Selection (Groq → OpenAI fallback)
  results.agentSelection = await testAPI('/api/next-speaker', {
    messages: [
      { agentId: 'pm-1', content: 'Let us start planning our app.' },
      { agentId: 'designer-1', content: 'I think we need a clean UI design.' }
    ],
    agents: [
      { id: 'pm-1', name: 'Alex', role: 'product-manager' },
      { id: 'designer-1', name: 'Maya', role: 'designer' },
      { id: 'dev-1', name: 'Sam', role: 'developer' }
    ],
    projectName: 'TaskMaster',
    projectDescription: 'A productivity app for task management',
    projectId: 'test-123',
    currentPhase: 'discussion'
  }, 'Agent Selection API (Groq → OpenAI fallback)');
  
  // Test 3: Code Generation (Claude Sonnet 4.5 → OpenAI fallback)
  results.codeGeneration = await testAPI('/api/generate-code', {
    requirements: 'Create a responsive todo application with add, edit, delete, and mark complete functionality',
    technology: 'web technologies',
    projectName: 'TodoMaster',
    projectDescription: 'A modern todo application with clean UI and full CRUD operations'
  }, 'Code Generation API (Claude Sonnet 4.5 → OpenAI fallback)');
  
  // Performance Summary
  console.log('\n\n📈 PERFORMANCE SUMMARY');
  console.log('=' .repeat(50));
  
  const chatTime = results.chat.success ? results.chat.totalTime : 'Failed';
  const agentTime = results.agentSelection.success ? results.agentSelection.totalTime : 'Failed';
  const codeTime = results.codeGeneration.success ? results.codeGeneration.totalTime : 'Failed';
  
  console.log(`💬 Fast Chat:          ${chatTime}ms (${results.chat.provider || 'N/A'})`);
  console.log(`🎯 Agent Selection:    ${agentTime}ms (${results.agentSelection.provider || 'N/A'})`);
  console.log(`🔧 Code Generation:    ${codeTime}ms (${results.codeGeneration.provider || 'N/A'})`);
  
  // API Status
  console.log('\n🔌 API STATUS');
  console.log('=' .repeat(50));
  
  const providers = new Set([
    results.chat.provider,
    results.agentSelection.provider,
    results.codeGeneration.provider
  ]);
  
  providers.forEach(provider => {
    if (provider) {
      console.log(`✅ ${provider.toUpperCase()}: Working`);
    }
  });
  
  // Recommendations
  console.log('\n💡 RECOMMENDATIONS');
  console.log('=' .repeat(50));
  
  if (results.chat.provider === 'openai') {
    console.log('⚡ Add Groq API key for Llama 3.3 ultra-fast responses (< 200ms)');
  }
  
  if (results.codeGeneration.provider === 'openai') {
    console.log('🧠 Add Claude API key for Sonnet 4.5 world-class coding quality');
  }
  
  console.log('\n✨ Multi-API system is working with automatic fallbacks!');
}

// Run the tests
runPerformanceTests().catch(console.error);