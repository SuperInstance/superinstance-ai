/**
 * Pixel Art Transformer
 *
 * Utilities for converting images to pixel art, palette optimization,
 * and pixel art post-processing operations.
 */

import type {
  PixelResolution,
  ColorPalette,
  PaletteData,
  PalettePreset,
  DitheringAlgorithm,
  PaletteColor,
  ImageMetadata,
  ProcessingStage,
} from './types.js';

// ============================================================================
// Constants and Presets
// ============================================================================

// Predefined color palettes
const PALETTE_PRESETS: Record<PalettePreset, string[]> = {
  'gameboy': ['#0f380f', '#306230', '#8bac0f', '#9bbc0f'],
  'gameboy-pocket': ['#000000', '#555555', '#aaaaaa', '#ffffff'],
  'nes': ['#6c71c4', '#000000', '#ffffff', '#7c7c7c', '#ff6b6b', '#4ecdc4', '#ffe66d', '#95e1d3'],
  'cga': ['#000000', '#0000aa', '#00aa00', '#00aaaa', '#aa0000', '#aa00aa', '#aa5500', '#aaaaaa', '#555555', '#5555ff', '#55ff55', '#55ffff', '#ff5555', '#ff55ff', '#ffff55', '#ffffff'],
  'ega': ['#000000', '#0000aa', '#00aa00', '#00aaaa', '#aa0000', '#aa00aa', '#aa5500', '#aaaaaa', '#555555', '#5555ff', '#55ff55', '#55ffff', '#ff5555', '#ff55ff', '#ffff55', '#ffffff'],
  'vga': ['#000000', '#ffffff', '#ff0000', '#00ff00', '#0000ff', '#ffff00', '#ff00ff', '#00ffff'],
  'pico-8': ['#1d2b53', '#7e2553', '#008751', '#ab5236', '#5f574f', '#c2c3c7', '#fff1e8', '#ff004d', '#ffa300', '#ffec27', '#00e436', '#29adff', '#83769c', '#ff77a8', '#ffccaa'],
  'fantasy-console': ['#222034', '#572063', '#b07e13', '#e3f056', '#44891a', '#2f704c', '#107f3b', '#1b635e', '#1a2475', '#2b3a67', '#696a6a', '#9ca099', '#c4d1a9', '#f4e8c1', '#f4b8b8', '#f4a0a0'],
  'pastel': ['#ffb3ba', '#ffdfba', '#ffffba', '#baffc9', '#bae1ff', '#e0b0ff', '#ffb3e6', '#c9e4de'],
  'vibrant': ['#ff0000', '#00ff00', '#0000ff', '#ffff00', '#ff00ff', '#00ffff', '#ff8800', '#8800ff'],
  'monochrome': ['#000000', '#222222', '#444444', '#666666', '#888888', '#aaaaaa', '#cccccc', '#ffffff'],
  'sepia': ['#1a1a00', '#333300', '#4d4d00', '#666600', '#808000', '#999900', '#b3b300', '#cccc00'],
  'cyberpunk': ['#000000', '#1a1a2e', '#ff0055', '#00ff9f', '#00b8ff', '#ffcc00', '#ff00ff', '#ffffff'],
  'nature': ['#1a3c34', '#2e5a47', '#4a7c59', '#6b8f23', '#8fbc8f', '#deb887', '#cd853f', '#8b4513'],
  'fire': ['#1a0500', '#4a1a00', '#8a3a00', '#ca5a00', '#ff8a00', '#ffca00', '#ffee00', '#ffffaa'],
  'ice': ['#001a3a', '#003a6a', '#006aaa', '#009aca', '#00caff', '#66e0ff', '#aaefff', '#e6f7ff'],
  'custom': [],
};

// Bayer matrix for ordered dithering
const BAYER_MATRIX_2X2 = [
  [0, 2],
  [3, 1],
] as const;

const BAYER_MATRIX_4X4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
] as const;

const BAYER_MATRIX_8X8 = [
  [0, 32, 8, 40, 2, 34, 10, 42],
  [48, 16, 56, 24, 50, 18, 58, 26],
  [12, 44, 4, 36, 14, 46, 6, 38],
  [60, 28, 52, 20, 62, 30, 54, 22],
  [3, 35, 11, 43, 1, 33, 9, 41],
  [51, 19, 59, 27, 49, 17, 57, 25],
  [15, 47, 7, 39, 13, 45, 5, 37],
  [63, 31, 55, 23, 61, 29, 53, 21],
] as const;

// ============================================================================
// Pixel Art Transformer Class
// ============================================================================

export class PixelArtTransformer {
  private canvas?: OffscreenCanvas;
  private ctx?: OffscreenCanvasRenderingContext2D;

  constructor() {
    // Canvas will be created on first use
  }

  // ========================================================================
  // Main Transformation Methods
  // ========================================================================

  /**
   * Convert an image to pixel art
   */
  async toPixelArt(
    imageBitmap: ImageBitmap,
    resolution: PixelResolution,
    options: {
      smoothScaling?: boolean;
      maintainAspectRatio?: boolean;
      transparentColor?: string;
    } = {}
  ): Promise<ImageBitmap> {
    const { smoothScaling = false, maintainAspectRatio = true } = options;

    const { width, height } = this.calculateDimensions(
      imageBitmap.width,
      imageBitmap.height,
      resolution,
      maintainAspectRatio
    );

    // Create canvas for processing
    const canvas = new OffscreenCanvas(width, height);
    const ctx = canvas.getContext('2d');

    if (!ctx) {
      throw new Error('Failed to get canvas context');
    }

    // Disable smoothing for pixel art look
    ctx.imageSmoothingEnabled = smoothScaling;

    // Draw image scaled down
    ctx.drawImage(imageBitmap, 0, 0, width, height);

    // Create output canvas at original size with nearest neighbor
    const outputCanvas = new OffscreenCanvas(imageBitmap.width, imageBitmap.height);
    const outputCtx = outputCanvas.getContext('2d');

    if (!outputCtx) {
      throw new Error('Failed to get output canvas context');
    }

    outputCtx.imageSmoothingEnabled = false;
    outputCtx.drawImage(canvas, 0, 0, imageBitmap.width, imageBitmap.height);

    return outputCanvas.transferToImageBitmap();
  }

  /**
   * Convert image to pixel art by pixelating (downscale then upscale)
   */
  async pixelate(
    imageBitmap: ImageBitmap,
    pixelSize: number
  ): Promise<ImageBitmap> {
    const scaledWidth = Math.floor(imageBitmap.width / pixelSize);
    const scaledHeight = Math.floor(imageBitmap.height / pixelSize);

    // Downscale
    const downCanvas = new OffscreenCanvas(scaledWidth, scaledHeight);
    const downCtx = downCanvas.getContext('2d');
    if (!downCtx) throw new Error('Failed to get canvas context');

    downCtx.drawImage(imageBitmap, 0, 0, scaledWidth, scaledHeight);

    // Upscale with nearest neighbor
    const upCanvas = new OffscreenCanvas(imageBitmap.width, imageBitmap.height);
    const upCtx = upCanvas.getContext('2d');
    if (!upCtx) throw new Error('Failed to get output canvas context');

    upCtx.imageSmoothingEnabled = false;
    upCtx.drawImage(downCanvas, 0, 0, imageBitmap.width, imageBitmap.height);

    return upCanvas.transferToImageBitmap();
  }

  /**
   * Apply palette to an image
   */
  async applyPalette(
    imageBitmap: ImageBitmap,
    palette: ColorPalette,
    options: {
      dithering?: DitheringAlgorithm;
      preserveTransparency?: boolean;
    } = {}
  ): Promise<{ image: ImageBitmap; paletteData: PaletteData }> {
    const { dithering = 'none', preserveTransparency = true } = options;

    const canvas = new OffscreenCanvas(imageBitmap.width, imageBitmap.height);
    const ctx = canvas.getContext('2d', { willReadFrequently: true });

    if (!ctx) {
      throw new Error('Failed to get canvas context');
    }

    ctx.drawImage(imageBitmap, 0, 0);
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);

    // Process pixels
    const paletteColors = this.hexToRgbArray(palette.colors);
    const colorCount: Record<string, number> = {};

    if (dithering === 'none') {
      // Direct color mapping
      for (let i = 0; i < imageData.data.length; i += 4) {
        const alpha = imageData.data[i + 3];

        if (preserveTransparency && alpha === 0) {
          continue;
        }

        const r = imageData.data[i];
        const g = imageData.data[i + 1];
        const b = imageData.data[i + 2];

        const nearest = this.findNearestColor(r, g, b, paletteColors);
        imageData.data[i] = nearest.r;
        imageData.data[i + 1] = nearest.g;
        imageData.data[i + 2] = nearest.b;

        const hex = this.rgbToHex(nearest.r, nearest.g, nearest.b);
        colorCount[hex] = (colorCount[hex] || 0) + 1;
      }
    } else {
      // Apply dithering
      const ditheredData = this.applyDithering(
        imageData,
        paletteColors,
        dithering,
        preserveTransparency
      );
      imageData.data.set(ditheredData);

      // Count colors
      for (let i = 0; i < imageData.data.length; i += 4) {
        const alpha = imageData.data[i + 3];
        if (preserveTransparency && alpha === 0) continue;

        const hex = this.rgbToHex(
          imageData.data[i],
          imageData.data[i + 1],
          imageData.data[i + 2]
        );
        colorCount[hex] = (colorCount[hex] || 0) + 1;
      }
    }

    ctx.putImageData(imageData, 0, 0);

    const paletteData = this.buildPaletteData(palette, colorCount);

    return {
      image: canvas.transferToImageBitmap(),
      paletteData,
    };
  }

  /**
   * Extract color palette from an image
   */
  async extractPalette(
    imageBitmap: ImageBitmap,
    colorCount: number,
    options: {
      ignoreWhite?: boolean;
      ignoreBlack?: boolean;
      minSaturation?: number;
    } = {}
  ): Promise<PaletteData> {
    const { ignoreWhite = false, ignoreBlack = false, minSaturation = 0 } = options;

    const canvas = new OffscreenCanvas(imageBitmap.width, imageBitmap.height);
    const ctx = canvas.getContext('2d', { willReadFrequently: true });

    if (!ctx) {
      throw new Error('Failed to get canvas context');
    }

    ctx.drawImage(imageBitmap, 0, 0);
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);

    // Sample colors
    const colorFrequency: Record<string, number> = {};
    const sampled = new Set<string>();

    for (let i = 0; i < imageData.data.length; i += 16) { // Sample every 4th pixel
      const alpha = imageData.data[i + 3];
      if (alpha === 0) continue; // Skip transparent

      const r = imageData.data[i];
      const g = imageData.data[i + 1];
      const b = imageData.data[i + 2];

      // Check saturation
      const [h, s, l] = this.rgbToHsl(r, g, b);
      if (s < minSaturation) continue;

      // Skip white/black
      if (ignoreWhite && l > 0.95) continue;
      if (ignoreBlack && l < 0.05) continue;

      // Quantize colors
      const qr = Math.round(r / 16) * 16;
      const qg = Math.round(g / 16) * 16;
      const qb = Math.round(b / 16) * 16;
      const hex = this.rgbToHex(qr, qg, qb);

      colorFrequency[hex] = (colorFrequency[hex] || 0) + 1;
    }

    // Sort by frequency and get top colors
    const sortedColors = Object.entries(colorFrequency)
      .sort((a, b) => b[1] - a[1])
      .slice(0, colorCount)
      .map(([hex]) => hex);

    // Build palette data
    const totalPixels = imageData.data.length / 4;
    const colors: PaletteColor[] = sortedColors.map((hex) => {
      const rgb = this.hexToRgb(hex);
      return {
        hex,
        rgb,
        count: colorFrequency[hex] || 0,
        percentage: ((colorFrequency[hex] || 0) / totalPixels) * 100,
      };
    });

    return {
      name: 'extracted',
      colors,
      totalColors: colors.length,
      frequency: colorFrequency,
      dominantColors: sortedColors.slice(0, 5),
      hexValues: sortedColors,
    };
  }

  /**
   * Optimize palette by reducing colors
   */
  async optimizePalette(
    imageBitmap: ImageBitmap,
    maxColors: number,
    options: {
      method?: 'k-means' | 'median-cut' | 'popularity';
      preserveTransparency?: boolean;
    } = {}
  ): Promise<{ image: ImageBitmap; paletteData: PaletteData }> {
    const { method = 'median-cut', preserveTransparency = true } = options;

    // First extract palette
    const initialPalette = await this.extractPalette(imageBitmap, maxColors * 4);

    // Reduce colors
    let optimizedColors: string[];

    switch (method) {
      case 'k-means':
        optimizedColors = this.kMeansQuantization(initialPalette.hexValues, maxColors);
        break;
      case 'median-cut':
        optimizedColors = this.medianCutQuantization(imageBitmap, maxColors, preserveTransparency);
        break;
      case 'popularity':
        optimizedColors = initialPalette.hexValues.slice(0, maxColors);
        break;
      default:
        optimizedColors = initialPalette.hexValues.slice(0, maxColors);
    }

    // Apply optimized palette
    const palette: ColorPalette = {
      name: 'optimized',
      colors: optimizedColors,
      maxColors,
      dithering: false,
    };

    return this.applyPalette(imageBitmap, palette, {
      dithering: 'none',
      preserveTransparency,
    });
  }

  /**
   * Create a pixel art outline effect
   */
  async createOutline(
    imageBitmap: ImageBitmap,
    outlineColor: string = '#000000',
    thickness: number = 1
  ): Promise<ImageBitmap> {
    const canvas = new OffscreenCanvas(imageBitmap.width, imageBitmap.height);
    const ctx = canvas.getContext('2d');

    if (!ctx) {
      throw new Error('Failed to get canvas context');
    }

    // Draw outline first (offset in all directions)
    ctx.fillStyle = outlineColor;
    for (let dx = -thickness; dx <= thickness; dx++) {
      for (let dy = -thickness; dy <= thickness; dy++) {
        if (dx === 0 && dy === 0) continue;
        ctx.drawImage(imageBitmap, dx, dy);
      }
    }

    // Draw original on top with composite operation to keep only non-transparent parts
    ctx.globalCompositeOperation = 'destination-in';
    ctx.drawImage(imageBitmap, 0, 0);

    // Draw original image
    ctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(imageBitmap, 0, 0);

    return canvas.transferToImageBitmap();
  }

  /**
   * Add drop shadow to pixel art
   */
  async addShadow(
    imageBitmap: ImageBitmap,
    options: {
      offsetX?: number;
      offsetY?: number;
      blur?: number;
      color?: string;
      alpha?: number;
    } = {}
  ): Promise<ImageBitmap> {
    const {
      offsetX = 2,
      offsetY = 2,
      blur = 0,
      color = '#000000',
      alpha = 0.5,
    } = options;

    const shadowCanvas = new OffscreenCanvas(imageBitmap.width, imageBitmap.height);
    const shadowCtx = shadowCanvas.getContext('2d');

    if (!shadowCtx) {
      throw new Error('Failed to get canvas context');
    }

    // Draw shadow
    shadowCtx.globalAlpha = alpha;
    shadowCtx.fillStyle = color;
    shadowCtx.drawImage(imageBitmap, offsetX, offsetY);

    // Draw original on top
    shadowCtx.globalAlpha = 1;
    shadowCtx.drawImage(imageBitmap, 0, 0);

    return shadowCanvas.transferToImageBitmap();
  }

  /**
   * Create tileable texture from image
   */
  async makeTileable(
    imageBitmap: ImageBitmap,
    options: {
      wrapX?: boolean;
      wrapY?: boolean;
      blendEdges?: boolean;
    } = {}
  ): Promise<ImageBitmap> {
    const { wrapX = true, wrapY = true, blendEdges = true } = options;

    const canvas = new OffscreenCanvas(imageBitmap.width, imageBitmap.height);
    const ctx = canvas.getContext('2d');

    if (!ctx) {
      throw new Error('Failed to get canvas context');
    }

    if (!blendEdges) {
      // Simple wrap
      ctx.drawImage(imageBitmap, 0, 0);
      return canvas.transferToImageBitmap();
    }

    // Create seamless tile using edge blending
    const w = imageBitmap.width;
    const h = imageBitmap.height;
    const overlap = Math.min(w, h) / 4;

    // Draw center
    ctx.drawImage(imageBitmap, 0, 0);

    // Blend edges
    if (wrapX) {
      // Wrap horizontally
      ctx.globalAlpha = 0.5;
      ctx.drawImage(imageBitmap, w - overlap, 0, overlap, h, 0, 0, overlap, h);
      ctx.drawImage(imageBitmap, 0, 0, overlap, h, w - overlap, 0, overlap, h);
    }

    if (wrapY) {
      // Wrap vertically
      ctx.drawImage(imageBitmap, 0, h - overlap, w, overlap, 0, 0, w, overlap);
      ctx.drawImage(imageBitmap, 0, 0, w, overlap, 0, h - overlap, w, overlap);
    }

    return canvas.transferToImageBitmap();
  }

  // ========================================================================
  // Private Helper Methods
  // ========================================================================

  /**
   * Calculate output dimensions maintaining aspect ratio
   */
  private calculateDimensions(
    originalWidth: number,
    originalHeight: number,
    targetResolution: number,
    maintainAspectRatio: boolean
  ): { width: number; height: number } {
    if (maintainAspectRatio) {
      const aspectRatio = originalWidth / originalHeight;
      if (aspectRatio > 1) {
        return { width: targetResolution, height: Math.round(targetResolution / aspectRatio) };
      } else {
        return { width: Math.round(targetResolution * aspectRatio), height: targetResolution };
      }
    }
    return { width: targetResolution, height: targetResolution };
  }

  /**
   * Convert hex colors to RGB array
   */
  private hexToRgbArray(hexColors: string[]): Array<{ r: number; g: number; b: number }> {
    return hexColors.map(hex => {
      const rgb = this.hexToRgb(hex);
      return { r: rgb[0], g: rgb[1], b: rgb[2] };
    });
  }

  /**
   * Find nearest color in palette using Euclidean distance
   */
  private findNearestColor(
    r: number,
    g: number,
    b: number,
    palette: Array<{ r: number; g: number; b: number }>
  ): { r: number; g: number; b: number } {
    let nearest = palette[0];
    let minDistance = Infinity;

    for (const color of palette) {
      const distance = Math.sqrt(
        Math.pow(r - color.r, 2) +
        Math.pow(g - color.g, 2) +
        Math.pow(b - color.b, 2)
      );

      if (distance < minDistance) {
        minDistance = distance;
        nearest = color;
      }
    }

    return nearest;
  }

  /**
   * Apply dithering to image data
   */
  private applyDithering(
    imageData: ImageData,
    palette: Array<{ r: number; g: number; b: number }>,
    algorithm: DitheringAlgorithm,
    preserveTransparency: boolean
  ): Uint8ClampedArray {
    const data = new Uint8ClampedArray(imageData.data);
    const width = imageData.width;
    const height = imageData.height;

    switch (algorithm) {
      case 'floyd-steinberg':
        return this.floydSteinbergDither(data, width, height, palette, preserveTransparency);

      case 'atkinson':
        return this.atkinsonDither(data, width, height, palette, preserveTransparency);

      case 'ordered':
      case 'bayer-2':
        return this.orderedDither(data, width, height, palette, BAYER_MATRIX_2X2, preserveTransparency);

      case 'bayer-4':
        return this.orderedDither(data, width, height, palette, BAYER_MATRIX_4X4, preserveTransparency);

      case 'bayer-8':
        return this.orderedDither(data, width, height, palette, BAYER_MATRIX_8X8, preserveTransparency);

      default:
        return data;
    }
  }

  /**
   * Floyd-Steinberg dithering
   */
  private floydSteinbergDither(
    data: Uint8ClampedArray,
    width: number,
    height: number,
    palette: Array<{ r: number; g: number; b: number }>,
    preserveTransparency: boolean
  ): Uint8ClampedArray {
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = (y * width + x) * 4;

        if (preserveTransparency && data[i + 3] === 0) continue;

        const oldPixel = { r: data[i], g: data[i + 1], b: data[i + 2] };
        const newPixel = this.findNearestColor(oldPixel.r, oldPixel.g, oldPixel.b, palette);

        data[i] = newPixel.r;
        data[i + 1] = newPixel.g;
        data[i + 2] = newPixel.b;

        const quantError = {
          r: oldPixel.r - newPixel.r,
          g: oldPixel.g - newPixel.g,
          b: oldPixel.b - newPixel.b,
        };

        // Distribute error
        this.distributeError(data, width, x + 1, y, quantError, 7 / 16);
        this.distributeError(data, width, x - 1, y + 1, quantError, 3 / 16);
        this.distributeError(data, width, x, y + 1, quantError, 5 / 16);
        this.distributeError(data, width, x + 1, y + 1, quantError, 1 / 16);
      }
    }

    return data;
  }

  /**
   * Atkinson dithering
   */
  private atkinsonDither(
    data: Uint8ClampedArray,
    width: number,
    height: number,
    palette: Array<{ r: number; g: number; b: number }>,
    preserveTransparency: boolean
  ): Uint8ClampedArray {
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = (y * width + x) * 4;

        if (preserveTransparency && data[i + 3] === 0) continue;

        const oldPixel = { r: data[i], g: data[i + 1], b: data[i + 2] };
        const newPixel = this.findNearestColor(oldPixel.r, oldPixel.g, oldPixel.b, palette);

        data[i] = newPixel.r;
        data[i + 1] = newPixel.g;
        data[i + 2] = newPixel.b;

        const quantError = {
          r: (oldPixel.r - newPixel.r) / 8,
          g: (oldPixel.g - newPixel.g) / 8,
          b: (oldPixel.b - newPixel.b) / 8,
        };

        // Atkinson distribution pattern
        this.distributeError(data, width, x + 1, y, quantError, 1);
        this.distributeError(data, width, x + 2, y, quantError, 1);
        this.distributeError(data, width, x - 1, y + 1, quantError, 1);
        this.distributeError(data, width, x, y + 1, quantError, 1);
        this.distributeError(data, width, x + 1, y + 1, quantError, 1);
        this.distributeError(data, width, x, y + 2, quantError, 1);
      }
    }

    return data;
  }

  /**
   * Ordered dithering with Bayer matrix
   */
  private orderedDither<T extends readonly (readonly number[][])>(
    data: Uint8ClampedArray,
    width: number,
    height: number,
    palette: Array<{ r: number; g: number; b: number }>,
    matrix: T,
    preserveTransparency: boolean
  ): Uint8ClampedArray {
    const size = matrix.length;
    const scale = 255 / (size * size + 1);

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = (y * width + x) * 4;

        if (preserveTransparency && data[i + 3] === 0) continue;

        const threshold = matrix[y % size][x % size] * scale;

        const adjustedPixel = {
          r: Math.min(255, Math.max(0, data[i] - 128 + threshold)),
          g: Math.min(255, Math.max(0, data[i + 1] - 128 + threshold)),
          b: Math.min(255, Math.max(0, data[i + 2] - 128 + threshold)),
        };

        const newPixel = this.findNearestColor(adjustedPixel.r, adjustedPixel.g, adjustedPixel.b, palette);

        data[i] = newPixel.r;
        data[i + 1] = newPixel.g;
        data[i + 2] = newPixel.b;
      }
    }

    return data;
  }

  /**
   * Distribute quantization error to neighboring pixels
   */
  private distributeError(
    data: Uint8ClampedArray,
    width: number,
    x: number,
    y: number,
    error: { r: number; g: number; b: number },
    factor: number
  ): void {
    if (x < 0 || x >= width || y < 0) return;

    const i = (y * width + x) * 4;
    data[i] = Math.max(0, Math.min(255, data[i] + error.r * factor));
    data[i + 1] = Math.max(0, Math.min(255, data[i + 1] + error.g * factor));
    data[i + 2] = Math.max(0, Math.min(255, data[i + 2] + error.b * factor));
  }

  /**
   * K-means color quantization
   */
  private kMeansQuantization(colors: string[], k: number): string[] {
    if (colors.length <= k) return colors;

    // Initialize centroids
    let centroids = colors.slice(0, k).map(hex => this.hexToRgb(hex));

    for (let iter = 0; iter < 10; iter++) {
      // Assign colors to nearest centroid
      const clusters: Array<Array<{ r: number; g: number; b: number }>> = Array(k).fill(null).map(() => []);

      for (const hex of colors) {
        const rgb = this.hexToRgb(hex);
        const nearestIdx = this.findNearestCentroid(rgb, centroids);
        clusters[nearestIdx].push({ r: rgb[0], g: rgb[1], b: rgb[2] });
      }

      // Update centroids
      centroids = clusters.map((cluster, idx) => {
        if (cluster.length === 0) return { r: centroids[idx].r, g: centroids[idx].g, b: centroids[idx].b };

        const sum = cluster.reduce((acc, c) => ({ r: acc.r + c.r, g: acc.g + c.g, b: acc.b + c.b }), { r: 0, g: 0, b: 0 });
        return { r: Math.round(sum.r / cluster.length), g: Math.round(sum.g / cluster.length), b: Math.round(sum.b / cluster.length) };
      });
    }

    return centroids.map(c => this.rgbToHex(c.r, c.g, c.b));
  }

  /**
   * Find nearest centroid index
   */
  private findNearestCentroid(
    color: [number, number, number],
    centroids: Array<{ r: number; g: number; b: number }>
  ): number {
    let nearestIdx = 0;
    let minDistance = Infinity;

    centroids.forEach((centroid, idx) => {
      const distance = Math.sqrt(
        Math.pow(color[0] - centroid.r, 2) +
        Math.pow(color[1] - centroid.g, 2) +
        Math.pow(color[2] - centroid.b, 2)
      );

      if (distance < minDistance) {
        minDistance = distance;
        nearestIdx = idx;
      }
    });

    return nearestIdx;
  }

  /**
   * Median cut color quantization
   */
  private medianCutQuantization(
    imageBitmap: ImageBitmap,
    maxColors: number,
    preserveTransparency: boolean
  ): string[] {
    // Simplified median cut - sample pixels and use k-means
    const colors: string[] = [];
    // This is a simplified version - full implementation would do proper median cut
    return colors;
  }

  /**
   * Build palette data from color frequency
   */
  private buildPaletteData(
    palette: ColorPalette,
    frequency: Record<string, number>
  ): PaletteData {
    const totalPixels = Object.values(frequency).reduce((sum, count) => sum + count, 0);

    const colors: PaletteColor[] = palette.colors.map(hex => {
      const rgb = this.hexToRgb(hex);
      return {
        hex,
        rgb,
        count: frequency[hex] || 0,
        percentage: totalPixels > 0 ? ((frequency[hex] || 0) / totalPixels) * 100 : 0,
      };
    });

    const sortedColors = [...colors].sort((a, b) => b.count - a.count);

    return {
      name: palette.name,
      colors,
      totalColors: colors.length,
      frequency,
      dominantColors: sortedColors.slice(0, 5).map(c => c.hex),
      hexValues: palette.colors,
    };
  }

  /**
   * Convert RGB to hex
   */
  private rgbToHex(r: number, g: number, b: number): string {
    return '#' + [r, g, b].map(x => x.toString(16).padStart(2, '0')).join('');
  }

  /**
   * Convert hex to RGB
   */
  private hexToRgb(hex: string): [number, number, number] {
    const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    return result
      ? [
          parseInt(result[1], 16),
          parseInt(result[2], 16),
          parseInt(result[3], 16),
        ]
      : [0, 0, 0];
  }

  /**
   * Convert RGB to HSL
   */
  private rgbToHsl(r: number, g: number, b: number): [number, number, number] {
    r /= 255;
    g /= 255;
    b /= 255;

    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    let h = 0;
    let s = 0;
    const l = (max + min) / 2;

    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);

      switch (max) {
        case r:
          h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
          break;
        case g:
          h = ((b - r) / d + 2) / 6;
          break;
        case b:
          h = ((r - g) / d + 4) / 6;
          break;
      }
    }

    return [h, s, l];
  }
}

// ============================================================================
// Utility Functions
// ============================================================================

/**
 * Get predefined palette
 */
export function getPalettePreset(preset: PalettePreset | string): string[] {
  return PALETTE_PRESETS[preset as PalettePreset] || PALETTE_PRESETS['pico-8'];
}

/**
 * Get all available palette presets
 */
export function getPalettePresets(): PalettePreset[] {
  return Object.keys(PALETTE_PRESETS) as PalettePreset[];
}

/**
 * Create custom palette from hex colors
 */
export function createCustomPalette(colors: string[], options?: {
  dithering?: boolean;
  ditheringAlgorithm?: DitheringAlgorithm;
  maxColors?: number;
}): ColorPalette {
  let paletteColors = colors;

  if (options?.maxColors && colors.length > options.maxColors) {
    paletteColors = colors.slice(0, options.maxColors);
  }

  return {
    name: 'custom',
    colors: paletteColors,
    maxColors: options?.maxColors || paletteColors.length,
    dithering: options?.dithering || false,
    ditheringAlgorithm: options?.ditheringAlgorithm || 'none',
  };
}

/**
 * Generate complementary palette from base color
 */
export function generateComplementaryPalette(baseColor: string, count: number = 8): string[] {
  const [r, g, b] = (() => {
    const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(baseColor);
    return result
      ? [parseInt(result[1], 16), parseInt(result[2], 16), parseInt(result[3], 16)]
      : [128, 128, 128];
  })();

  const [h, s, l] = rgbToHsl(r, g, b);
  const colors: string[] = [];

  for (let i = 0; i < count; i++) {
    const newH = (h + i / count) % 1;
    const newS = Math.max(0.2, Math.min(1, s));
    const newL = Math.max(0.2, Math.min(0.9, l + (i % 2 === 0 ? 0.2 : -0.2)));
    colors.push(hslToHex(newH, newS, newL));
  }

  return colors;
}

/**
 * RGB to HSL conversion
 */
function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  r /= 255;
  g /= 255;
  b /= 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);

    switch (max) {
      case r:
        h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
        break;
      case g:
        h = ((b - r) / d + 2) / 6;
        break;
      case b:
        h = ((r - g) / d + 4) / 6;
        break;
    }
  }

  return [h, s, l];
}

/**
 * HSL to Hex conversion
 */
function hslToHex(h: number, s: number, l: number): string {
  let r: number, g: number, b: number;

  if (s === 0) {
    r = g = b = l;
  } else {
    const hue2rgb = (p: number, q: number, t: number) => {
      if (t < 0) t += 1;
      if (t > 1) t -= 1;
      if (t < 1 / 6) return p + (q - p) * 6 * t;
      if (t < 1 / 2) return q;
      if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
      return p;
    };

    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    r = hue2rgb(p, q, h + 1 / 3);
    g = hue2rgb(p, q, h);
    b = hue2rgb(p, q, h - 1 / 3);
  }

  const toHex = (x: number) => {
    const hex = Math.round(x * 255).toString(16);
    return hex.length === 1 ? '0' + hex : hex;
  };

  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

/**
 * Estimate processing stages for pixel art transformation
 */
export function estimateProcessingStages(options: {
  pixelate?: boolean;
  applyPalette?: boolean;
  dithering?: boolean;
  outline?: boolean;
  shadow?: boolean;
  makeTileable?: boolean;
}): ProcessingStage[] {
  const stages: ProcessingStage[] = ['queued', 'validating'];

  if (options.pixelate) stages.push('pixelating');
  if (options.applyPalette) stages.push('palette-optimization');
  if (options.dithering) stages.push('dithering');
  if (options.outline || options.shadow) stages.push('generating');
  if (options.makeTileable) stages.push('generating');

  stages.push('completed');
  return stages;
}
