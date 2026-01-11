import React, { useState, useEffect } from 'react';
import { sampleTokens } from '../data/tokenFlowData';

export const TokenFlowVisualization: React.FC = () => {
  const [activeTokens, setActiveTokens] = useState<number[]>([]);
  const [flowPhase, setFlowPhase] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setActiveTokens((prev) => {
        const newActive = [...prev];
        const tokenIndex = Math.floor(Math.random() * sampleTokens.length);
        if (!newActive.includes(tokenIndex)) {
          newActive.push(tokenIndex);
        }
        if (newActive.length > 3) {
          newActive.shift();
        }
        return newActive;
      });
      setFlowPhase((prev) => (prev + 1) % 4);
    }, 1500);

    return () => clearInterval(interval);
  }, []);

  return (
    <div className="relative w-full h-64 bg-superinstance-950 rounded-lg overflow-hidden">
      {/* Network Layers */}
      <div className="absolute inset-0 flex">
        {/* Input */}
        <div className="flex-1 border-r border-superinstance-800 flex items-center justify-center">
          <div className="text-center">
            <div className="text-xs text-superinstance-500 mb-2">Input</div>
            <div className="w-8 h-8 bg-superinstance-700 rounded-full mx-auto" />
          </div>
        </div>

        {/* Embedding */}
        <div className="flex-1 border-r border-superinstance-800 flex items-center justify-center">
          <div className="text-center">
            <div className="text-xs text-superinstance-500 mb-2">Embedding</div>
            <div className="w-8 h-8 bg-superinstance-700 rounded-full mx-auto animate-pulse" />
          </div>
        </div>

        {/* Attention Layers */}
        {[1, 2, 3].map((i) => (
          <div key={i} className="flex-1 border-r border-superinstance-800 flex flex-col items-center justify-center gap-2">
            <div className="text-center">
              <div className="text-xs text-superinstance-500 mb-2">Attn {i}</div>
              <div className={`w-8 h-8 rounded-full mx-auto transition-all duration-300 ${
                flowPhase >= i ? 'bg-studymill-600' : 'bg-superinstance-700'
              }`} />
            </div>
            <div className="text-center">
              <div className="text-xs text-superinstance-500 mb-2">MLP {i}</div>
              <div className={`w-8 h-8 rounded-full mx-auto transition-all duration-300 ${
                flowPhase >= i ? 'bg-studymill-600' : 'bg-superinstance-700'
              }`} />
            </div>
          </div>
        ))}

        {/* Output */}
        <div className="flex-1 flex items-center justify-center">
          <div className="text-center">
            <div className="text-xs text-superinstance-500 mb-2">Output</div>
            <div className="w-8 h-8 bg-superinstance-500 rounded-full mx-auto animate-pulse-glow" />
          </div>
        </div>
      </div>

      {/* Flowing Tokens */}
      <div className="absolute inset-0 pointer-events-none">
        {sampleTokens.map((token, i) => {
          const isActive = activeTokens.includes(i);
          const progress = isActive ? ((Date.now() % 3000) / 3000) : 0;

          return (
            <div
              key={i}
              className="absolute transition-all duration-1000 ease-linear"
              style={{
                left: `${isActive ? progress * 90 : 5}%`,
                top: `${20 + i * 20}%`,
                opacity: isActive ? 1 : 0.3,
                transform: `scale(${isActive ? 1.2 : 1})`,
              }}
            >
              <div className={`px-2 py-1 rounded-full text-xs font-medium transition-all ${
                isActive ? 'bg-studymill-500 text-white' : 'bg-superinstance-800 text-superinstance-500'
              }`}>
                {token.emoji} {token.text}
              </div>
            </div>
          );
        })}
      </div>

      {/* Connection Lines */}
      <svg className="absolute inset-0 w-full h-full pointer-events-none opacity-20">
        <defs>
          <linearGradient id="flowGradient" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#0ea5e9" />
            <stop offset="100%" stopColor="#eab308" />
          </linearGradient>
        </defs>
        {[0, 1, 2, 3].map((i) => (
          <line
            key={i}
            x1="10%"
            y1={`${20 + i * 20 + 2}%`}
            x2="90%"
            y2={`${20 + i * 20 + 2}%`}
            stroke="url(#flowGradient)"
            strokeWidth="1"
            strokeDasharray="5,5"
          >
            <animate
              attributeName="stroke-dashoffset"
              from="100"
              to="0"
              dur="2s"
              repeatCount="indefinite"
            />
          </line>
        ))}
      </svg>
    </div>
  );
};
