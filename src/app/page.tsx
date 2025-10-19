'use client';

import { useMemo } from 'react';
import { ProjectSetup } from '@/components/ProjectSetup';
import { TeamPanel } from '@/components/TeamPanel';
import { ChatPanel } from '@/components/ChatPanel';
import { SimplePreviewPanel } from '@/components/SimplePreviewPanel';
import { FixedLayout } from '@/components/FixedLayout';
import { APIStatus } from '@/components/APIStatus';
import { useChatStore } from '@/store/chatStore';

export default function Home() {
  const { project, messages } = useChatStore();

  // Check if any code has been generated
  const hasCodeGenerated = useMemo(() => {
    return messages.some(msg => 
      (msg.files && msg.files.length > 0) || 
      (msg.type === 'code' && msg.content.includes('```'))
    );
  }, [messages]);

  if (!project) {
    return (
      <div className="h-screen flex flex-col">
        <div className="flex-1 flex items-center justify-center">
          <ProjectSetup />
        </div>
        <APIStatus />
      </div>
    );
  }

  return (
    <div className="h-screen flex flex-col">
      <div className="flex-1">
        <FixedLayout
          leftPanel={<TeamPanel />}
          centerPanel={<ChatPanel />}
          rightPanel={hasCodeGenerated ? <SimplePreviewPanel /> : null}
          showRightPanel={hasCodeGenerated}
        />
      </div>
      <APIStatus />
    </div>
  );
}
