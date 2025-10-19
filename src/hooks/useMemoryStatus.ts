import { useState, useEffect } from 'react';
import { testMemorySystem } from '@/lib/memoryService';

export const useMemoryStatus = () => {
  const [isConfigured, setIsConfigured] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [testResult, setTestResult] = useState<'pending' | 'success' | 'failed'>('pending');
  const [canStore, setCanStore] = useState(false);
  const [canRetrieve, setCanRetrieve] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);

  useEffect(() => {
    const checkMemoryStatus = async () => {
      setIsLoading(true);
      
      try {
        const testResults = await testMemorySystem();
        
        setIsConfigured(testResults.configured);
        setCanStore(testResults.canStore);
        setCanRetrieve(testResults.canRetrieve);
        setErrors(testResults.errors);
        
        if (testResults.configured && testResults.canStore && testResults.canRetrieve && testResults.errors.length === 0) {
          setTestResult('success');
        } else {
          setTestResult('failed');
        }
        
      } catch (error) {
        console.error('Memory status check failed:', error);
        setTestResult('failed');
        setErrors(['Memory status check failed']);
      }
      
      setIsLoading(false);
    };

    checkMemoryStatus();
  }, []);

  return {
    isConfigured,
    isLoading,
    testResult,
    canStore,
    canRetrieve,
    errors,
    isWorking: isConfigured && testResult === 'success' && canStore && canRetrieve
  };
};