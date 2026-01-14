import winston from 'winston'
import { TransportStreamOptions } from 'winston-transport'
import type { Context } from 'hono'

export class LoggingHandler {
  private logger: winston.Logger
  private logBuffer: any[] = []
  private maxBufferSize = 1000
  
  constructor() {
    this.logger = winston.createLogger({
      level: process.env.LOG_LEVEL || 'info',
      format: winston.format.combine(
        winston.format.timestamp(),
        winston.format.errors({ stack: true }),
        winston.format.json()
      ),
      defaultMeta: { service: 'superinstance-monitoring' },
      transports: [
        new winston.transports.Console({
          format: winston.format.combine(
            winston.format.colorize(),
            winston.format.simple()
          )
        }),
        new winston.transports.File({
          filename: 'logs/error.log',
          level: 'error',
          format: winston.format.json()
        }),
        new winston.transports.File({
          filename: 'logs/combined.log',
          format: winston.format.json()
        }),
        // Cloudflare logging integration
        new CloudflareTransport({
          level: 'info'
        })
      ]
    })
  }
  
  debug(message: string, meta?: any, traceContext?: any): void {
    this.logger.debug(message, { ...meta, timestamp: new Date().toISOString() })
    this.addToBuffer({ level: 'debug', message, meta, timestamp: Date.now() }, traceContext)
  }
  
  info(message: string, meta?: any, traceContext?: any): void {
    this.logger.info(message, { ...meta, timestamp: new Date().toISOString() })
    this.addToBuffer({ level: 'info', message, meta, timestamp: Date.now() }, traceContext)
  }
  
  warn(message: string, meta?: any, traceContext?: any): void {
    this.logger.warn(message, { ...meta, timestamp: new Date().toISOString() })
    this.addToBuffer({ level: 'warn', message, meta, timestamp: Date.now() }, traceContext)
  }
  
  error(message: string, meta?: any, traceContext?: any): void {
    this.logger.error(message, { ...meta, timestamp: new Date().toISOString() })
    this.addToBuffer({ level: 'error', message, meta, timestamp: Date.now() }, traceContext)
  }
  
  traceRequest(method: string, path: string, traceId: string, spanId: string): void {
    this.info('Request received', {
      method,
      path,
      traceId,
      spanId
    }, { traceId, spanId })
  }
  
  logBusinessEvent(eventType: string, data: any, userId?: string, traceId?: string): void {
    const logData = {
      event: eventType,
      data,
      userId,
      timestamp: new Date().toISOString()
    }
    
    if (traceId) {
      logData['traceId'] = traceId
    }
    
    this.info('Business event', logData, traceId ? { traceId } : undefined)
    this.addToBuffer({
      level: 'info',
      message: 'Business event',
      meta: logData,
      timestamp: Date.now()
    }, traceId ? { traceId } : undefined)
  }
  
  logApiCall(endpoint: string, method: string, userId: string, responseTime: number, status: number, traceId: string): void {
    const logData = {
      endpoint,
      method,
      userId,
      responseTime,
      status,
      timestamp: new Date().toISOString()
    }
    
    this.info('API call', logData, { traceId })
    this.addToBuffer({
      level: 'info',
      message: 'API call',
      meta: logData,
      timestamp: Date.now()
    }, { traceId })
  }
  
  queryLogs(query: {
    level?: string
    traceId?: string
    startTime?: string
    endTime?: string
    message?: string
    limit?: number
  }): any[] {
    let filteredLogs = [...this.logBuffer]
    
    // Filter by level
    if (query.level) {
      filteredLogs = filteredLogs.filter(log => log.level === query.level)
    }
    
    // Filter by trace ID
    if (query.traceId) {
      filteredLogs = filteredLogs.filter(log => 
        log.meta?.traceId === query.traceId || 
        log.traceId === query.traceId
      )
    }
    
    // Filter by time range
    if (query.startTime) {
      const startTime = new Date(query.startTime).getTime()
      filteredLogs = filteredLogs.filter(log => log.timestamp >= startTime)
    }
    
    if (query.endTime) {
      const endTime = new Date(query.endTime).getTime()
      filteredLogs = filteredLogs.filter(log => log.timestamp <= endTime)
    }
    
    // Filter by message
    if (query.message) {
      const searchTerm = query.message.toLowerCase()
      filteredLogs = filteredLogs.filter(log => 
        log.message.toLowerCase().includes(searchTerm)
      )
    }
    
    // Limit results
    const limit = query.limit || 100
    filteredLogs = filteredLogs.slice(-limit)
    
    return filteredLogs.map(log => ({
      ...log,
      timestamp: new Date(log.timestamp).toISOString()
    }))
  }
  
  getLogStats(): any {
    const logsByLevel = {
      debug: 0,
      info: 0,
      warn: 0,
      error: 0
    }
    
    this.logBuffer.forEach(log => {
      logsByLevel[log.level]++
    })
    
    return {
      total: this.logBuffer.length,
      byLevel: logsByLevel,
      oldestLog: this.logBuffer.length > 0 ? 
        new Date(Math.min(...this.logBuffer.map(l => l.timestamp))).toISOString() : null,
      newestLog: this.logBuffer.length > 0 ? 
        new Date(Math.max(...this.logBuffer.map(l => l.timestamp))).toISOString() : null
    }
  }
  
  private addToBuffer(logEntry: any, traceContext?: any): void {
    const entry = {
      ...logEntry,
      id: crypto.randomUUID()
    }
    
    if (traceContext) {
      entry.traceContext = traceContext
    }
    
    this.logBuffer.push(entry)
    
    // Maintain buffer size
    if (this.logBuffer.length > this.maxBufferSize) {
      this.logBuffer = this.logBuffer.slice(-this.maxBufferSize)
    }
  }
  
  exportLogs(): any[] {
    const logs = [...this.logBuffer]
    this.logBuffer = [] // Clear buffer after export
    return logs
  }
}

// Custom Cloudflare transport for logging
class CloudflareTransport extends winston.Transport {
  log(info: any, next: () => void): void {
    setImmediate(next)
    
    // In a real implementation, this would send logs to Cloudflare
    // For now, we'll just simulate it
    console.log('Cloudflare log:', JSON.stringify(info))
    
    // You could integrate with Cloudflare's logging service here
    // This might include:
    // - Logging to Cloudflare Workers logging
    // - Sending to Cloudflare Logpush
    // - Integration with Cloudflare Analytics
  }
}
