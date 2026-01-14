import { diag, DiagConsoleLogger, DiagLogLevel } from '@opentelemetry/api'
import { NodeTracerProvider } from '@opentelemetry/sdk-trace-node'
import { Resource } from '@opentelemetry/resources'
import { SemanticResourceAttributes } from '@opentelemetry/semantic-conventions'
import { OTLPTraceExporter } from '@opentelemetry/exporter-trace-otlp-http'
import { SimpleSpanProcessor } from '@opentelemetry/sdk-trace-base'
import type { Context } from 'hono'
import crypto from 'crypto'

export class TracingHandler {
  private provider: NodeTracerProvider
  private exporter: OTLPTraceExporter
  private activeSpans = new Map<string, any>()
  
  constructor() {
    // Set up logging
    diag.setLogger(new DiagConsoleLogger(), DiagLogLevel.DEBUG)
    
    // Set up exporter
    this.exporter = new OTLPTraceExporter({
      url: process.env.OTLP_ENDPOINT || 'http://localhost:4318/v1/traces'
    })
    
    // Set up provider with resource
    this.provider = new NodeTracerProvider({
      resource: new Resource({
        [SemanticResourceAttributes.SERVICE_NAME]: 'superinstance-monitoring',
        [SemanticResourceAttributes.SERVICE_VERSION]: '1.0.0',
        [SemanticResourceAttributes.DEPLOYMENT_ENVIRONMENT]: process.env.NODE_ENV || 'development'
      }),
      spanProcessors: [
        new SimpleSpanProcessor(this.exporter)
      ]
    })
    
    // Initialize provider
    this.provider.register()
  }
  
  startTrace(c: Context): { traceId: string; spanId: string; startTime: number } {
    // Generate or extract trace ID from headers
    const traceId = this.extractTraceId(c)
    const spanId = crypto.randomUUID()
    const startTime = Date.now()
    
    // Create root span
    const tracer = this.provider.getTracer('superinstance')
    const span = tracer.startSpan('http_request', {
      attributes: {
        'http.method': c.req.method,
        'http.url': c.req.path,
        'http.user_agent': c.req.header('user-agent') || 'unknown',
        'http.host': c.req.header('host') || 'unknown',
        'http.x_forwarded_for': c.req.header('x-forwarded-for') || 'unknown',
        'http.cf_connecting_ip': c.req.header('cf-connecting-ip') || 'unknown',
        'service.name': 'monitoring-service'
      },
      parent: traceId ? this.extractContextFromTraceId(traceId) : undefined
    })
    
    // Store active span
    this.activeSpans.set(spanId, span)
    
    return {
      traceId: span.spanContext().traceId,
      spanId: span.spanContext().spanId,
      startTime
    }
  }
  
  endSpan(spanId: string): void {
    const span = this.activeSpans.get(spanId)
    if (span) {
      span.end()
      this.activeSpans.delete(spanId)
    }
  }
  
  traceSpan(options: {
    name: string
    traceId: string
    spanId: string
    attributes?: Record<string, string | number | boolean>
    startTime?: number
  }): string {
    const tracer = this.provider.getTracer('superinstance')
    
    // Find parent span
    const parentSpan = this.findSpanByTraceId(options.traceId)
    const parentContext = parentSpan?.spanContext()
    
    const span = tracer.startSpan(options.name, {
      attributes: {
        ...options.attributes,
        'service.name': 'monitoring-service'
      },
      parent: parentContext
    })
    
    const newSpanId = span.spanContext().spanId
    this.activeSpans.set(newSpanId, span)
    
    // End span if provided startTime
    if (options.startTime) {
      span.end(options.startTime)
      this.activeSpans.delete(newSpanId)
    }
    
    return newSpanId
  }
  
  getTraces(traceId?: string): any[] {
    // In a real implementation, this would query your tracing backend
    // For now, return stored traces
    if (traceId) {
      return this.findTracesByTraceId(traceId)
    }
    return Array.from(this.activeSpans.values()).map(span => this.spanToJSON(span))
  }
  
  private extractTraceId(c: Context): string | null {
    const headers = c.req.header()
    
    // Check for TraceContext headers
    if (headers['traceparent']) {
      return headers['traceparent']
    }
    
    if (headers['x-request-id']) {
      return headers['x-request-id']
    }
    
    return null
  }
  
  private extractContextFromTraceId(traceId: string): any {
    // Parse traceparent format: version-trace-id-parent-id-flags
    // Example: 00-0af7651916cd43dd8448eb211c80319c-00f067aa0ba902b7-01
    const parts = traceId.split('-')
    if (parts.length >= 4) {
      return {
        traceId: parts[1],
        spanId: parts[2],
        traceFlags: parts[3]
      }
    }
    return undefined
  }
  
  private findSpanByTraceId(traceId: string): any | undefined {
    return Array.from(this.activeSpans.values()).find(span => 
      span.spanContext().traceId === traceId
    )
  }
  
  private findTracesByTraceId(traceId: string): any[] {
    // This would typically query your tracing backend
    // For now, return stored spans matching the trace ID
    return Array.from(this.activeSpans.values())
      .filter(span => span.spanContext().traceId === traceId)
      .map(span => this.spanToJSON(span))
  }
  
  private spanToJSON(span: any): any {
    return {
      traceId: span.spanContext().traceId,
      spanId: span.spanContext().spanId,
      parentSpanId: span.parent?.spanContext()?.spanId,
      startTime: span.startTime[0],
      endTime: span.endTime?.[0],
      duration: span.duration,
      name: span.name,
      attributes: span.attributes,
      status: span.status,
      events: span.events,
      links: span.links,
      kind: span.kind
    }
  }
  
  generateCorrelationId(): string {
    return crypto.randomUUID()
  }
  
  getActiveSpans(): number {
    return this.activeSpans.size
  }
  
  exportTraces(): void {
    // Force export any pending spans
    this.exporter.forceFlush()
  }
}
