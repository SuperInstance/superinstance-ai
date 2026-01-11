import React, { useState, useEffect } from 'react';
import { attentionPatterns, sampleTokens } from '../data/tokenFlowData';

export const AttentionVisualization: React.FC = () => {
  const [activeToken, setActiveToken] = useState(0);
  const [animationFrame, setAnimationFrame] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setActiveToken((prev) => (prev + 1) % sampleTokens.length);
      setAnimationFrame((prev) => (prev + 1) % 60);
    }, 2000);

    return () => clearInterval(interval);
  }, []);

  const getAttentionWeight = (from: number, to: number) => {
    const fromToken = sampleTokens[from].text;
    const toToken = sampleTokens[to].text;
    const patterns = attentionPatterns as Record<string, Record<string, number>>;
    return patterns[fromToken]?.[toToken] || 0;
  };

  return (
    <div className="relative w-full h-64 bg-superinstance-950 rounded-lg overflow-hidden p-4">
      <div className="text-xs text-superinstance-500 mb-3 text-center">
        Attention: "{sampleTokens[activeToken].text}" attending to other tokens
      </div>

      {/* Token Display */}
      <div className="flex justify-center gap-3 mb-6">
        {sampleTokens.map((token, i) => (
          <div
            key={i}
            onClick={() => setActiveToken(i)}
            className={`px-3 py-2 rounded-lg text-sm font-medium cursor-pointer transition-all ${
              i === activeToken
                ? 'bg-studymill-500 text-white scale-110 shadow-lg shadow-studymill-500/30'
                : 'bg-superinstance-800 text-superinstance-400 hover:bg-superinstance-700'
            }`}
          >
            {token.text}
          </div>
        ))}
      </div>

      {/* Attention Weights */}
      <div className="space-y-2">
        {sampleTokens.map((token, i) => {
          if (i === activeToken) return null;
          const weight = getAttentionWeight(activeToken, i);
          const barWidth = weight * 100;

          return (
            <div key={i} className="flex items-center gap-3">
              <span className="text-xs text-superinstance-400 w-16 text-right">
                {token.text}
              </span>
              <div className="flex-1 h-6 bg-superinstance-900 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-superinstance-600 to-studymill-500 rounded-full transition-all duration-1000"
                  style={{
                    width: `${barWidth}%`,
                    opacity: 0.3 + weight * 0.7,
                  }}
                >
                  <span className="text-xs font-medium text-white px-2">
                    {weight > 0.15 ? `${Math.round(weight * 100)}%` : ''}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Attention Arrows Visualization */}
      <svg className="absolute bottom-4 right-4 w-32 h-32 opacity-30">
        {sampleTokens.map((token, i) => {
          if (i === activeToken) return null;
          const weight = getAttentionWeight(activeToken, i);
          if (weight < 0.2) return null;

          const angle = ((i - activeToken + 4) % 4) * (Math.PI / 2);
          const x1 = 64 + Math.cos(angle) * 20;
          const y1 = 64 + Math.sin(angle) * 20;
          const x2 = 64 + Math.cos(angle) * 50;
          const y2 = 64 + Math.sin(angle) * 50;

          return (
            <g key={i}>
              <line
                x1={64}
                y1={64}
                x2={x2}
                y2={y2}
                stroke="#eab308"
                strokeWidth={weight * 4}
                opacity={weight}
              />
              <circle cx={x2} cy={y2} r={4} fill="#eab308" opacity={weight} />
            </g>
          );
        })}
        <circle cx={64} cy={64} r={8} fill="#0ea5e9" />
      </svg>

      {/* Explanation */}
      <div className="absolute bottom-4 left-4 right-20 text-xs text-superinstance-500">
        Higher weights = stronger connection
      </div>
    </div>
  );
};
