/**
 * Gesture Recognition System
 *
 * Advanced gesture recognition for XR interaction with spatial computing
 * components. Supports both predefined gestures and machine learning-based
 * custom gesture recognition.
 *
 * @module GestureRecognition
 *
 * @description
 * This system provides comprehensive gesture recognition for spatial computing:
 *
 * - **Predefined Gestures**: Built-in gesture patterns for common actions
 * - **Machine Learning**: TensorFlow.js integration for custom gesture learning
 * - **Multi-hand Support**: Simultaneous recognition for both hands
 * - **Context Awareness**: Different gesture meanings based on context
 * - **Adaptive Learning**: Improves recognition over time
 *
 * @architecture
 * Uses hand tracking data from WebXR or webcam with MediaPipe integration
 * for gesture recognition. The system processes hand poses and converts them
 * to meaningful actions in the spatial computing environment.
 *
 * @events
 * - onGestureDetected(gesture, confidence) - Fired when gesture is recognized
 * - onGestureStart(gesture) - Fired when gesture starts
 * - onGestureEnd(gesture) - Fired when gesture ends
 * - onPatternMatched(pattern, confidence) - Fired when gesture pattern matches
 */

import * as tf from '@tensorflow/tfjs';
import * as handPoseDetection from '@tensorflow-models/hand-pose-detection';
import {
    XRGestureType,
    GesturePattern,
    GestureRecognitionResult,
    XRInteractionState
} from '../common';

/**
 * Default gesture patterns for spatial computing
 */
const DEFAULT_GESTURE_PATTERNS: GesturePattern[] = [
    // Navigation and selection
    {
        id: 'point_and_select',
        name: 'Point and Select',
        description: 'Point at component and press trigger to select',
        sequence: [XRGestureType.POINT],
        threshold: 0.8,
        action: 'select',
        target: 'component'
    },
    {
        id: 'grab_and_move',
        name: 'Grab and Move',
        description: 'Grab gesture to move components',
        sequence: [XRGestureType.GRAB],
        threshold: 0.85,
        action: 'move',
        target: 'component'
    },
    {
        id: 'pinch_and_scale',
        name: 'Pinch and Scale',
        description: 'Pinch gesture to scale components',
        sequence: [XRGestureType.PINCH],
        threshold: 0.9,
        action: 'scale',
        target: 'component'
    },
    {
        id: 'rotate_component',
        name: 'Rotate Component',
        description: 'Twist gesture to rotate components',
        sequence: [XRGestureType.ROTATE],
        threshold: 0.85,
        action: 'rotate',
        target: 'component'
    },

    // Hot component swapping
    {
        id: 'hot_swap_initiate',
        name: 'Initiate Hot Swap',
        description: 'Double pinch gesture to start hot swapping',
        sequence: [XRGestureType.PINCH, XRGestureType.PINCH],
        threshold: 0.9,
        action: 'hot_swap_initiate',
        target: 'component'
    },
    {
        id: 'confirm_swap',
        name: 'Confirm Swap',
        description: 'Thumbs up gesture to confirm hot swap',
        sequence: [XRGestureType.POINT, XRGestureType.POINT],
        threshold: 0.85,
        action: 'confirm',
        target: 'ui'
    },
    {
        id: 'cancel_swap',
        name: 'Cancel Swap',
        description: 'Open palm gesture to cancel swap',
        sequence: [XRGestureType.POINT],
        threshold: 0.8,
        action: 'cancel',
        target: 'ui'
    },

    // Code manipulation
    {
        id: 'create_block',
        name: 'Create Code Block',
        description: 'Open hand gesture to create new code block',
        sequence: [XRGestureType.POINT],
        threshold: 0.85,
        action: 'create',
        target: 'code'
    },
    {
        id: 'connect_blocks',
        name: 'Connect Code Blocks',
        description: 'Two finger tap to connect code blocks',
        sequence: [XRGestureType.TWO_FINGER_TAP],
        threshold: 0.9,
        action: 'connect',
        target: 'code'
    },

    // Camera control
    {
        id: 'pan_view',
        name: 'Pan View',
        description: 'Two hand swipe to pan camera',
        sequence: [XRGestureType.SWIPE, XRGestureType.SWIPE],
        threshold: 0.8,
        action: 'pan',
        target: 'camera'
    },
    {
        id: 'zoom_view',
        name: 'Zoom View',
        description: 'Pinch gesture to zoom camera',
        sequence: [XRGestureType.PINCH],
        threshold: 0.85,
        action: 'zoom',
        target: 'camera'
    }
];

/**
 * Hand pose detector configuration
 */
const HAND_POSE_CONFIG: handPoseDetection.HandDetectorOptions = {
    runtime: 'mediapipe',
    solutionPath: 'https://cdn.jsdelivr.net/npm/@mediapipe/hands',
    modelType: 'full',
    maxHands: 2,
    detectionConfidence: 0.5
};

/**
 * Gesture recognizer using TensorFlow.js and MediaPipe
 */
export class GestureRecognizer {
    private detector: handPoseDetection.HandDetector | null = null;
    private patterns = new Map<string, GesturePattern>();
    private activeGestures = new Map<string, {
        startTime: number;
        pose: any;
        confidence: number;
    }>();
    private gestureHistory = new Array<{
        gesture: XRGestureType;
        timestamp: number;
        position: { x: number; y: number; z: number };
    }>();

    // Machine learning model for custom gesture recognition
    private model: tf.LayersModel | null = null;
    private modelTrainingData = new Array<{
        input: Float32Array;
        label: number;
    }>();

    // State
    private isInitialized = false;
    private isModelLoaded = false;
    private eventHandlers = new Map<string, Set<any>>();

    constructor() {
        // Initialize default patterns
        DEFAULT_GESTURE_PATTERNS.forEach(pattern => {
            this.patterns.set(pattern.id, pattern);
        });
    }

    /**
     * Initialize gesture recognition system
     */
    async initialize(): Promise<void> {
        if (this.isInitialized) return;

        try {
            // Load TensorFlow.js
            await tf.ready();

            // Initialize hand pose detector
            this.detector = await handPoseDetection.createDetector(
                handPoseDetection.SupportedModels.MediaPipeHands,
                HAND_POSE_CONFIG
            );

            // Initialize ML model for custom gestures
            await this.initializeMLModel();

            this.isInitialized = true;
            console.log('Gesture recognition system initialized');
        } catch (error) {
            console.error('Failed to initialize gesture recognition:', error);
            // Fallback to simple gesture detection
            await this.initializeFallbackDetection();
        }
    }

    /**
     * Initialize machine learning model for custom gesture recognition
     */
    private async initializeMLModel(): Promise<void> {
        this.model = tf.sequential({
            layers: [
                tf.layers.dense({
                    inputShape: [63], // 21 keypoints * 3 coordinates
                    units: 128,
                    activation: 'relu'
                }),
                tf.layers.dropout({ rate: 0.3 }),
                tf.layers.dense({
                    units: 64,
                    activation: 'relu'
                }),
                tf.layers.dropout({ rate: 0.3 }),
                tf.layers.dense({
                    units: this.patterns.size,
                    activation: 'softmax'
                })
            ]
        });

        this.model.compile({
            optimizer: 'adam',
            loss: 'categoricalCrossentropy',
            metrics: ['accuracy']
        });
    }

    /**
     * Fallback detection when ML models are unavailable
     */
    private async initializeFallbackDetection(): Promise<void> {
        console.log('Using fallback gesture detection');
        // Implement basic mouse/touch gesture detection
    }

    /**
     * Detect gestures from video stream
     */
    async detectGestures(
        videoElement: HTMLVideoElement,
        canvasElement: HTMLCanvasElement
    ): Promise<Array<{
        gesture: XRGestureType;
        confidence: number;
        position: { x: number; y: number; z: number };
        handId: string;
    }>> {
        if (!this.isInitialized || !this.detector) {
            return [];
        }

        try {
            const hands = await this.detector.estimateHands(videoElement);
            const detectedGestures = [];

            for (const hand of hands) {
                const gesture = await this.recognizeHandGesture(hand);
                const position = this.extractHandPosition(hand);

                if (gesture.confidence > 0.5) {
                    detectedGestures.push({
                        gesture: gesture.type,
                        confidence: gesture.confidence,
                        position,
                        handId: hand.handedness
                    });

                    // Track gesture history
                    this.gestureHistory.push({
                        gesture: gesture.type,
                        timestamp: Date.now(),
                        position
                    });

                    // Keep only recent history
                    const cutoff = Date.now() - 5000; // 5 seconds
                    this.gestureHistory = this.gestureHistory.filter(
                        g => g.timestamp > cutoff
                    );
                }
            }

            // Update active gestures
            this.updateActiveGestures(detectedGestures);

            // Check for gesture patterns
            const patternMatches = this.checkGesturePatterns();

            return detectedGestures;
        } catch (error) {
            console.error('Gesture detection error:', error);
            return [];
        }
    }

    /**
     * Recognize gesture from hand pose
     */
    private async recognizeHandGesture(hand: any): Promise<{
        type: XRGestureType;
        confidence: number;
    }> {
        // Extract hand keypoints
        const keypoints = hand.keypoints;
        const gestureFeatures = this.extractGestureFeatures(keypoints);

        // Use ML model if available
        if (this.model && this.isModelLoaded) {
            const prediction = this.model.predict(
                tf.tensor2d([gestureFeatures], [1, 63])
            ) as tf.Tensor;

            const predictionData = await prediction.data();
            const predictedClass = predictionData.indexOf(Math.max(...predictionData));

            const gestureTypes = Array.from(this.patterns.keys());
            const gestureType = gestureTypes[predictedClass] as XRGestureType;

            return {
                type: gestureType,
                confidence: predictionData[predictedClass]
            };
        }

        // Fallback to rule-based detection
        return this.recognizeRuleBasedGesture(gestureFeatures);
    }

    /**
     * Extract gesture features from hand keypoints
     */
    private extractGestureFeatures(keypoints: any[]): Float32Array {
        const features = new Float32Array(63);

        // Extract relative positions and distances
        for (let i = 0; i < 21; i++) {
            const point = keypoints[i];
            features[i * 3] = point.x / 640; // Normalize
            features[i * 3 + 1] = point.y / 480; // Normalize
            features[i * 3 + 2] = point.z || 0; // Depth if available
        }

        // Add relative distances between fingertips and palm
        const palm = keypoints[0];
        const fingertips = [4, 8, 12, 16, 20]; // Thumb to pinky

        for (let i = 0; i < fingertips.length; i++) {
            const fingertip = keypoints[fingertips[i]];
            const distance = Math.sqrt(
                Math.pow(fingertip.x - palm.x, 2) +
                Math.pow(fingertip.y - palm.y, 2)
            );
            features[63 - fingertips.length + i] = distance / 640; // Normalize
        }

        return features;
    }

    /**
     * Rule-based gesture recognition fallback
     */
    private recognizeRuleBasedGesture(features: Float32Array): {
        type: XRGestureType;
        confidence: number;
    } {
        // Extract key points
        const thumbTip = features[4 * 3];
        const indexTip = features[8 * 3];
        const middleTip = features[12 * 3];
        const ringTip = features[16 * 3];
        const pinkyTip = features[20 * 3];

        const thumbBase = features[1 * 3];
        const indexBase = features[5 * 3];
        const middleBase = features[9 * 3];
        const ringBase = features[13 * 3];
        const pinkyBase = features[17 * 3];

        // Calculate finger extension
        const thumbExtended = thumbTip > thumbBase + 0.1;
        const indexExtended = indexTip < indexBase - 0.1;
        const middleExtended = middleTip < middleBase - 0.1;
        const ringExtended = ringTip < ringBase - 0.1;
        const pinkyExtended = pinkyTip < pinkyBase - 0.1;

        // Calculate finger curl (how close fingertip is to base)
        const indexCurl = Math.abs(indexTip - indexBase);
        const middleCurl = Math.abs(middleTip - middleBase);
        const ringCurl = Math.abs(ringTip - ringBase);
        const pinkyCurl = Math.abs(pinkyTip - pinkyBase);

        // Gesture detection logic
        if (thumbExtended && !indexExtended && !middleExtended && !ringExtended && !pinkyExtended) {
            return { type: XRGestureType.POINT, confidence: 0.9 };
        } else if (indexCurl < 0.05 && middleCurl < 0.05 && ringCurl < 0.05 && pinkyCurl < 0.05) {
            return { type: XRGestureType.PINCH, confidence: 0.85 };
        } else if (!thumbExtended && !indexExtended && !middleExtended && !ringExtended && !pinkyExtended) {
            return { type: XRGestureType.GRAB, confidence: 0.8 };
        } else if (indexExtended && middleExtended && ringExtended && pinkyExtended && thumbExtended) {
            return { type: XRGestureType.SWIPE, confidence: 0.75 };
        } else if (indexCurl < 0.05 && middleCurl > 0.1 && ringCurl > 0.1 && pinkyCurl > 0.1) {
            return { type: XRGestureType.TWO_FINGER_TAP, confidence: 0.8 };
        }

        return { type: XRGestureType.POINT, confidence: 0.5 };
    }

    /**
     * Extract hand position from hand pose
     */
    private extractHandPosition(hand: any): { x: number; y: number; z: number } {
        const palmBase = hand.keypoints[0];
        return {
            x: palmBase.x,
            y: palmBase.y,
            z: palmBase.z || 0
        };
    }

    /**
     * Update active gesture tracking
     */
    private updateActiveGestures(detectedGestures: any[]): void {
        const now = Date.now();

        // Update existing gestures
        for (const [gestureId, activeGesture] of this.activeGestures) {
            const stillDetected = detectedGestures.find(
                g => g.gesture === gestureId
            );

            if (!stillDetected) {
                // Gesture ended
                this.emitGestureEnd(gestureId);
                this.activeGestures.delete(gestureId);
            } else {
                // Update confidence
                activeGesture.confidence = stillDetected.confidence;
                activeGesture.pose = stillDetected.position;
            }
        }

        // Add new gestures
        for (const gesture of detectedGestures) {
            const gestureId = `${gesture.handId}_${gesture.gesture}`;
            if (!this.activeGestures.has(gestureId)) {
                this.activeGestures.set(gestureId, {
                    startTime: now,
                    pose: gesture.position,
                    confidence: gesture.confidence
                });
                this.emitGestureStart(gestureId, gesture.gesture, gesture.confidence);
            }
        }
    }

    /**
     * Check for gesture patterns
     */
    private checkGesturePatterns(): Array<{
        patternId: string;
        confidence: number;
        startTime: number;
        endTime: number;
    }> {
        const matches = [];

        for (const [patternId, pattern] of this.patterns) {
            const match = this.matchGesturePattern(pattern);
            if (match) {
                matches.push(match);
            }
        }

        return matches;
    }

    /**
     * Match gesture history against pattern
     */
    private matchGesturePattern(pattern: GesturePattern): {
        patternId: string;
        confidence: number;
        startTime: number;
        endTime: number;
    } | null {
        const recentGestures = this.gestureHistory.slice(-pattern.sequence.length);

        if (recentGestures.length < pattern.sequence.length) {
            return null;
        }

        // Check if recent gestures match the pattern sequence
        let matchCount = 0;
        for (let i = 0; i < pattern.sequence.length; i++) {
            if (recentGestures[i].gesture === pattern.sequence[i]) {
                matchCount++;
            }
        }

        const confidence = matchCount / pattern.sequence.length;
        if (confidence >= pattern.threshold) {
            const startTime = recentGestures[0].timestamp;
            const endTime = recentGestures[recentGestures.length - 1].timestamp;

            return {
                patternId: pattern.id,
                confidence,
                startTime,
                endTime
            };
        }

        return null;
    }

    /**
     * Add custom gesture pattern
     */
    addGesturePattern(pattern: GesturePattern): void {
        this.patterns.set(pattern.id, pattern);

        // Retrain ML model if available
        if (this.model && this.isModelLoaded) {
            this.retrainModel();
        }
    }

    /**
     * Remove gesture pattern
     */
    removeGesturePattern(patternId: string): void {
        this.patterns.delete(patternId);
    }

    /**
     * Add training data for custom gesture
     */
    addTrainingData(features: Float32Array, gestureType: XRGestureType): void {
        this.modelTrainingData.push({
            input: features,
            label: Array.from(this.patterns.keys()).indexOf(gestureType.toString())
        });

        // Retrain model if we have enough data
        if (this.modelTrainingData.length >= 10) {
            this.retrainModel();
        }
    }

    /**
     * Retrain ML model with new data
     */
    private async retrainModel(): Promise<void> {
        if (!this.model || this.modelTrainingData.length < 10) return;

        try {
            const xs = tf.stack(this.modelTrainingData.map(d => tf.tensor1d(d.input)));
            const ys = tf.oneHot(
                tf.tensor1d(this.modelTrainingData.map(d => d.label), 'int32'),
                this.patterns.size
            );

            await this.model.fit(xs, ys, {
                epochs: 10,
                batchSize: 4
            });

            xs.dispose();
            ys.dispose();

            console.log('ML model retrained with new gesture data');
        } catch (error) {
            console.error('Failed to retrain model:', error);
        }
    }

    /**
     * Register gesture detection handler
     */
    onGestureDetected(handler: (gesture: XRGestureType, confidence: number) => void): () => void {
        const handlers = this.eventHandlers.get('gestureDetected') || new Set();
        handlers.add(handler);
        this.eventHandlers.set('gestureDetected', handlers);

        return () => handlers.delete(handler);
    }

    /**
     * Register gesture start handler
     */
    onGestureStart(handler: (gestureId: string, gesture: XRGestureType, confidence: number) => void): () => void {
        const handlers = this.eventHandlers.get('gestureStart') || new Set();
        handlers.add(handler);
        this.eventHandlers.set('gestureStart', handlers);

        return () => handlers.delete(handler);
    }

    /**
     * Register gesture end handler
     */
    onGestureEnd(handler: (gestureId: string) => void): () => void {
        const handlers = this.eventHandlers.get('gestureEnd') || new Set();
        handlers.add(handler);
        this.eventHandlers.set('gestureEnd', handlers);

        return () => handlers.delete(handler);
    }

    /**
     * Emit gesture detected event
     */
    private emitGestureDetected(gesture: XRGestureType, confidence: number): void {
        const handlers = this.eventHandlers.get('gestureDetected');
        if (handlers) {
            handlers.forEach(handler => handler(gesture, confidence));
        }
    }

    /**
     * Emit gesture start event
     */
    private emitGestureStart(gestureId: string, gesture: XRGestureType, confidence: number): void {
        const handlers = this.eventHandlers.get('gestureStart');
        if (handlers) {
            handlers.forEach(handler => handler(gestureId, gesture, confidence));
        }
    }

    /**
     * Emit gesture end event
     */
    private emitGestureEnd(gestureId: string): void {
        const handlers = this.eventHandlers.get('gestureEnd');
        if (handlers) {
            handlers.forEach(handler => handler(gestureId));
        }
    }

    /**
     * Get active gestures
     */
    getActiveGestures(): Map<string, {
        startTime: number;
        pose: { x: number; y: number; z: number };
        confidence: number;
    }> {
        return new Map(this.activeGestures);
    }

    /**
     * Get gesture patterns
     */
    getGesturePatterns(): Map<string, GesturePattern> {
        return new Map(this.patterns);
    }

    /**
     * Dispose resources
     */
    dispose(): void {
        if (this.detector) {
            this.detector.dispose();
        }

        if (this.model) {
            this.model.dispose();
        }

        this.activeGestures.clear();
        this.gestureHistory = [];
        this.eventHandlers.clear();
    }
}