/**
 * SuperInstance.AI - Setup Wizard Welcome Step
 *
 * Welcome screen for the setup wizard with overview of free services
 * and cost-saving benefits.
 */

import * as React from 'react';

export interface WelcomeStepProps {
  onStart: () => void;
  onSkip: () => void;
  hasExistingConfig: boolean;
}

export const WelcomeStep: React.FC<WelcomeStepProps> = ({
  onStart,
  onSkip,
  hasExistingConfig,
}) => {
  return (
    <div className="setup-wizard-content welcome-step">
      <div className="welcome-header">
        <div className="welcome-icon">
          <i className="fa fa-rocket" />
        </div>
        <h1>Welcome to SuperInstance.AI Setup</h1>
        <p className="welcome-subtitle">
          Configure free AI services and save up to 94% on infrastructure costs
        </p>
      </div>

      <div className="welcome-benefits">
        <h2>Why Configure Free Services?</h2>
        <div className="benefits-grid">
          <div className="benefit-card">
            <div className="benefit-icon cost-icon">
              <i className="fa fa-dollar-sign" />
            </div>
            <h3>Save Money</h3>
            <p>
              Reduce your AI costs from <strong>$32/month</strong> to{' '}
              <strong>$2/month</strong> per user with intelligent routing.
            </p>
          </div>

          <div className="benefit-card">
            <div className="benefit-icon speed-icon">
              <i className="fa fa-bolt" />
            </div>
            <h3>Improve Speed</h3>
            <p>
              Edge inference with <strong>sub-100ms latency</strong> using
              Cloudflare Workers AI.
            </p>
          </div>

          <div className="benefit-card">
            <div className="benefit-icon privacy-icon">
              <i className="fa fa-shield-alt" />
            </div>
            <h3>Enhanced Privacy</h3>
            <p>
              Run models locally with Ollama or use privacy-first cloud services
              that don't log your data.
            </p>
          </div>

          <div className="benefit-card">
            <div className="benefit-icon reliability-icon">
              <i className="fa fa-check-circle" />
            </div>
            <h3>Better Reliability</h3>
            <p>
              Multiple provider fallbacks ensure your application stays online
              even when one service is down.
            </p>
          </div>
        </div>
      </div>

      <div className="welcome-services">
        <h2>Available Free Services</h2>
        <div className="services-list">
          <div className="service-item">
            <div className="service-badge cloudflare">Cloudflare</div>
            <div className="service-info">
              <strong>Workers AI</strong>
              <span className="service-tier">10K requests/day free</span>
            </div>
          </div>
          <div className="service-item">
            <div className="service-badge groq">Groq</div>
            <div className="service-info">
              <strong>Fast Inference</strong>
              <span className="service-tier">High rate limits</span>
            </div>
          </div>
          <div className="service-item">
            <div className="service-badge deepseek">DeepSeek</div>
            <div className="service-info">
              <strong>Coding Specialist</strong>
              <span className="service-tier">$5 free credits</span>
            </div>
          </div>
          <div className="service-item">
            <div className="service-badge ollama">Ollama</div>
            <div className="service-info">
              <strong>Local Models</strong>
              <span className="service-tier">100% free</span>
            </div>
          </div>
          <div className="service-item">
            <div className="service-badge brave">Brave Search</div>
            <div className="service-info">
              <strong>Web Search</strong>
              <span className="service-tier">2K requests/month free</span>
            </div>
          </div>
          <div className="service-item">
            <div className="service-badge wikipedia">Wikipedia</div>
            <div className="service-info">
              <strong>Knowledge Base</strong>
              <span className="service-tier">Unlimited free</span>
            </div>
          </div>
        </div>
      </div>

      <div className="welcome-timeline">
        <h2>Setup Process</h2>
        <div className="timeline">
          <div className="timeline-step">
            <div className="step-number">1</div>
            <div className="step-content">
              <h4>Select Services</h4>
              <p>Choose which free services you want to configure</p>
            </div>
          </div>
          <div className="timeline-step">
            <div className="step-number">2</div>
            <div className="step-content">
              <h4>Enter API Keys</h4>
              <p>We'll auto-detect what we can, you fill in the rest</p>
            </div>
          </div>
          <div className="timeline-step">
            <div className="step-number">3</div>
            <div className="step-content">
              <h4>Test Connections</h4>
              <p>Verify all services are working correctly</p>
            </div>
          </div>
          <div className="timeline-step">
            <div className="step-number">4</div>
            <div className="step-content">
              <h4>Start Saving</h4>
              <p>Begin using optimized AI routing immediately</p>
            </div>
          </div>
        </div>
      </div>

      <div className="welcome-actions">
        <button className="si-button primary large" onClick={onStart}>
          <i className="fa fa-arrow-right" />
          Get Started
        </button>
        {hasExistingConfig && (
          <button className="si-button secondary" onClick={onSkip}>
            Use Existing Configuration
          </button>
        )}
        <button className="si-button text" onClick={onSkip}>
          Maybe Later
        </button>
      </div>

      <div className="welcome-footer">
        <p>
          <i className="fa fa-info-circle" />
          You can always configure services later via Settings &gt; AI Services
        </p>
      </div>
    </div>
  );
};

export default WelcomeStep;
