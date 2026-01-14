import { performance } from 'perf_hooks'
import os from 'os'
import fs from 'fs'
import { exec } from 'child_process'
import { promisify } from 'util'

const execAsync = promisify(exec)

export class HealthCheckHandler {
  private lastHealthCheck = 0
  private healthHistory: any[] = []
  private maxHistorySize = 100
  private serviceStatuses = new Map<string, ServiceHealth>()
  
  constructor() {
    // Initialize default service statuses
    this.initializeServiceStatuses()
    
    // Run periodic health checks
    setInterval(() => this.runPeriodicHealthCheck(), 30000) // Every 30 seconds
  }
  
  checkAll(): HealthCheckResult {
    const checkTime = Date.now()
    this.lastHealthCheck = checkTime
    
    const results: ServiceHealth[] = []
    let overallHealthy = true
    
    // Check system health
    const systemHealth = this.checkSystemHealth()
    results.push(systemHealth)
    if (!systemHealth.healthy) overallHealthy = false
    
    // Check service health
    for (const [serviceName, status] of this.serviceStatuses) {
      const serviceHealth = this.checkServiceHealth(serviceName)
      results.push(serviceHealth)
      if (!serviceHealth.healthy) overallHealthy = false
    }
    
    // Check database connectivity (if applicable)
    const dbHealth = this.checkDatabaseHealth()
    results.push(dbHealth)
    if (!dbHealth.healthy) overallHealthy = false
    
    // Check external dependencies
    const externalHealth = this.checkExternalDependencies()
    results.push(externalHealth)
    if (!externalHealth.healthy) overallHealthy = false
    
    // Store health check result
    const healthResult: HealthCheckResult = {
      overallHealthy,
      timestamp: checkTime,
      uptime: process.uptime(),
      checks: results,
      summary: this.generateHealthSummary(results)
    }
    
    // Store in history
    this.addToHistory(healthResult)
    
    return healthResult
  }
  
  checkSystemHealth(): ServiceHealth {
    try {
      const startCheck = performance.now()
      
      // Get system metrics
      const systemInfo = {
        cpu: this.getCpuUsage(),
        memory: this.getMemoryUsage(),
        disk: this.getDiskUsage(),
        uptime: process.uptime(),
        version: process.version,
        platform: process.platform
      }
      
      const checkDuration = performance.now() - startCheck
      
      const healthy = (
        systemInfo.cpu < 90 && // Less than 90% CPU
        systemInfo.memory.percent < 85 && // Less than 85% memory
        systemInfo.disk.percent < 90 // Less than 90% disk
      )
      
      return {
        service: 'system',
        healthy,
        details: systemInfo,
        checkDuration,
        lastChecked: Date.now(),
        message: healthy ? 'System healthy' : 'System under strain'
      }
    } catch (error) {
      return {
        service: 'system',
        healthy: false,
        details: { error: error instanceof Error ? error.message : 'Unknown error' },
        checkDuration: 0,
        lastChecked: Date.now(),
        message: 'System health check failed'
      }
    }
  }
  
  checkServiceHealth(serviceName: string): ServiceHealth {
    const status = this.serviceStatuses.get(serviceName)
    
    if (!status) {
      return {
        service: serviceName,
        healthy: false,
        details: { error: 'Service not configured' },
        checkDuration: 0,
        lastChecked: Date.now(),
        message: 'Service not configured'
      }
    }
    
    try {
      const startCheck = performance.now()
      
      // Check if service is running
      const isRunning = this.isServiceRunning(serviceName)
      
      // Check recent error rate
      const errorRate = this.getServiceErrorRate(serviceName)
      
      // Check response time
      const avgResponseTime = this.getServiceResponseTime(serviceName)
      
      const checkDuration = performance.now() - startCheck
      
      const healthy = isRunning && errorRate < 0.05 && avgResponseTime < 5000
      
      // Update status
      status.lastChecked = Date.now()
      status.healthy = healthy
      status.checkDuration = checkDuration
      status.message = healthy ? 'Service healthy' : 'Service issues detected'
      
      return status
    } catch (error) {
      status.healthy = false
      status.message = 'Health check failed'
      return status
    }
  }
  
  checkDatabaseHealth(): ServiceHealth {
    try {
      const startCheck = performance.now()
      
      // This would check actual database connectivity
      // For now, simulate a check
      const isHealthy = Math.random() > 0.1 // 90% chance of healthy
      
      const checkDuration = performance.now() - startCheck
      
      return {
        service: 'database',
        healthy: isHealthy,
        details: {
          connectionPool: {
            used: 5,
            total: 10,
            free: 5
          }
        },
        checkDuration,
        lastChecked: Date.now(),
        message: isHealthy ? 'Database connection healthy' : 'Database connection issues'
      }
    } catch (error) {
      return {
        service: 'database',
        healthy: false,
        details: { error: error instanceof Error ? error.message : 'Unknown error' },
        checkDuration: 0,
        lastChecked: Date.now(),
        message: 'Database health check failed'
      }
    }
  }
  
  checkExternalDependencies(): ServiceHealth {
    const dependencies = [
      { name: 'cloudflare-worker', url: 'https://api.cloudflare.com' },
      { name: 'github-api', url: 'https://api.github.com' },
      { name: 'openai-api', url: 'https://api.openai.com' }
    ]
    
    const results: any[] = []
    let allHealthy = true
    
    for (const dep of dependencies) {
      try {
        // This would make actual HTTP requests
        // For now, simulate
        const healthy = Math.random() > 0.2 // 80% chance of healthy
        
        results.push({
          name: dep.name,
          url: dep.url,
          healthy
        })
        
        if (!healthy) allHealthy = false
      } catch (error) {
        results.push({
          name: dep.name,
          url: dep.url,
          healthy: false,
          error: error instanceof Error ? error.message : 'Unknown error'
        })
        allHealthy = false
      }
    }
    
    return {
      service: 'external-dependencies',
      healthy: allHealthy,
      details: { dependencies: results },
      checkDuration: 0,
      lastChecked: Date.now(),
      message: allHealthy ? 'All dependencies healthy' : 'Some dependencies failing'
    }
  }
  
  getSystemMetrics(): SystemMetrics {
    return {
      timestamp: Date.now(),
      cpu: this.getCpuUsage(),
      memory: this.getMemoryUsage(),
      disk: this.getDiskUsage(),
      network: this.getNetworkStats(),
      processes: this.getProcessStats()
    }
  }
  
  getServiceStatus(): ServiceHealth[] {
    return Array.from(this.serviceStatuses.values())
  }
  
  getServiceHistory(serviceName: string, limit: number = 50): any[] {
    return this.healthHistory
      .filter(h => h.checks.some((c: any) => c.service === serviceName))
      .slice(-limit)
  }
  
  private initializeServiceStatuses(): void {
    const services = [
      'memory',
      'slm-swarm',
      'asset-generation',
      'voice-pipeline',
      'langgraph',
      'agent-director',
      'godot-integration',
      'mcp-server',
      'tracing',
      'escalation'
    ]
    
    services.forEach(service => {
      this.serviceStatuses.set(service, {
        service,
        healthy: true,
        details: {},
        checkDuration: 0,
        lastChecked: Date.now(),
        message: 'Service initialized'
      })
    })
  }
  
  private getCpuUsage(): CpuUsage {
    const cpus = os.cpus()
    let totalIdle = 0
    let totalTick = 0
    
    cpus.forEach(cpu => {
      for (const type in cpu.times) {
        totalTick += cpu.times[type as keyof typeof cpu.times]
      }
      totalIdle += cpu.times.idle
    })
    
    const totalUsage = totalTick - totalIdle
    const usagePercent = (totalUsage / totalTick) * 100
    
    return {
      percent: usagePercent,
      cores: cpus.length,
      totalUsage,
      totalTick
    }
  }
  
  private getMemoryUsage(): MemoryUsage {
    const total = os.totalmem()
    const free = os.freemem()
    const used = total - free
    const percent = (used / total) * 100
    
    return {
      total,
      free,
      used,
      percent,
      heapUsed: process.memoryUsage().heapUsed,
      heapTotal: process.memoryUsage().heapTotal,
      external: process.memoryUsage().external
    }
  }
  
  private getDiskUsage(): DiskUsage {
    // This would need actual disk stats
    // For now, return mock data
    return {
      total: 1000000000, // 1GB
      used: 500000000, // 500MB
      free: 500000000, // 500MB
      percent: 50
    }
  }
  
  private getNetworkStats(): NetworkStats {
    const interfaces = os.networkInterfaces()
    const stats: NetworkStats = {
      interfaces: {}
    }
    
    for (const name in interfaces) {
      const addresses = interfaces[name]
      if (addresses) {
        stats.interfaces[name] = addresses.map(addr => ({
          address: addr.address,
          netmask: addr.netmask,
          family: addr.family,
          mac: addr.mac,
          internal: addr.internal,
          cidr: addr.cidr
        }))
      }
    }
    
    return stats
  }
  
  private getProcessStats(): ProcessStats {
    return {
      pid: process.pid,
      memory: process.memoryUsage(),
      uptime: process.uptime(),
      cpu: process.cpuUsage(),
      version: process.version,
      platform: process.platform,
      arch: process.arch
    }
  }
  
  private isServiceRunning(serviceName: string): boolean {
    // Check if service process is running
    // This would implement actual service monitoring
    return Math.random() > 0.05 // 95% chance of running
  }
  
  private getServiceErrorRate(serviceName: string): number {
    // Get recent error rate for service
    // This would track actual errors
    return Math.random() * 0.1 // Random error rate 0-10%
  }
  
  private getServiceResponseTime(serviceName: string): number {
    // Get average response time for service
    // This would track actual response times
    return Math.random() * 2000 + 100 // 100-2100ms
  }
  
  private generateHealthSummary(checks: ServiceHealth[]): string {
    const total = checks.length
    const healthy = checks.filter(c => c.healthy).length
    const unhealthy = total - healthy
    
    if (unhealthy === 0) {
      return `${total} services healthy`
    }
    
    return `${healthy}/${total} services healthy (${unhealthy} failing)`
  }
  
  private runPeriodicHealthCheck(): void {
    const result = this.checkAll()
    
    // Log if there are unhealthy services
    if (!result.overallHealthy) {
      console.warn('Health check detected issues:', result.summary)
    }
  }
  
  private addToHistory(result: HealthCheckResult): void {
    this.healthHistory.push(result)
    
    // Maintain history size
    if (this.healthHistory.length > this.maxHistorySize) {
      this.healthHistory = this.healthHistory.slice(-this.maxHistorySize)
    }
  }
}

// Type definitions
interface HealthCheckResult {
  overallHealthy: boolean
  timestamp: number
  uptime: number
  checks: ServiceHealth[]
  summary: string
}

interface ServiceHealth {
  service: string
  healthy: boolean
  details: any
  checkDuration: number
  lastChecked: number
  message: string
}

interface SystemMetrics {
  timestamp: number
  cpu: CpuUsage
  memory: MemoryUsage
  disk: DiskUsage
  network: NetworkStats
  processes: ProcessStats
}

interface CpuUsage {
  percent: number
  cores: number
  totalUsage: number
  totalTick: number
}

interface MemoryUsage {
  total: number
  free: number
  used: number
  percent: number
  heapUsed: number
  heapTotal: number
  external: number
}

interface DiskUsage {
  total: number
  used: number
  free: number
  percent: number
}

interface NetworkStats {
  interfaces: {
    [key: string]: Array<{
      address: string
      netmask: string
      family: string
      mac: string
      internal: boolean
      cidr?: string
    }>
  }
}

interface ProcessStats {
  pid: number
  memory: NodeJS.MemoryUsage
  uptime: number
  cpu: NodeJS.CpuUsage
  version: string
  platform: string
  arch: string
}
