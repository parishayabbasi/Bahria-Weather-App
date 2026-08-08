import React, { useState, ReactNode } from 'react';
import { RefreshCw } from 'lucide-react';

interface PullToRefreshProps {
  onRefresh: () => Promise<void>;
  children: ReactNode;
}

const THRESHOLD = 80;
const MAX_PULL = 120;

export function PullToRefresh({ onRefresh, children }: PullToRefreshProps) {
  const [startY, setStartY] = useState<number>(0);
  const [pullDistance, setPullDistance] = useState<number>(0);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [isDragging, setIsDragging] = useState<boolean>(false);

  const startInteraction = (y: number) => {
    if (window.scrollY <= 0) {
      setStartY(y);
      setIsDragging(true);
    }
  };

  const currentInteraction = (y: number) => {
    if (!isDragging || isRefreshing) return;
    
    // Only allow pulling down if we are at the very top of the page
    if (window.scrollY > 0) {
      setPullDistance(0);
      setIsDragging(false);
      return;
    }

    const distance = Math.max(0, y - startY);
    // Add resistance
    const resistantDistance = distance > 0 ? (distance * 0.4) : 0;
    
    setPullDistance(Math.min(resistantDistance, MAX_PULL));
  };

  const endInteraction = async () => {
    if (!isDragging) return;
    setIsDragging(false);

    if (pullDistance >= THRESHOLD) {
      setIsRefreshing(true);
      setPullDistance(THRESHOLD); // Hold at a specific height during refresh
      try {
        await onRefresh();
      } finally {
        setIsRefreshing(false);
        setPullDistance(0);
      }
    } else {
      setPullDistance(0);
    }
  };

  // Touch Events
  const handleTouchStart = (e: React.TouchEvent) => startInteraction(e.touches[0].clientY);
  const handleTouchMove = (e: React.TouchEvent) => currentInteraction(e.touches[0].clientY);
  const handleTouchEnd = () => endInteraction();

  // Mouse Events
  const handleMouseDown = (e: React.MouseEvent) => startInteraction(e.clientY);
  const handleMouseMove = (e: React.MouseEvent) => currentInteraction(e.clientY);
  const handleMouseUp = () => endInteraction();
  const handleMouseLeave = () => endInteraction();

  const pullPercentage = Math.min(1, pullDistance / THRESHOLD);

  return (
    <div 
      className="relative w-full h-full"
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseLeave}
    >
      <div 
        className="fixed top-0 left-0 right-0 flex justify-center items-start pointer-events-none z-50 overflow-visible transition-all duration-300 ease-out"
        style={{ 
          opacity: pullDistance > 0 || isRefreshing ? 1 : 0
        }}
      >
        <div 
          className="mt-6 flex flex-col items-center justify-center bg-black/60 backdrop-blur-md rounded-full border border-white/10 p-3 shadow-2xl"
          style={{
            transform: `translateY(${Math.max(0, pullDistance - 40)}px) scale(${isRefreshing ? 1 : Math.max(0.5, pullPercentage)})`,
            transition: isDragging ? 'none' : 'transform 0.3s ease-out'
          }}
        >
          <RefreshCw 
            className={`w-6 h-6 text-orange-500 ${isRefreshing ? 'animate-spin' : ''}`} 
            style={{ 
              transform: isDragging ? `rotate(${pullPercentage * 180}deg)` : '',
              transition: isDragging ? 'none' : 'transform 0.3s ease-out'
            }}
          />
        </div>
      </div>

      <div className="w-full h-full">
        {children}
      </div>
    </div>
  );
}
