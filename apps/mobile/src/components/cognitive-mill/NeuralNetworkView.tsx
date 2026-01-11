/**
 * NeuralNetworkView Component
 *
 * Interactive network diagram showing neural network layers and connections.
 * Supports different architectures (MLP, CNN, Transformer, etc.).
 */

import React, { useState, useMemo, useCallback, useRef } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  Pressable,
  Text,
  Dimensions,
  LayoutChangeEvent,
  Animated,
} from 'react-native';
import { useTheme } from '../../styles/theme';
import { Card } from '../common/Card';

// Screen dimensions
const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

// Network architecture types
export type NetworkType = 'mlp' | 'cnn' | 'transformer' | 'rnn' | 'custom';

// Node types
export type NodeType = 'input' | 'hidden' | 'output' | 'attention' | 'embedding';

// Layer configuration
export interface NetworkLayer {
  id: string;
  name: string;
  type: NodeType;
  nodeCount: number;
  color: string;
  description?: string;
  activation?: string;
}

// Connection between nodes
export interface Connection {
  fromLayer: number;
  toLayer: number;
  fromNode: number;
  toNode: number;
  weight: number;
  active?: boolean;
}

// Props interface
export interface NeuralNetworkViewProps {
  networkType?: NetworkType;
  layers?: NetworkLayer[];
  connections?: Connection[];
  interactive?: boolean;
  showLabels?: boolean;
  showWeights?: boolean;
  animated?: boolean;
  animationSpeed?: number;
  onLayerTap?: (layer: NetworkLayer) => void;
  onNodeTap?: (layerIndex: number, nodeIndex: number) => void;
  style?: any;
}

// Default network architectures
const NETWORK_ARCHITECTURES: Record<NetworkType, NetworkLayer[]> = {
  mlp: [
    { id: 'input', name: 'Input', type: 'input', nodeCount: 4, color: '#64B5F6', description: 'Input features' },
    { id: 'hidden1', name: 'Hidden 1', type: 'hidden', nodeCount: 6, color: '#81C784', activation: 'ReLU' },
    { id: 'hidden2', name: 'Hidden 2', type: 'hidden', nodeCount: 6, color: '#FFB74D', activation: 'ReLU' },
    { id: 'output', name: 'Output', type: 'output', nodeCount: 3, color: '#E57373', description: 'Predictions' },
  ],
  cnn: [
    { id: 'input', name: 'Input', type: 'input', nodeCount: 1, color: '#64B5F6', description: 'Image input' },
    { id: 'conv1', name: 'Conv1', type: 'hidden', nodeCount: 4, color: '#81C784', activation: 'ReLU' },
    { id: 'pool1', name: 'Pool1', type: 'hidden', nodeCount: 4, color: '#4DB6AC', activation: 'MaxPool' },
    { id: 'conv2', name: 'Conv2', type: 'hidden', nodeCount: 6, color: '#FFB74D', activation: 'ReLU' },
    { id: 'fc', name: 'FC', type: 'hidden', nodeCount: 4, color: '#BA68C8', activation: 'ReLU' },
    { id: 'output', name: 'Output', type: 'output', nodeCount: 3, color: '#E57373', description: 'Classes' },
  ],
  transformer: [
    { id: 'input', name: 'Input', type: 'input', nodeCount: 4, color: '#64B5F6', description: 'Tokens' },
    { id: 'embedding', name: 'Embedding', type: 'embedding', nodeCount: 4, color: '#9575CD', description: 'Token embeddings' },
    { id: 'positional', name: 'Positional', type: 'hidden', nodeCount: 4, color: '#7986CB', description: 'Positional encoding' },
    { id: 'attention', name: 'Attention', type: 'attention', nodeCount: 4, color: '#FFB74D', description: 'Multi-head attention' },
    { id: 'ffn', name: 'FFN', type: 'hidden', nodeCount: 4, color: '#81C784', activation: 'ReLU' },
    { id: 'output', name: 'Output', type: 'output', nodeCount: 4, color: '#E57373', description: 'Predictions' },
  ],
  rnn: [
    { id: 'input', name: 'Input', type: 'input', nodeCount: 3, color: '#64B5F6' },
    { id: 'rnn1', name: 'RNN 1', type: 'hidden', nodeCount: 4, color: '#81C784', activation: 'Tanh' },
    { id: 'rnn2', name: 'RNN 2', type: 'hidden', nodeCount: 4, color: '#FFB74D', activation: 'Tanh' },
    { id: 'output', name: 'Output', type: 'output', nodeCount: 3, color: '#E57373' },
  ],
  custom: [],
};

/**
 * NeuralNetworkView Component
 *
 * Interactive visualization of neural network architecture.
 */
export const NeuralNetworkView: React.FC<NeuralNetworkViewProps> = React.memo((props) => {
  const {
    networkType = 'mlp',
    layers: propLayers,
    connections: propConnections,
    interactive = true,
    showLabels = true,
    showWeights = false,
    animated = false,
    animationSpeed = 1000,
    onLayerTap,
    onNodeTap,
    style,
  } = props;

  const theme = useTheme();
  const [containerSize, setContainerSize] = useState({ width: SCREEN_WIDTH, height: 300 });
  const [activeLayer, setActiveLayer] = useState<number | null>(null);
  const [activeNode, setActiveNode] = useState<{ layer: number; node: number } | null>(null);

  // Use default layers if not provided
  const layers = useMemo(() => {
    return propLayers || NETWORK_ARCHITECTURES[networkType];
  }, [propLayers, networkType]);

  // Generate default connections
  const connections = useMemo(() => {
    if (propConnections) return propConnections;

    const conns: Connection[] = [];
    for (let l = 0; l < layers.length - 1; l++) {
      const fromLayer = layers[l];
      const toLayer = layers[l + 1];

      for (let f = 0; f < fromLayer.nodeCount; f++) {
        for (let t = 0; t < toLayer.nodeCount; t++) {
          conns.push({
            fromLayer: l,
            toLayer: l + 1,
            fromNode: f,
            toNode: t,
            weight: Math.random(),
          });
        }
      }
    }
    return conns;
  }, [propConnections, layers]);

  // Animation values for connections
  const connectionAnimations = useRef(
    connections.map(() => new Animated.Value(0))
  ).current;

  // Handle layout
  const handleLayout = useCallback((event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    setContainerSize({ width, height });
  }, []);

  // Calculate node positions
  const nodePositions = useMemo(() => {
    const padding = 60;
    const availableWidth = containerSize.width - padding * 2;
    const availableHeight = containerSize.height - padding * 2;

    const layerWidth = availableWidth / (layers.length - 1 || 1);
    const positions: Array<Array<{ x: number; y: number }>> = [];

    layers.forEach((layer, layerIndex) => {
      const layerPositions: Array<{ x: number; y: number }> = [];
      const x = padding + layerIndex * layerWidth;

      if (layer.nodeCount === 1) {
        layerPositions.push({ x, y: containerSize.height / 2 });
      } else {
        const nodeSpacing = availableHeight / (layer.nodeCount + 1);
        for (let i = 0; i < layer.nodeCount; i++) {
          layerPositions.push({
            x,
            y: padding + nodeSpacing * (i + 1),
          });
        }
      }

      positions.push(layerPositions);
    });

    return positions;
  }, [layers, containerSize]);

  // Run animation
  React.useEffect(() => {
    if (!animated) return;

    const animations = connectionAnimations.map((anim, index) =>
      Animated.timing(anim, {
        toValue: 1,
        duration: animationSpeed + index * 50,
        useNativeDriver: true,
      })
    );

    Animated.parallel(animations).start();

    // Reset animation
    const resetInterval = setInterval(() => {
      connectionAnimations.forEach((anim) => anim.setValue(0));
      Animated.parallel(animations).start();
    }, animationSpeed * 2 + connections.length * 50);

    return () => {
      clearInterval(resetInterval);
      // Stop all animations on unmount
      animations.forEach(anim => anim.stop());
    };
  }, [animated, animationSpeed, connectionAnimations, connections.length]);

  // Handle layer tap
  const handleLayerTap = useCallback((layerIndex: number) => {
    if (!interactive) return;
    setActiveLayer(activeLayer === layerIndex ? null : layerIndex);
    setActiveNode(null);
    onLayerTap?.(layers[layerIndex]);
  }, [interactive, activeLayer, onLayerTap, layers]);

  // Handle node tap
  const handleNodeTap = useCallback((layerIndex: number, nodeIndex: number) => {
    if (!interactive) return;
    setActiveNode({ layer: layerIndex, node: nodeIndex });
    setActiveLayer(null);
    onNodeTap?.(layerIndex, nodeIndex);
  }, [interactive, onNodeTap]);

  // Render connection line
  const renderConnection = (conn: Connection, index: number) => {
    const fromPos = nodePositions[conn.fromLayer]?.[conn.fromNode];
    const toPos = nodePositions[conn.toLayer]?.[conn.toNode];

    if (!fromPos || !toPos) return null;

    const isActive = activeNode !== null &&
      ((activeNode.layer === conn.fromLayer && activeNode.node === conn.fromNode) ||
       (activeNode.layer === conn.toLayer && activeNode.node === conn.toNode));

    const weight = conn.weight;
    const opacity = isActive ? 0.8 : 0.1 + weight * 0.3;
    const lineWidth = isActive ? 2 : 0.5 + weight * 1.5;

    const animatedOpacity = animated
      ? connectionAnimations[index].interpolate({
          inputRange: [0, 0.5, 1],
          outputRange: [0, 1, opacity],
        })
      : opacity;

    return (
      <Animated.Line
        key={`conn-${conn.fromLayer}-${conn.fromNode}-${conn.toNode}-${conn.toNode}`}
        x1={fromPos.x}
        y1={fromPos.y}
        x2={toPos.x}
        y2={toPos.y}
        stroke={isActive ? '#FF5722' : '#999'}
        strokeWidth={lineWidth}
        strokeOpacity={animatedOpacity}
      />
    );
  };

  // Render node
  const renderNode = (layerIndex: number, nodeIndex: number) => {
    const position = nodePositions[layerIndex]?.[nodeIndex];
    if (!position) return null;

    const layer = layers[layerIndex];
    const isActiveNode = activeNode?.layer === layerIndex && activeNode?.node === nodeIndex;
    const isActiveLayer = activeLayer === layerIndex;

    const nodeSize = isActiveNode ? 16 : isActiveLayer ? 14 : 12;

    return (
      <Pressable
        key={`node-${layerIndex}-${nodeIndex}`}
        onPress={() => handleNodeTap(layerIndex, nodeIndex)}
        style={({ pressed }) => [
          styles.nodeContainer,
          {
            left: position.x - nodeSize / 2,
            top: position.y - nodeSize / 2,
            width: nodeSize,
            height: nodeSize,
          },
          pressed && styles.nodePressed,
        ]}
      >
        <View
          style={[
            styles.node,
            {
              backgroundColor: layer.color,
              width: nodeSize,
              height: nodeSize,
              borderRadius: nodeSize / 2,
            },
            isActiveNode && styles.nodeActive,
          ]}
        />
      </Pressable>
    );
  };

  // Render layer label
  const renderLayerLabel = (layer: NetworkLayer, index: number) => {
    if (!showLabels) return null;

    const position = nodePositions[index]?.[0];
    if (!position) return null;

    return (
      <Pressable onPress={() => handleLayerTap(index)}>
        <Text
          style={[
            styles.layerLabel,
            {
              left: position.x,
              top: containerSize.height - 20,
            },
            activeLayer === index && styles.layerLabelActive,
          ]}
        >
          {layer.name}
        </Text>
        {layer.activation && (
          <Text
            style={[
              styles.activationLabel,
              { left: position.x, top: containerSize.height - 5 },
            ]}
          >
            {layer.activation}
          </Text>
        )}
      </Pressable>
    );
  };

  // Render legend
  const renderLegend = () => {
    return (
      <View style={styles.legend}>
        <Text style={styles.legendTitle}>Network Architecture</Text>
        <View style={styles.legendContent}>
          {layers.map((layer, index) => (
            <View key={layer.id} style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: layer.color }]} />
              <Text style={styles.legendText}>{layer.name}</Text>
              {layer.activation && (
                <Text style={styles.legendSubtext}>({layer.activation})</Text>
              )}
            </View>
          ))}
        </View>
      </View>
    );
  };

  // Render info panel
  const renderInfoPanel = () => {
    if (activeNode) {
      const layer = layers[activeNode.layer];
      return (
        <View style={styles.infoPanel}>
          <Text style={styles.infoTitle}>
            {layer.name} - Node {activeNode.node + 1}
          </Text>
          <Text style={styles.infoText}>
            {layer.description || `${layer.type} layer node`}
          </Text>
        </View>
      );
    }

    if (activeLayer !== null) {
      const layer = layers[activeLayer];
      return (
        <View style={styles.infoPanel}>
          <Text style={styles.infoTitle}>{layer.name}</Text>
          <Text style={styles.infoText}>{layer.description || `${layer.type} layer with ${layer.nodeCount} nodes`}</Text>
          {layer.activation && (
            <Text style={styles.infoText}>Activation: {layer.activation}</Text>
          )}
        </View>
      );
    }

    return (
      <View style={styles.infoPanel}>
        <Text style={styles.infoText}>
          {interactive ? 'Tap a node or layer for details' : `${networkType.toUpperCase()} Network`}
        </Text>
      </View>
    );
  };

  return (
    <Card padding="none" style={style}>
      {renderLegend()}
      <View style={styles.canvas} onLayout={handleLayout}>
        <View style={[styles.networkContainer, { width: containerSize.width, height: containerSize.height }]}>
          {/* SVG for connections */}
          {connections.map((conn, index) => renderConnection(conn, index))}

          {/* Nodes */}
          {layers.map((_, layerIndex) =>
            Array.from({ length: layers[layerIndex].nodeCount }, (_, nodeIndex) =>
              renderNode(layerIndex, nodeIndex)
            )
          )}

          {/* Layer labels */}
          {layers.map((layer, index) => renderLayerLabel(layer, index))}
        </View>
      </View>
      {renderInfoPanel()}
    </Card>
  );
});

NeuralNetworkView.displayName = 'NeuralNetworkView';

// Network type selector
export interface NetworkTypeSelectorProps {
  selectedType: NetworkType;
  onSelect: (type: NetworkType) => void;
}

export const NetworkTypeSelector: React.FC<NetworkTypeSelectorProps> = React.memo((props) => {
  const { selectedType, onSelect } = props;
  const theme = useTheme();

  const types: { key: NetworkType; label: string }[] = [
    { key: 'mlp', label: 'MLP' },
    { key: 'cnn', label: 'CNN' },
    { key: 'transformer', label: 'Transformer' },
    { key: 'rnn', label: 'RNN' },
  ];

  return (
    <View style={styles.selector}>
      {types.map((type) => (
        <Pressable
          key={type.key}
          onPress={() => onSelect(type.key)}
          style={({ pressed }) => [
            styles.selectorButton,
            selectedType === type.key && styles.selectorButtonActive,
            { backgroundColor: selectedType === type.key ? theme.colors.primary[500] : theme.colors.gray[200] },
            pressed && { opacity: 0.7 },
          ]}
        >
          <Text
            style={[
              styles.selectorButtonText,
              { color: selectedType === type.key ? '#FFFFFF' : theme.colors.text.primary },
            ]}
          >
            {type.label}
          </Text>
        </Pressable>
      ))}
    </View>
  );
});

// Add SVG support with React Native SVG
import { Line } from 'react-native-svg';
import { Svg } from 'react-native-svg';

// Create SVG wrapper
const SVGCanvas: React.FC<{ children: React.ReactNode; width: number; height: number }> = ({ children, width, height }) => {
  return (
    <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
      {children}
    </Svg>
  );
};

// Update styles with necessary imports
const styles = StyleSheet.create({
  canvas: {
    paddingVertical: 8,
  },
  networkContainer: {
    position: 'relative',
  },
  nodeContainer: {
    position: 'absolute',
    zIndex: 10,
  },
  node: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.3,
    shadowRadius: 2,
    elevation: 2,
  },
  nodeActive: {
    borderWidth: 3,
    borderColor: '#FF5722',
  },
  nodePressed: {
    opacity: 0.7,
  },
  layerLabel: {
    position: 'absolute',
    fontSize: 11,
    fontWeight: '600',
    color: '#666',
    transform: [{ translateX: -50 }],
    textAlign: 'center',
  },
  layerLabelActive: {
    color: '#FF5722',
    fontWeight: '700',
  },
  activationLabel: {
    position: 'absolute',
    fontSize: 9,
    color: '#999',
    transform: [{ translateX: -50 }],
    textAlign: 'center',
  },
  legend: {
    padding: 12,
    backgroundColor: '#F5F5F5',
  },
  legendTitle: {
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 8,
  },
  legendContent: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  legendText: {
    fontSize: 12,
    fontWeight: '600',
  },
  legendSubtext: {
    fontSize: 11,
    color: '#666',
  },
  infoPanel: {
    padding: 12,
    borderTopWidth: 1,
    borderTopColor: '#E0E0E0',
  },
  infoTitle: {
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 4,
  },
  infoText: {
    fontSize: 13,
    color: '#666',
  },
  selector: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  selectorButton: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  selectorButtonActive: {
    // Handled inline
  },
  selectorButtonText: {
    fontSize: 13,
    fontWeight: '600',
  },
});

export default NeuralNetworkView;
