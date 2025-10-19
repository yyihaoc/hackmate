'use client';

import { useState, useRef, useCallback, useEffect, ReactNode } from 'react';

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

interface ResizableLayoutProps {
  leftPanel: ReactNode;
  centerPanel: ReactNode;
  rightPanel: ReactNode;
  initialLeftWidth?: number;
  initialRightWidth?: number;
  minPanelWidth?: number;
  maxPanelWidth?: number;
  initialLeftPercent?: number;
  initialRightPercent?: number;
}

export const ResizableLayout = ({ 
  leftPanel, 
  centerPanel, 
  rightPanel,
  initialLeftWidth = 320,
  initialRightWidth = 320,
  minPanelWidth = 200,
  maxPanelWidth = 600,
  initialLeftPercent = 20, // 20% of screen width
  initialRightPercent = 25 // 25% of screen width
}: ResizableLayoutProps) => {
  const [leftWidth, setLeftWidth] = useState(initialLeftWidth);
  const [rightWidth, setRightWidth] = useState(initialRightWidth);
  const [isResizingLeft, setIsResizingLeft] = useState(false);
  const [isResizingRight, setIsResizingRight] = useState(false);
  const [containerWidth, setContainerWidth] = useState(0);
  const [isInitialized, setIsInitialized] = useState(false);
  const [activeTab, setActiveTab] = useState<'left' | 'center' | 'right'>('center');
  const [isLeftCollapsed, setIsLeftCollapsed] = useState(false);
  const [isRightCollapsed, setIsRightCollapsed] = useState(false);
  
  const viewMode = useViewMode();
  
  const collapsedWidth = 48; // Width when collapsed
  
  const leftResizerRef = useRef<HTMLDivElement>(null);
  const rightResizerRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Update container width on resize and initialize percentage-based widths
  useEffect(() => {
    const updateContainerWidth = () => {
      if (containerRef.current) {
        const newContainerWidth = containerRef.current.offsetWidth;
        setContainerWidth(newContainerWidth);
        
        // Initialize with percentage-based widths on first load
        if (!isInitialized && newContainerWidth > 0) {
          const calculatedLeftWidth = Math.max(
            minPanelWidth,
            Math.min(maxPanelWidth, (newContainerWidth * initialLeftPercent) / 100)
          );
          const calculatedRightWidth = Math.max(
            minPanelWidth,
            Math.min(maxPanelWidth, (newContainerWidth * initialRightPercent) / 100)
          );
          
          // Ensure center panel has minimum width
          const remainingWidth = newContainerWidth - calculatedLeftWidth - calculatedRightWidth;
          if (remainingWidth >= minPanelWidth) {
            setLeftWidth(calculatedLeftWidth);
            setRightWidth(calculatedRightWidth);
          } else {
            // Fallback to fixed widths if percentage calculation doesn't work
            setLeftWidth(Math.min(initialLeftWidth, newContainerWidth * 0.3));
            setRightWidth(Math.min(initialRightWidth, newContainerWidth * 0.3));
          }
          
          setIsInitialized(true);
        }
      }
    };

    updateContainerWidth();
    window.addEventListener('resize', updateContainerWidth);
    return () => window.removeEventListener('resize', updateContainerWidth);
  }, [isInitialized, initialLeftPercent, initialRightPercent, initialLeftWidth, initialRightWidth, minPanelWidth, maxPanelWidth]);

  // Toggle functions for collapsing panels
  const toggleLeftPanel = useCallback(() => {
    setIsLeftCollapsed(prev => !prev);
  }, []);
  
  const toggleRightPanel = useCallback(() => {
    setIsRightCollapsed(prev => !prev);
  }, []);
  
  // Calculate actual widths considering collapsed state
  const actualLeftWidth = isLeftCollapsed ? collapsedWidth : leftWidth;
  const actualRightWidth = isRightCollapsed ? collapsedWidth : rightWidth;
  const centerWidth = containerWidth - actualLeftWidth - actualRightWidth;

  const handleLeftMouseDown = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    setIsResizingLeft(true);
  }, []);

  const handleRightMouseDown = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    setIsResizingRight(true);
  }, []);

  const handleMouseMove = useCallback((e: MouseEvent) => {
    if (!containerRef.current) return;

    const containerRect = containerRef.current.getBoundingClientRect();
    
    if (isResizingLeft) {
      const newLeftWidth = e.clientX - containerRect.left;
      const clampedWidth = Math.max(
        minPanelWidth, 
        Math.min(maxPanelWidth, newLeftWidth)
      );
      
      // Ensure center panel has minimum width
      const maxAllowedLeft = containerWidth - rightWidth - minPanelWidth;
      setLeftWidth(Math.min(clampedWidth, maxAllowedLeft));
    }
    
    if (isResizingRight) {
      const newRightWidth = containerRect.right - e.clientX;
      const clampedWidth = Math.max(
        minPanelWidth, 
        Math.min(maxPanelWidth, newRightWidth)
      );
      
      // Ensure center panel has minimum width
      const maxAllowedRight = containerWidth - leftWidth - minPanelWidth;
      setRightWidth(Math.min(clampedWidth, maxAllowedRight));
    }
  }, [isResizingLeft, isResizingRight, containerWidth, leftWidth, rightWidth, minPanelWidth, maxPanelWidth]);

  const handleMouseUp = useCallback(() => {
    setIsResizingLeft(false);
    setIsResizingRight(false);
  }, []);

  useEffect(() => {
    if (isResizingLeft || isResizingRight) {
      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
      document.body.style.cursor = 'col-resize';
      document.body.style.userSelect = 'none';
      
      return () => {
        document.removeEventListener('mousemove', handleMouseMove);
        document.removeEventListener('mouseup', handleMouseUp);
        document.body.style.cursor = '';
        document.body.style.userSelect = '';
      };
    }
  }, [isResizingLeft, isResizingRight, handleMouseMove, handleMouseUp]);

  // Mobile/Tablet layout with tabs
  if (viewMode === 'mobile' || viewMode === 'tablet') {
    const panels = [
      { key: 'left', label: 'Team', content: leftPanel, icon: '👥' },
      { key: 'center', label: 'Chat', content: centerPanel, icon: '💬' },
      { key: 'right', label: 'Preview', content: rightPanel, icon: '👁️' }
    ];
    
    return (
      <div ref={containerRef} className="h-full w-full flex flex-col">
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

  // Desktop layout with resizable panels
  return (
    <div 
      ref={containerRef}
      className="h-full w-full flex panel-container"
      style={{ overflow: 'hidden' }}
    >
      {/* Left Panel */}
      <div 
        className={`panel flex-shrink-0 relative transition-all duration-300 ${isLeftCollapsed ? 'bg-gray-50' : ''}`}
        style={{ width: `${actualLeftWidth}px` }}
      >
        {isLeftCollapsed ? (
          <div className="h-full flex flex-col items-center py-4">
            <button
              onClick={toggleLeftPanel}
              className="p-2 text-gray-600 hover:text-gray-900 hover:bg-gray-200 rounded-lg transition-colors"
              title="Expand Team Panel"
            >
              <span className="text-xl">👥</span>
            </button>
          </div>
        ) : (
          <div className="h-full relative">
            <button
              onClick={toggleLeftPanel}
              className="absolute top-2 right-2 z-10 p-1.5 text-gray-400 hover:text-gray-600 hover:bg-gray-200 rounded-md transition-colors"
              title="Collapse Team Panel"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
            </button>
            {leftPanel}
          </div>
        )}
      </div>
      
      {/* Left Resizer */}
      <div
        ref={leftResizerRef}
        className={`panel-divider ${isResizingLeft ? 'resizing' : ''}`}
        onMouseDown={handleLeftMouseDown}
        style={{ 
          cursor: 'col-resize',
          zIndex: 10,
          position: 'relative'
        }}
      />
      
      {/* Center Panel */}
      <div 
        className="panel flex-1"
        style={{ 
          width: `${centerWidth}px`,
          minWidth: `${minPanelWidth}px`
        }}
      >
        {centerPanel}
      </div>
      
      {/* Right Resizer */}
      <div
        ref={rightResizerRef}
        className={`panel-divider ${isResizingRight ? 'resizing' : ''}`}
        onMouseDown={handleRightMouseDown}
        style={{ 
          cursor: 'col-resize',
          zIndex: 10,
          position: 'relative'
        }}
      />
      
      {/* Right Panel */}
      <div 
        className={`panel flex-shrink-0 relative transition-all duration-300 ${isRightCollapsed ? 'bg-gray-50' : ''}`}
        style={{ width: `${actualRightWidth}px` }}
      >
        {isRightCollapsed ? (
          <div className="h-full flex flex-col items-center py-4">
            <button
              onClick={toggleRightPanel}
              className="p-2 text-gray-600 hover:text-gray-900 hover:bg-gray-200 rounded-lg transition-colors"
              title="Expand Preview Panel"
            >
              <span className="text-xl">👁️</span>
            </button>
          </div>
        ) : (
          <div className="h-full relative">
            <button
              onClick={toggleRightPanel}
              className="absolute top-2 left-2 z-10 p-1.5 text-gray-400 hover:text-gray-600 hover:bg-gray-200 rounded-md transition-colors"
              title="Collapse Preview Panel"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </button>
            {rightPanel}
          </div>
        )}
      </div>
    </div>
  );
};