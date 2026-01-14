import crypto from 'crypto'
import type { MonitoringError } from './types'

// UUID generation
export function generateUUID(): string {
  return crypto.randomUUID()
}

// Generate correlation ID for request tracking
export function generateCorrelationId(): string {
  return crypto.randomUUID()
}

// Time formatting utilities
export function formatTimestamp(timestamp: number): string {
  return new Date(timestamp).toISOString()
}

export function formatDuration(ms: number): string {
  if (ms < 1000) {
    return ms + 'ms'
  } else if (ms < 60000) {
    return (ms / 1000).toFixed(2) + 's'
  } else {
    return (ms / 60000).toFixed(2) + 'min'
  }
}

// Memory formatting
export function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B'
  
  const k = 1024
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
}

// Percentage calculation
export function calculatePercentage(value: number, total: number): number {
  return total === 0 ? 0 : (value / total) * 100
}

// Color utilities for console output
export const colors = {
  reset: '\\x1b[0m',
  red: '\\x1b[31m',
  green: '\\x1b[32m',
  yellow: '\\x1b[33m',
  blue: '\\x1b[34m',
  magenta: '\\x1b[35m',
  cyan: '\\x1b[36m',
  white: '\\x1b[37m',
  gray: '\\x1b[90m'
}

// Error utilities
export function createMonitoringError(
  code: string,
  message: string,
  severity: any,
  service: string,
  context?: any
): MonitoringError {
  const error = new Error(message)
  ;(error as MonitoringError).code = code
  ;(error as MonitoringError).severity = severity
  ;(error as MonitoringError).timestamp = Date.now()
  ;(error as MonitoringError).service = service
  ;(error as MonitoringError).context = context
  return error as MonitoringError
}

// Validation utilities
export function isValidUrl(url: string): boolean {
  try {
    new URL(url)
    return true
  } catch {
    return false
  }
}

export function isValidEmail(email: string): boolean {
  const emailRegex = /^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/
  return emailRegex.test(email)
}

// Rate limiting
export class RateLimiter {
  private requests = new Map<string, { count: number; resetTime: number }>()
  
  constructor(private maxRequests: number, private windowMs: number) {}
  
  isAllowed(key: string): boolean {
    const now = Date.now()
    const record = this.requests.get(key)
    
    if (!record || now > record.resetTime) {
      // Reset window
      this.requests.set(key, { count: 1, resetTime: now + this.windowMs })
      return true
    }
    
    if (record.count >= this.maxRequests) {
      return false
    }
    
    record.count++
    return true
  }
  
  reset(): void {
    this.requests.clear()
  }
}

// Debounce utility
export function debounce<T extends (...args: any[]) => any>(
  func: T,
  wait: number
): (...args: Parameters<T>) => void {
  let timeout: NodeJS.Timeout | null = null
  
  return (...args: Parameters<T>) => {
    if (timeout) {
      clearTimeout(timeout)
    }
    
    timeout = setTimeout(() => {
      func(...args)
    }, wait)
  }
}

// Throttle utility
export function throttle<T extends (...args: any[]) => any>(
  func: T,
  limit: number
): (...args: Parameters<T>) => void {
  let inThrottle: boolean = false
  
  return (...args: Parameters<T>) => {
    if (!inThrottle) {
      func(...args)
      inThrottle = true
      setTimeout(() => {
        inThrottle = false
      }, limit)
    }
  }
}

// Deep clone utility
export function deepClone<T>(obj: T): T {
  if (obj === null || typeof obj !== 'object') {
    return obj
  }
  
  if (obj instanceof Date) {
    return new Date(obj.getTime()) as T
  }
  
  if (Array.isArray(obj)) {
    return obj.map(item => deepClone(item)) as T
  }
  
  const clonedObj = {} as T
  for (const key in obj) {
    if (obj.hasOwnProperty(key)) {
      clonedObj[key] = deepClone(obj[key])
    }
  }
  
  return clonedObj
}

// Merge utility
export function mergeDeep<T>(target: T, source: Partial<T>): T {
  const result = { ...target }
  
  for (const key in source) {
    if (source.hasOwnProperty(key)) {
      const sourceValue = source[key]
      const targetValue = result[key]
      
      if (
        sourceValue &&
        typeof sourceValue === 'object' &&
        !Array.isArray(sourceValue) &&
        targetValue &&
        typeof targetValue === 'object'
      ) {
        result[key] = mergeDeep(targetValue, sourceValue as any)
      } else {
        result[key] = sourceValue as any
      }
    }
  }
  
  return result
}

// Environment variable utilities
export function getRequiredEnvVar(name: string): string {
  const value = process.env[name]
  if (!value) {
    throw new Error('Required environment variable ' + name + ' is missing')
  }
  return value
}

export function getEnvVar(name: string, defaultValue?: string): string | undefined {
  return process.env[name] || defaultValue
}

export function getEnvBool(name: string, defaultValue: boolean = false): boolean {
  const value = process.env[name]
  return value ? value.toLowerCase() === 'true' : defaultValue
}

// JSON utilities
export function safeJSONParse<T>(jsonString: string, defaultValue: T): T {
  try {
    return JSON.parse(jsonString)
  } catch {
    return defaultValue
  }
}

export function safeJSONStringify(obj: any, indent?: number): string {
  try {
    return JSON.stringify(obj, null, indent)
  } catch (error) {
    return JSON.stringify({ error: 'JSON serialization failed' })
  }
}

// Array utilities
export function chunk<T>(array: T[], size: number): T[][] {
  const chunks: T[][] = []
  
  for (let i = 0; i < array.length; i += size) {
    chunks.push(array.slice(i, i + size))
  }
  
  return chunks
}

export function unique<T>(array: T[]): T[] {
  return [...new Set(array)]
}

export function shuffle<T>(array: T[]): T[] {
  const shuffled = [...array]
  
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]]
  }
  
  return shuffled
}

// Number utilities
export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max)
}

export function roundTo(value: number, decimals: number): number {
  const factor = Math.pow(10, decimals)
  return Math.round(value * factor) / factor
}

// String utilities
export function truncate(text: string, maxLength: number): string {
  if (text.length <= maxLength) {
    return text
  }
  return text.substring(0, maxLength - 3) + '...'
}

export function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1)
}

export function snakeCaseToCamelCase(text: string): string {
  return text.replace(/_([a-z])/g, (_, char) => char.toUpperCase())
}

// Performance utilities
export function measureTime<T>(callback: () => T): { result: T; duration: number } {
  const start = performance.now()
  const result = callback()
  const duration = performance.now() - start
  
  return { result, duration }
}

export function asyncMeasureTime<T>(callback: () => Promise<T>): Promise<{ result: T; duration: number }> {
  const start = performance.now()
  return callback().then(result => ({
    result,
    duration: performance.now() - start
  }))
}

// Retry utilities
export async function withRetry<T>(
  fn: () => Promise<T>,
  options: {
    maxAttempts?: number
    delayMs?: number
    backoffFactor?: number
    onError?: (error: any, attempt: number) => boolean
  } = {}
): Promise<T> {
  const {
    maxAttempts = 3,
    delayMs = 1000,
    backoffFactor = 2,
    onError = () => true
  } = options
  
  let lastError: any
  
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn()
    } catch (error) {
      lastError = error
      
      if (onError(error, attempt)) {
        if (attempt < maxAttempts) {
          const delay = delayMs * Math.pow(backoffFactor, attempt - 1)
          console.warn('Attempt ' + attempt + ' failed, retrying in ' + delay + 'ms:', error)
          await new Promise(resolve => setTimeout(resolve, delay))
        }
      } else {
        throw error
      }
    }
  }
  
  throw lastError
}

// Cache utilities
export class SimpleCache<T> {
  private cache = new Map<string, { value: T; expires: number }>()
  
  constructor(private ttlMs: number = 60000) {}
  
  set(key: string, value: T): void {
    this.cache.set(key, {
      value,
      expires: Date.now() + this.ttlMs
    })
  }
  
  get(key: string): T | null {
    const item = this.cache.get(key)
    
    if (!item) {
      return null
    }
    
    if (Date.now() > item.expires) {
      this.cache.delete(key)
      return null
    }
    
    return item.value
  }
  
  delete(key: string): boolean {
    return this.cache.delete(key)
  }
  
  clear(): void {
    this.cache.clear()
  }
  
  size(): number {
    this.cleanup()
    return this.cache.size
  }
  
  private cleanup(): void {
    const now = Date.now()
    for (const [key, item] of this.cache.entries()) {
      if (now > item.expires) {
        this.cache.delete(key)
      }
    }
  }
}

// Export all utilities as a namespace
export const MonitoringUtils = {
  generateUUID,
  generateCorrelationId,
  formatTimestamp,
  formatDuration,
  formatBytes,
  calculatePercentage,
  colors,
  createMonitoringError,
  isValidUrl,
  isValidEmail,
  RateLimiter,
  debounce,
  throttle,
  deepClone,
  mergeDeep,
  getRequiredEnvVar,
  getEnvVar,
  getEnvBool,
  safeJSONParse,
  safeJSONStringify,
  chunk,
  unique,
  shuffle,
  clamp,
  roundTo,
  truncate,
  capitalize,
  snakeCaseToCamelCase,
  measureTime,
  asyncMeasureTime,
  withRetry,
  SimpleCache
}
