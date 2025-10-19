'use client';

import React, { useState, useEffect, ReactNode } from 'react';

type ViewMode = 'desktop' | 'tablet' | 'mobile';

const useViewMode = (): ViewMode => {
  const [viewMode, setViewMode] = useState<ViewMode>('desktop');
  
  useEffect(() => {
    const updateViewMode = () => {
      const width = window.innerWidth;
      if (width < 768) {
        setViewMode('mobile');
      } else if (width < 1024) {
        setViewMode('tablet');
      } else {
        setViewMode('desktop');
      }
    };
    
    updateViewMode();
    window.addEventListener('resize', updateViewMode);
    return () => window.removeEventListener('resize', updateViewMode);
  }, []);
  
  return viewMode;
};

interface FixedLayoutProps {
  leftPanel: ReactNode;
  centerPanel: ReactNode;
  rightPanel: ReactNode | null;
  showRightPanel?: boolean;
}

export const FixedLayout = ({ 
  leftPanel, 
  centerPanel, 
  rightPanel,
  showRightPanel = true
}: FixedLayoutProps) => {
  const [activeTab, setActiveTab] = useState<'left' | 'center' | 'right'>('center');
  const [isRightPanelCollapsed, setIsRightPanelCollapsed] = useState(false);
  const viewMode = useViewMode();

  // Mobile/Tablet layout with tabs
  if (viewMode === 'mobile' || viewMode === 'tablet') {
    const panels = [
      { key: 'left', label: 'Team', content: leftPanel, icon: '👥' },
      { key: 'center', label: 'Chat', content: centerPanel, icon: '💬' },
      ...(showRightPanel && rightPanel ? [{ key: 'right', label: 'Preview', content: rightPanel, icon: '👁️' }] : [])
    ];
    
    return (
      <div className="h-full w-full flex flex-col">
        {/* Tab Navigation */}
        <div className="flex border-b border-gray-200 bg-white">
          {panels.map((panel) => (
            <button
              key={panel.key}
              onClick={() => setActiveTab(panel.key as 'left' | 'center' | 'right')}
              className={`flex-1 flex items-center justify-center gap-2 py-3 px-4 text-sm font-medium transition-colors ${
                activeTab === panel.key
                  ? 'text-blue-600 border-b-2 border-blue-600 bg-blue-50'
                  : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
              }`}
            >
              <span className="text-lg">{panel.icon}</span>
              <span className={viewMode === 'mobile' ? 'hidden' : ''}>{panel.label}</span>
            </button>
          ))}
        </div>
        
        {/* Active Panel Content */}
        <div className="flex-1 overflow-hidden">
          {panels.find(p => p.key === activeTab)?.content}
        </div>
      </div>
    );
  }

  // Desktop layout with dynamic proportions
  const getLayoutWidths = () => {
    if (!showRightPanel || !rightPanel) {
      // No right panel: 20% left, 80% center
      return {
        left: 'calc(20% - 1px)',
        center: '80%',
        right: '0%',
        showRight: false
      };
    }
    
    if (isRightPanelCollapsed) {
      // Collapsed right panel: 20% left, 70% center, 10% right (collapsed)
      return {
        left: 'calc(20% - 1px)',
        center: 'calc(70% - 1px)',
        right: '10%',
        showRight: true
      };
    }
    
    // Full layout: 20% left, 50% center, 30% right
    return {
      left: 'calc(20% - 1px)',
      center: 'calc(50% - 1px)', 
      right: '30%',
      showRight: true
    };
  };

  const widths = getLayoutWidths();

  return (
    <div className="h-full w-full flex overflow-hidden">
      {/* Left Panel - Always 20% */}
      <div 
        className="fixed-panel flex-shrink-0 bg-white border-r border-gray-200 overflow-hidden transition-all duration-300"
        style={{ width: widths.left }}
      >
        {leftPanel}
      </div>
      
      {/* Center Panel - Dynamic width */}
      <div 
        className="fixed-panel flex-shrink-0 bg-white overflow-hidden transition-all duration-300"
        style={{ 
          width: widths.center,
          borderRight: widths.showRight ? '1px solid rgb(229, 231, 235)' : 'none'
        }}
      >
        {centerPanel}
      </div>
      
      {/* Right Panel - Conditional */}
      {widths.showRight && rightPanel && (
        <div 
          className="fixed-panel flex-shrink-0 bg-white overflow-hidden transition-all duration-300"
          style={{ width: widths.right }}
        >
          {React.cloneElement(rightPanel as React.ReactElement, {
            isCollapsed: isRightPanelCollapsed,
            onToggleCollapse: () => setIsRightPanelCollapsed(!isRightPanelCollapsed)
          })}
        </div>
      )}
    </div>
  );
};