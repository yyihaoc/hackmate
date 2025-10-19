import { Agent } from '@/types';

/**
 * Validates and cleans agent responses to prevent role-playing impersonation
 */
export function validateAndCleanResponse(
  response: string, 
  agentName: string, 
  agents: Agent[]
): string | null {
  if (!response || response.trim().length === 0) {
    console.error(`[Validation] Empty response received for ${agentName}`);
    return null;
  }
  
  // Get other agent names (excluding the current agent)
  const otherAgentNames = agents
    .filter(a => a.name !== agentName)
    .map(a => a.name);
  
  // Detect role-playing patterns where agent impersonates teammates OR themselves
  const allAgentNames = agents.map(a => a.name);
  const rolePlayingPatterns = [
    // Start-of-message impersonation (original patterns)
    new RegExp(`^(${otherAgentNames.join('|')}):\\s*`, 'i'),  // Starts with different teammate name and colon
    new RegExp(`^"(${otherAgentNames.join('|')}):\\s*`, 'i'), // Starts with quoted teammate name
    new RegExp(`^\\*(${otherAgentNames.join('|')})\\*:\\s*`, 'i'), // Starts with bolded teammate name
    new RegExp(`^${agentName}:\\s*`, 'i'), // Starts with their own name and colon
    
    // Mid-message impersonation (enhanced patterns to catch the screenshot case)
    new RegExp(`\\b(${otherAgentNames.join('|')}):\\s+[^\\n]*`, 'gi'), // Teammate dialogue with content
    new RegExp(`"(${otherAgentNames.join('|')}):\\s*[^"]*"`, 'gi'), // Quoted teammate dialogue
    new RegExp(`\\*(${otherAgentNames.join('|')})\\*:\\s*`, 'gi'), // Bolded teammate name anywhere
    new RegExp(`\\b${agentName}:\\s+`, 'gi'), // Self-impersonation anywhere in message
    
    // Additional patterns to catch specific cases like "Sam: That's a great idea, Maya..."
    new RegExp(`(${otherAgentNames.join('|')}):\\s*That's`, 'gi'), // "Name: That's..." pattern
    new RegExp(`(${otherAgentNames.join('|')}):\\s*I\\s+(think|agree|like|love)`, 'gi'), // "Name: I think/agree..." pattern
    new RegExp(`(${otherAgentNames.join('|')}):\\s*Great`, 'gi'), // "Name: Great..." pattern
    new RegExp(`(${otherAgentNames.join('|')}):\\s*Perfect`, 'gi'), // "Name: Perfect..." pattern
    new RegExp(`(${otherAgentNames.join('|')}):\\s*Yes`, 'gi'), // "Name: Yes..." pattern
    
    // Specific pattern from the screenshot: "Sam: That's a great idea, Maya..."
    new RegExp(`(${otherAgentNames.join('|')}):\\s*That's\\s+a\\s+great\\s+idea`, 'gi'),
  ];
  
  // Detect self-questioning patterns
  const selfQuestioningPatterns = [
    new RegExp(`\\b${agentName},\\s+(?:can you|could you|would you|what|how|why|when|where)\\b`, 'i'), // "Sam, can you..."
    new RegExp(`\\b${agentName}\\s+and\\s+\\w+,\\s+(?:can|could|would|what|how|why)\\b`, 'i'), // "Sam and Alex, can..."
    new RegExp(`\\b\\w+\\s+and\\s+${agentName},\\s+(?:can|could|would|what|how|why)\\b`, 'i'), // "Alex and Sam, can..."
  ];
  
  let cleanedResponse = response;
  let hasRolePlaying = false;
  let hasSelfQuestioning = false;
  
  // Check for role-playing patterns with enhanced detection
  for (const pattern of rolePlayingPatterns) {
    const matches = cleanedResponse.match(pattern);
    if (matches) {
      // For global patterns, we might have multiple matches
      const isGlobalPattern = pattern.flags.includes('g');
      const matchCount = isGlobalPattern ? matches.length : 1;
      
      console.warn(`[IMPERSONATION DETECTED] ${agentName} has ${matchCount} impersonation instance(s)!`);
      console.warn(`[IMPERSONATION] Pattern matched: ${pattern.source}`);
      console.warn(`[IMPERSONATION] Original response: "${cleanedResponse.substring(0, 200)}..."`);
      
      // For severe cases (multiple impersonations or mid-message dialogue), reject the entire message
      if (matchCount > 1 || isGlobalPattern) {
        console.error(`[VALIDATION] Severe impersonation detected (${matchCount} instances) - rejecting entire message from ${agentName}`);
        return null;
      }
      
      // For single impersonation at start, try to clean it
      const match = matches[0];
      const impersonatedName = match.match(/\b(Alex|Maya|Sam)\b/i)?.[1] || 'unknown';
      
      if (impersonatedName.toLowerCase() === agentName.toLowerCase()) {
        console.warn(`[SELF-IMPERSONATION] ${agentName} speaking as themselves with colon syntax`);
      } else {
        console.warn(`[TEAMMATE-IMPERSONATION] ${agentName} speaking as ${impersonatedName}`);
      }
      
      // Only clean if it's a start-of-message pattern (safe to strip)
      if (pattern.source.startsWith('^')) {
        cleanedResponse = cleanedResponse.replace(pattern, '').trim();
        hasRolePlaying = true;
        console.log(`[VALIDATION] Cleaned start-of-message impersonation: "${cleanedResponse.substring(0, 100)}..."`);
      } else {
        // Mid-message impersonation is too complex to clean safely - reject
        console.error(`[VALIDATION] Mid-message impersonation cannot be safely cleaned - rejecting message from ${agentName}`);
        return null;
      }
      break;
    }
  }
  
  // Check for self-questioning patterns
  for (const pattern of selfQuestioningPatterns) {
    if (pattern.test(cleanedResponse)) {
      console.warn(`[SELF-QUESTIONING DETECTED] ${agentName} is asking questions to themselves or including themselves in question lists!`);
      console.warn(`[SELF-QUESTIONING] Original response: "${cleanedResponse.substring(0, 100)}..."`);
      hasSelfQuestioning = true;
      
      // For self-questioning, we'll reject the entire message as it can't be easily cleaned
      console.error(`[VALIDATION] Rejecting message from ${agentName} due to self-questioning`);
      return null;
    }
  }
  
  // Final validation - reject completely empty responses after cleaning
  if (!cleanedResponse || cleanedResponse.trim().length === 0) {
    console.error(`[VALIDATION] Response became empty after cleaning - rejecting message from ${agentName}`);
    return null;
  }
  
  // Accept responses that are just very short but not empty
  if (cleanedResponse.trim().length < 5) {
    console.warn(`[VALIDATION] Very short response from ${agentName}: "${cleanedResponse}" - allowing but flagging`);
  }
  
  if (hasRolePlaying) {
    console.log(`[VALIDATION] Role-playing cleaned for ${agentName}`);
  }
  
  if (hasSelfQuestioning) {
    console.log(`[VALIDATION] Self-questioning detected and blocked for ${agentName}`);
  }
  
  return cleanedResponse;
}