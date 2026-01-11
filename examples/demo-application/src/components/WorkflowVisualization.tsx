import React, { useState, useEffect } from 'react';
import { workflowExample } from '../data/tokenFlowData';
import clsx from 'clsx';

const agentEmoji: Record<string, string> = {
  whale: '🐋',
  captain: '⚓',
  deckhand: '🧭',
  zooplankton: '🦠',
  herring: '🐟',
};

export const WorkflowVisualization: React.FC = () => {
  const [currentStep, setCurrentStep] = useState(0);
  const [animating, setAnimating] = useState(true);

  useEffect(() => {
    if (!animating) return;

    const interval = setInterval(() => {
      setCurrentStep((prev) => {
        const nodes = workflowExample.nodes;
        const nextNode = nodes.find((n) => n.status === 'pending');
        if (!nextNode) {
          setAnimating(false);
          return prev;
        }

        // Update node status
        return prev;
      });
    }, 1500);

    return () => clearInterval(interval);
  }, [animating]);

  const getNodePosition = (index: number, total: number) => {
    const angle = (index / total) * Math.PI * 2 - Math.PI / 2;
    const radius = 70;
    const cx = 50;
    const cy = 50;
    return {
      x: cx + Math.cos(angle) * radius,
      y: cy + Math.sin(angle) * radius,
    };
  };

  return (
    <div className="relative w-full h-64 bg-superinstance-950 rounded-lg overflow-hidden">
      {/* Central Orchestrator */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-10">
        <div
          className={clsx(
            'w-16 h-16 rounded-full flex items-center justify-center text-2xl transition-all',
            workflowExample.nodes.find((n) => n.id === 'whale')?.status === 'completed'
              ? 'bg-studymill-500 shadow-lg shadow-studymill-500/50'
              : 'bg-superinstance-700'
          )}
        >
          🐋
        </div>
        <div className="text-xs text-center text-superinstance-400 mt-1">Whale</div>
      </div>

      {/* Agent Nodes */}
      {workflowExample.nodes
        .filter((n) => n.agent && n.id !== 'whale')
        .map((node, i, arr) => {
          const pos = getNodePosition(i, arr.length);
          const isActive = node.status === 'active';
          const isCompleted = node.status === 'completed';

          return (
            <div
              key={node.id}
              className="absolute transition-all duration-500"
              style={{
                left: `${pos.x}%`,
                top: `${pos.y}%`,
                transform: 'translate(-50%, -50%)',
              }}
            >
              {/* Connection to center */}
              <svg className="absolute inset-0 w-full h-full -z-10 pointer-events-none" style={{ left: '-50%', top: '-50%', width: '200%', height: '200%' }}>
                <line
                  x1="50%"
                  y1="50%"
                  x2={`${50 + (50 - pos.x)}%`}
                  y2={`${50 + (50 - pos.y)}%`}
                  className={clsx(
                    'transition-all',
                    isActive ? 'stroke-studymill-500' : 'stroke-superinstance-700'
                  )}
                  strokeWidth="2"
                  strokeDasharray={isActive ? '0' : '4,4'}
                >
                  {isActive && (
                    <animate
                      attributeName="stroke-dashoffset"
                      from="100"
                      to="0"
                      dur="1s"
                      repeatCount="indefinite"
                    />
                  )}
                </line>
              </svg>

              {/* Node */}
              <div
                className={clsx(
                  'w-10 h-10 rounded-full flex items-center justify-center text-lg transition-all',
                  isActive && 'bg-studymill-500 shadow-lg shadow-studymill-500/50 animate-pulse',
                  isCompleted && 'bg-superinstance-600',
                  !isActive && !isCompleted && 'bg-superinstance-800'
                )}
              >
                {agentEmoji[node.agent || ''] || '🤖'}
              </div>
              <div className={clsx(
                'text-xs text-center mt-1 whitespace-nowrap',
                isActive ? 'text-studymill-400' : 'text-superinstance-600'
              )}>
                {node.agent}
              </div>
            </div>
          );
        })}

      {/* Status Legend */}
      <div className="absolute bottom-2 left-2 flex gap-3 text-xs">
        <div className="flex items-center gap-1">
          <div className="w-2 h-2 rounded-full bg-studymill-500" />
          <span className="text-superinstance-500">Active</span>
        </div>
        <div className="flex items-center gap-1">
          <div className="w-2 h-2 rounded-full bg-superinstance-600" />
          <span className="text-superinstance-500">Done</span>
        </div>
        <div className="flex items-center gap-1">
          <div className="w-2 h-2 rounded-full bg-superinstance-800" />
          <span className="text-superinstance-500">Pending</span>
        </div>
      </div>

      {/* Info */}
      <div className="absolute top-2 left-2 text-xs text-superinstance-600">
        Multi-Agent Coordination
      </div>
    </div>
  );
};
