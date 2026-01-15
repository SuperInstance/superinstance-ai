/**
 * OpenTelemetry Initialization
 *
 * Initialize OpenTelemetry SDK with exporters, resource detection,
 * and automatic instrumentation.
 */

import { NodeSDK } from '@opentelemetry/sdk-node';
import { Resource } from '@opentelemetry/resources';
import {
  SemanticResourceAttributes,
  SemanticAttributeKeys,
} from '@opentelemetry/semantic-conventions';
import { ConsoleSpanExporter } from '@opentelemetry/sdk-trace-node';
import { OTLPTraceExporter } from '@opentelemetry/exporter-trace-otlp-grpc';
import { OTLPMetricExporter } from '@opentelemetry/exporter-metrics-otlp-grpc';
import { PeriodicExportingMetricReader } from '@opentelemetry/sdk-metrics';

import type { ObservabilityConfig, ServiceIdentity } from './types';

// ============================================================================
// Initialize OpenTelemetry SDK
// ============================================================================

export interface InitOptions {
  service: ServiceIdentity;
  config: ObservabilityConfig;
}

/**
 * Initialize OpenTelemetry SDK
 */
export function initOpenTelemetry(options: InitOptions): NodeSDK {
  const { service, config } = options;

  // Create resource
  const resource = Resource.default().merge(
    new Resource({
      [SemanticResourceAttributes.SERVICE_NAME]: service.name,
      [SemanticResourceAttributes.SERVICE_VERSION]: service.version,
      [SemanticResourceAttributes.DEPLOYMENT_ENVIRONMENT]: service.environment,
      [SemanticResourceAttributes.SERVICE_INSTANCE_ID]: service.instanceId || 'unknown',
      [SemanticResourceAttributes.SERVICE_NAMESPACE]: service.namespace || 'superinstance',
    })
  );

  // Configure trace exporter
  let traceExporter;
  switch (config.tracing?.exporter) {
    case 'otlp-grpc':
      traceExporter = new OTLPTraceExporter({
        url: config.exporters?.otlp?.endpoint || 'http://localhost:4317',
        headers: config.exporters?.otlp?.headers,
        compression: config.exporters?.otlp?.compression || 'gzip',
        timeout: config.exporters?.otlp?.timeout || 10000,
      });
      break;

    case 'console':
    default:
      traceExporter = new ConsoleSpanExporter();
      break;
  }

  // Configure metric exporter
  let metricReader;
  if (config.metrics?.enabled) {
    const metricExporter = new OTLPMetricExporter({
      url: config.exporters?.otlp?.endpoint || 'http://localhost:4317',
      headers: config.exporters?.otlp?.headers,
      compression: config.exporters?.otlp?.compression || 'gzip',
      timeout: config.exporters?.otlp?.timeout || 10000,
    });

    metricReader = new PeriodicExportingMetricReader({
      exporter: metricExporter,
      exportIntervalMillis: config.metrics?.exportInterval || 60000,
      exportTimeoutMillis: config.metrics?.exportTimeout || 30000,
    });
  }

  // Create and configure SDK
  const sdk = new NodeSDK({
    resource,
    traceExporter,
    metricReader,
    spanProcessors: config.tracing?.batchTimeout ? [] : undefined,
    autoDetectResources: true,
    instrumentations: [],
  });

  // Start SDK
  sdk.start();

  return sdk;
}

/**
 * Shutdown OpenTelemetry SDK
 */
export async function shutdownOpenTelemetry(sdk: NodeSDK): Promise<void> {
  await sdk.shutdown();
}
