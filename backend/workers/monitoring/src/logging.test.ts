import { describe, it, expect, beforeEach, vi } from 'vitest'
import { LoggingHandler } from './logging'
import { MonitoringUtils } from '@superinstance/monitoring'

describe('LoggingHandler', () => {
  let logging: LoggingHandler
  let consoleSpy: any

  beforeEach(() => {
    logging = new LoggingHandler()
    consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {})
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  describe('constructor', () => {
    it('should create a new logging handler with default configuration', () => {
      expect(logging).toBeDefined()
    })
  })

  describe('log levels', () => {
    it('should log debug messages', () => {
      const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {})
      logging.debug('Debug message')
      expect(consoleSpy).toHaveBeenCalled()
    })

    it('should log info messages', () => {
      const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {})
      logging.info('Info message')
      expect(consoleSpy).toHaveBeenCalled()
    })

    it('should log warning messages', () => {
      const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {})
      logging.warn('Warning message')
      expect(consoleSpy).toHaveBeenCalled()
    })

    it('should log error messages', () => {
      const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {})
      logging.error('Error message')
      expect(consoleSpy).toHaveBeenCalled()
    })
  })

  describe('business event logging', () => {
    it('should log user activity events', () => {
      const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {})
      logging.logBusinessEvent('user_login', { ip: '127.0.0.1' }, 'user123', 'trace123')
      expect(consoleSpy).toHaveBeenCalled()
    })

    it('should log API call events', () => {
      const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {})
      logging.logApiCall('/api/users', 'GET', 'user123', 123, 200, 'trace123')
      expect(consoleSpy).toHaveBeenCalled()
    })
  })

  describe('log querying', () => {
    beforeEach(() => {
      logging.info('Test log 1', { data: 'value1' })
      logging.error('Test log 2', { data: 'value2' })
      logging.info('Test log 3', { data: 'value3' })
    })

    it('should query logs by level', () => {
      const errorLogs = logging.queryLogs({ level: 'error' })
      expect(errorLogs).toHaveLength(1)
      expect(errorLogs[0].message).toBe('Test log 2')
    })

    it('should query logs by trace ID', () => {
      const logs = logging.queryLogs({ traceId: 'trace123' })
      expect(logs).toHaveLength(0) // No logs with this trace ID
    })

    it('should query logs with time range', () => {
      const startTime = new Date().getTime() - 60000 // 1 minute ago
      const logs = logging.queryLogs({ startTime })
      expect(logs.length).toBeGreaterThan(0)
    })

    it('should limit query results', () => {
      const logs = logging.queryLogs({ limit: 1 })
      expect(logs).toHaveLength(1)
    })
  })

  describe('log statistics', () => {
    beforeEach(() => {
      logging.info('Info message 1')
      logging.info('Info message 2')
      logging.warn('Warning message')
      logging.error('Error message')
    })

    it('should return correct log statistics', () => {
      const stats = logging.getLogStats()
      expect(stats.total).toBe(4)
      expect(stats.byLevel.info).toBe(2)
      expect(stats.byLevel.warn).toBe(1)
      expect(stats.byLevel.error).toBe(1)
    })
  })

  describe('log export', () => {
    beforeEach(() => {
      logging.info('Export test message')
    })

    it('should export logs and clear buffer', () => {
      const logs = logging.exportLogs()
      expect(logs).toHaveLength(1)
      expect(logs[0].message).toBe('Export test message')
    })
  })
})
