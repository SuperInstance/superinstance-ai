/**
 * TokenFlowVisualization Component
 *
 * Animated visualization of token flow through a neural network.
 * Shows how input tokens are processed through each layer.
 */

import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  View,
  StyleSheet,
  Animated,
  Dimensions,
  PanResponder,
  GestureResponderEvent,
} from 'react-native';
import { useTheme } from '../../styles/theme';
import { Card } from '../common/Card';

// Screen dimensions
const { width: SCREEN_WIDTH } = Dimensions.get('window');

// Token data structure
export interface Token {
  id: string;
  text: string;
  layer: number; // Current layer position (0-1)
  attention: number[]; // Attention weights for next layer
  color: string;
}

// Layer configuration
export interface LayerConfig {
  id: string;
  name: string;
  position: number; // 0-1 horizontal position
  nodeCount: number;
  color: string;
}

// Props interface
export interface TokenFlowVisualizationProps {
  inputText?: string;
  tokens?: Token[];
  layers?: LayerConfig[];
  isAnimating?: boolean;
  animationSpeed?: number;
  onTokenTap?: (token: Token) => void;
  onLayerTap?: (layer: LayerConfig) => void;
  style?: any;
  showLabels?: boolean;
  showConnections?: boolean;
}

// Default layer configurations for a transformer model
const DEFAULT_LAYERS: LayerConfig[] = [
  { id: 'input', name: 'Input', position: 0, nodeCount: 4, color: '#64B5F6' },
  { id: 'embedding', name: 'Embedding', position: 0.2, nodeCount: 8, color: '#81C784' },
  { id: 'attention', name: 'Attention', position: 0.4, nodeCount: 8, color: '#FFB74D' },
  { id: 'ffn', name: 'Feed-Forward', position: 0.6, nodeCount: 8, color: '#BA68C8' },
  { id: 'output', name: 'Output', position: 1, nodeCount: 4, color: '#E57373' },
];

// Default tokens for demo
const createDefaultTokens = (text: string): Token[] => {
  const words = text.split(' ').slice(0, 6);
  const colors = ['#2196F3', '#4CAF50', '#FF9800', '#9C27B0', '#F44336', '#00BCD4'];

  return words.map((word, i) => ({
    id: `token-${i}`,
    text: word,
    layer: 0,
    attention: [],
    color: colors[i % colors.length],
  }));
};

// Animated token particle component
interface TokenParticleProps {
  token: Token;
  position: Animated.ValueXY;
  scale: Animated.Value;
  opacity: Animated.Value;
  showLabel: boolean;
  onTap?: () => void;
}

const TokenParticle: React.FC<TokenParticleProps> = React.memo((props) => {
  const { token, position, scale, opacity, showLabel, onTap } = props;
  const theme = useTheme();

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderRelease: () => {
        onTap?.();
      },
    })
  ).current;

  return (
    <Animated.View
      {...panResponder.panHandlers}
      style={[
        styles.particle,
        {
          transform: [
            { translateX: position.x },
            { translateY: position.y },
            { scale },
          ],
          opacity,
        },
      ]}
    >
      <View style={[styles.particleInner, { backgroundColor: token.color }]}>
        {showLabel && (
          <Text style={[styles.particleLabel, { color: '#FFFFFF' }]}>
            {token.text}
          </Text>
        )}
      </View>
    </Animated.View>
  );
});

// Layer component
interface LayerVisualProps {
  layer: LayerConfig;
  showLabel: boolean;
  onTap?: () => void;
  containerHeight: number;
}

const LayerVisual: React.FC<LayerVisualProps> = React.memo((props) => {
  const { layer, showLabel, onTap, containerHeight } = props;

  const nodes = useMemo(() => {
    return Array.from({ length: layer.nodeCount }, (_, i) => ({
      id: `${layer.id}-${i}`,
      y: ((i + 1) / (layer.nodeCount + 1)) * containerHeight,
    }));
  }, [layer.id, layer.nodeCount, containerHeight]);

  return (
    <Pressable onPress={onTap} style={({ pressed }) => [{ opacity: pressed ? 0.7 : 1 }]}>
      <View style={[styles.layerContainer, { left: `${layer.position * 100}%` }]}>
        {nodes.map((node) => (
          <View
            key={node.id}
            style={[
              styles.node,
              {
                top: node.y,
                backgroundColor: layer.color,
              },
            ]}
          />
        ))}
        {showLabel && (
          <Text style={styles.layerLabel}>{layer.name}</Text>
        )}
      </View>
    </Pressable>
  );
});

/**
 * TokenFlowVisualization Component
 *
 * Visualizes token flow through a neural network with animations.
 */
export const TokenFlowVisualization: React.FC<TokenFlowVisualizationProps> = React.memo((props) => {
  const {
    inputText = 'The quick brown fox',
    tokens: propTokens,
    layers: propLayers = DEFAULT_LAYERS,
    isAnimating = true,
    animationSpeed = 2000,
    onTokenTap,
    onLayerTap,
    style,
    showLabels = true,
    showConnections = true,
  } = props;

  const theme = useTheme();
  const [containerHeight, setContainerHeight] = useState(200);
  const [tokens, setTokens] = useState<Token[]>(propTokens || createDefaultTokens(inputText));
  const [activeTokenIndex, setActiveTokenIndex] = useState(0);
  const [currentLayer, setCurrentLayer] = useState(0);

  // Track if component is mounted
  const isMountedRef = useRef(true);

  // Animated values for each token
  const tokenAnimations = useRef(
    tokens.map(() => ({
      position: new Animated.ValueXY({ x: 0, y: 0 }),
      scale: new Animated.Value(1),
      opacity: new Animated.Value(1),
    }))
  ).current;

  // Cleanup animations on unmount
  useEffect(() => {
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  // Animation loop
  useEffect(() => {
    if (!isAnimating) {
      return;
    }

    const animateTokens = () => {
      const layerIndex = currentLayer % layers.length;
      const nextLayerIndex = (layerIndex + 1) % layers.length;
      const currentLayer = layers[layerIndex];
      const nextLayer = layers[nextLayerIndex];

      const containerWidth = SCREEN_WIDTH - theme.spacing.lg * 2;

      tokens.forEach((token, tokenIndex) => {
        if (tokenIndex !== activeTokenIndex) {
          // Move inactive tokens to background
          Animated.parallel([
            Animated.timing(tokenAnimations[tokenIndex].opacity, {
              toValue: 0.3,
              duration: 300,
              useNativeDriver: true,
            }),
            Animated.timing(tokenAnimations[tokenIndex].scale, {
              toValue: 0.8,
              duration: 300,
              useNativeDriver: true,
            }),
          ]).start();
          return;
        }

        // Calculate positions
        const startX = currentLayer.position * containerWidth;
        const startY = ((tokenIndex + 1) / (tokens.length + 1)) * containerHeight;
        const endX = nextLayer.position * containerWidth;
        const endY = Math.random() * (containerHeight - 40) + 20;

        // Animate the active token
        Animated.sequence([
          // Fade in and scale up
          Animated.parallel([
            Animated.timing(tokenAnimations[tokenIndex].opacity, {
              toValue: 1,
              duration: 200,
              useNativeDriver: true,
            }),
            Animated.timing(tokenAnimations[tokenIndex].scale, {
              toValue: 1.2,
              duration: 200,
              useNativeDriver: true,
            }),
          ]),
          // Move to next layer
          Animated.parallel([
            Animated.timing(tokenAnimations[tokenIndex].position.x, {
              toValue: endX - startX,
              duration: animationSpeed * 0.7,
              useNativeDriver: true,
            }),
            Animated.timing(tokenAnimations[tokenIndex].position.y, {
              toValue: endY - startY,
              duration: animationSpeed * 0.7,
              useNativeDriver: true,
            }),
            Animated.timing(tokenAnimations[tokenIndex].scale, {
              toValue: 1,
              duration: animationSpeed * 0.7,
              useNativeDriver: true,
            }),
          ]),
        ]).start(() => {
          // Move to next token/layer
          if (!isMountedRef.current) return;

          if (tokenIndex === tokens.length - 1) {
            setCurrentLayer(nextLayerIndex);
            setActiveTokenIndex(0);
          } else {
            setActiveTokenIndex(tokenIndex + 1);
          }

          // Reset position for next animation
          tokenAnimations[tokenIndex].position.setValue({ x: 0, y: 0 });
        });
      });
    };

    animateTokens();

    const interval = setInterval(() => {
      if (isMountedRef.current) {
        animateTokens();
      }
    }, animationSpeed + 500);

    return () => clearInterval(interval);
  }, [isAnimating, currentLayer, activeTokenIndex, tokens, layers, animationSpeed, containerHeight, theme]);

  // Handle token tap
  const handleTokenTap = (token: Token) => {
    onTokenTap?.(token);
  };

  // Handle layer tap
  const handleLayerTap = (layer: LayerConfig) => {
    onLayerTap?.(layer);
  };

  // Render connection lines
  const renderConnections = () => {
    if (!showConnections) {
      return null;
    }

    return (
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        {layers.slice(0, -1).map((layer, i) => {
          const nextLayer = layers[i + 1];
          return (
            <React.Fragment key={`connection-${i}`}>
              {[0, 0.33, 0.66, 1].map((t) => {
                const startX = `${layer.position * 100}%`;
                const endX = `${nextLayer.position * 100}%`;
                return (
                  <View
                    key={`line-${i}-${t}`}
                    style={[
                      styles.connectionLine,
                      {
                        left: startX,
                        width: `calc(${(nextLayer.position - layer.position) * 100}% - 4px)`,
                        top: `${t * 80 + 10}%`,
                        opacity: 0.15,
                      },
                    ]}
                  />
                );
              })}
            </React.Fragment>
          );
        })}
      </View>
    );
  };

  return (
    <Card padding="none" style={style}>
      <View
        style={[styles.container, { backgroundColor: theme.colors.background.secondary }]}
        onLayout={(event) => {
          setContainerHeight(event.nativeEvent.layout.height);
        }}
      >
        {renderConnections()}

        {/* Render layers */}
        {layers.map((layer) => (
          <LayerVisual
            key={layer.id}
            layer={layer}
            showLabel={showLabels}
            onTap={() => handleLayerTap(layer)}
            containerHeight={containerHeight}
          />
        ))}

        {/* Render tokens */}
        {tokens.map((token, index) => {
          const anims = tokenAnimations[index];
          return (
            <TokenParticle
              key={token.id}
              token={token}
              position={anims.position}
              scale={anims.scale}
              opacity={anims.opacity}
              showLabel={showLabels}
              onTap={() => handleTokenTap(token)}
            />
          );
        })}

        {/* Legend */}
        {showLabels && (
          <View style={styles.legend}>
            <Text style={styles.legendText}>Token Flow Animation</Text>
          </View>
        )}
      </View>
    </Card>
  );
});

TokenFlowVisualization.displayName = 'TokenFlowVisualization';

// Import necessary components
import { Text, Pressable } from 'react-native';

const styles = StyleSheet.create({
  container: {
    height: 200,
    position: 'relative',
    overflow: 'hidden',
  },
  layerContainer: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 2,
    backgroundColor: '#E0E0E0',
  },
  node: {
    position: 'absolute',
    width: 12,
    height: 12,
    borderRadius: 6,
    transform: [{ translateX: -6 }, { translateY: -6 }],
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
    elevation: 2,
  },
  layerLabel: {
    position: 'absolute',
    bottom: 4,
    transform: [{ translateX: -50 }],
    width: 100,
    textAlign: 'center',
    fontSize: 10,
    color: '#666',
  },
  particle: {
    position: 'absolute',
    zIndex: 10,
  },
  particleInner: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 4,
  },
  particleLabel: {
    fontSize: 10,
    fontWeight: '600',
    textAlign: 'center',
  },
  connectionLine: {
    position: 'absolute',
    height: 1,
    backgroundColor: '#999',
  },
  legend: {
    position: 'absolute',
    bottom: 8,
    right: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  legendText: {
    fontSize: 10,
    color: '#666',
  },
});

export default TokenFlowVisualization;
