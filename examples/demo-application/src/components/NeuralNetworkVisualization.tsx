import React, { useState, useEffect } from 'react';
import { neuralNetworkData } from '../data/tokenFlowData';

export const NeuralNetworkVisualization: React.FC = () => {
  const [activeLayer, setActiveLayer] = useState(0);
  const [pulseLayer, setPulseLayer] = useState(-1);

  useEffect(() => {
    const pulseInterval = setInterval(() => {
      setPulseLayer((prev) => (prev + 1) % neuralNetworkData.layers.length);
    }, 800);

    return () => clearInterval(pulseInterval);
  }, []);

  return (
    <div className="relative w-full h-64 bg-superinstance-950 rounded-lg overflow-hidden p-4">
      <div className="text-xs text-superinstance-500 mb-3 text-center">
        Neural Network Architecture
      </div>

      {/* Network Visualization */}
      <div className="flex items-center justify-center gap-2 h-32 mb-3">
        {neuralNetworkData.layers.map((layer, i) => (
          <React.Fragment key={i}>
            {/* Layer Box */}
            <div
              onClick={() => setActiveLayer(i)}
              className={`relative px-3 py-2 rounded-lg cursor-pointer transition-all ${
                activeLayer === i
                  ? 'bg-studymill-600 text-white scale-110'
                  : pulseLayer === i
                  ? 'bg-superinstance-700 text-superinstance-200'
                  : 'bg-superinstance-800 text-superinstance-500 hover:bg-superinstance-700'
              }`}
              style={{
                height: `${30 + (layer.neurons > 1000 ? 60 : layer.neurons / 20)}px`,
                minHeight: '40px',
              }}
            >
              <div className="text-xs font-medium text-center">
                {layer.name.split(' ')[0]}
              </div>
              {activeLayer === i && (
                <div className="absolute -top-6 left-1/2 -translate-x-1/2 text-xs text-studymill-400 whitespace-nowrap">
                  {layer.neurons.toLocaleString()} units
                </div>
              )}
            </div>

            {/* Connection Arrow */}
            {i < neuralNetworkData.layers.length - 1 && (
              <div className="flex flex-col items-center">
                <svg width="20" height="20" className="text-superinstance-600">
                  <path
                    d="M 0 5 L 10 10 L 0 15"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                  >
                    {pulseLayer === i && (
                      <animate
                        attributeName="opacity"
                        values="0;1;0"
                        dur="1s"
                        repeatCount="indefinite"
                      />
                    )}
                  </path>
                </svg>
              </div>
            )}
          </React.Fragment>
        ))}
      </div>

      {/* Layer Details */}
      <div className="bg-superinstance-900/50 rounded-lg p-3">
        <div className="text-xs text-superinstance-400 mb-1">
          {neuralNetworkData.layers[activeLayer].name}
        </div>
        <div className="text-sm text-superinstance-200 mb-2">
          {neuralNetworkData.layers[activeLayer].neurons.toLocaleString()} neurons
        </div>
        <div className="text-xs text-superinstance-500">
          {neuralNetworkData.layers[activeLayer].description}
        </div>
      </div>

      {/* Size Comparison */}
      <div className="absolute bottom-2 right-2 text-xs text-superinstance-600">
        {neuralNetworkData.layers[activeLayer].neurons > 1000
          ? `≈ ${Math.round(neuralNetworkData.layers[activeLayer].neurons / 1000)}K neurons`
          : `${neuralNetworkData.layers[activeLayer].neurons} neurons`}
      </div>
    </div>
  );
};
