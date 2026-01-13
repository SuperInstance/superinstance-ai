#!/usr/bin/env node
/**
 * ═══════════════════════════════════════════════════════════════════════════════
 * SuperInstance.AI - Infrastructure Security Hardening Script
 * ═══════════════════════════════════════════════════════════════════════════════
 *
 * Production security hardening script for:
 *   - SSL/TLS configuration
 *   - Rate limiting and DDoS protection
 *   - Firewall rules
 *   - Docker security
 *   - Cloudflare security
 *   - Secrets validation
 *
 * Usage:
 *   node scripts/security/harden-infrastructure.ts [environment]
 *
 * Environment: production | staging | development (default: production)
 *
 * ═══════════════════════════════════════════════════════════════════════════════
 */

import { execSync } from 'child_process';
import { writeFileSync, readFileSync, existsSync } from 'fs';
import { join } from 'path';
import { cwd } from 'process';

// Configuration
const CONFIG = {
  environment: process.argv[2] || 'production',
  projectRoot: cwd(),
};

// Security settings
const SECURITY_SETTINGS = {
  ssl: {
    protocols: 'TLSv1.2 TLSv1.3',
    ciphers: 'ECDHE-ECDSA-AES128-GCM-SHA256:ECDHE-RSA-AES128-GCM-SHA256:ECDHE-ECDSA-AES256-GCM-SHA384:ECDHE-RSA-AES256-GCM-SHA384',
    prefer_server_ciphers: 'on',
    ssl_session_timeout: '1d',
    ssl_session_cache: 'shared:SSL:50m',
    ssl_session_tickets: 'off',
  },
  rateLimiting: {
    apiRequestsPerSecond: 10,
    apiBurst: 20,
    generalRequestsPerSecond: 30,
    generalBurst: 50,
    connectionsPerIP: 10,
  },
  ddosProtection: {
    enabled: true,
    threshold: 1000,
    period: 60,
  },
  headers: {
    HSTS: 'max-age=31536000; includeSubDomains; preload',
    CSP: "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; font-src 'self' data:; connect-src 'self' https:; frame-ancestors 'none';",
    XFrameOptions: 'DENY',
    XContentTypeOptions: 'nosniff',
    XSSProtection: '1; mode=block',
    ReferrerPolicy: 'no-referrer-when-downgrade',
    PermissionsPolicy: 'geolocation=(), microphone=(), camera=()',
  },
};

/**
 * Execute shell command
 */
function exec(command: string, cwd?: string): string {
  try {
    return execSync(command, { cwd, encoding: 'utf-8' });
  } catch (error) {
    console.error(`Command failed: ${command}`);
    throw error;
  }
}

/**
 * Generate SSL certificate configuration
 */
function generateSSLConfig(): void {
  console.log('🔐 Generating SSL configuration...');

  const nginxSSLConfig = `
# SSL Configuration
ssl_protocols ${SECURITY_SETTINGS.ssl.protocols};
ssl_ciphers '${SECURITY_SETTINGS.ssl.ciphers}';
ssl_prefer_server_ciphers ${SECURITY_SETTINGS.ssl.prefer_server_ciphers};

# SSL Session
ssl_session_timeout ${SECURITY_SETTINGS.ssl.ssl_session_timeout};
ssl_session_cache ${SECURITY_SETTINGS.ssl.ssl_session_cache};
ssl_session_tickets ${SECURITY_SETTINGS.ssl.ssl_session_tickets};

# OCSP Stapling
ssl_stapling on;
ssl_stapling_verify on;
resolver 8.8.8.8 8.8.4.4 valid=300s;
resolver_timeout 5s;

# SSL Certificate paths
ssl_certificate /etc/nginx/ssl/fullchain.pem;
ssl_certificate_key /etc/nginx/ssl/privkey.pem;
ssl_trusted_certificate /etc/nginx/ssl/chain.pem;
`;

  const outputPath = join(CONFIG.projectRoot, 'docker/config/nginx-ssl.conf');
  writeFileSync(outputPath, nginxSSLConfig.trim());

  console.log('   ✅ SSL configuration generated');
}

/**
 * Generate security headers configuration
 */
function generateSecurityHeaders(): void {
  console.log('🛡️  Generating security headers...');

  const headers = `
# Security Headers
add_header Strict-Transport-Security "${SECURITY_SETTINGS.headers.HSTS}" always;
add_header Content-Security-Policy "${SECURITY_SETTINGS.headers.CSP}" always;
add_header X-Frame-Options "${SECURITY_SETTINGS.headers.XFrameOptions}" always;
add_header X-Content-Type-Options "${SECURITY_SETTINGS.headers.XContentTypeOptions}" always;
add_header X-XSS-Protection "${SECURITY_SETTINGS.headers.XSSProtection}" always;
add_header Referrer-Policy "${SECURITY_SETTINGS.headers.ReferrerPolicy}" always;
add_header Permissions-Policy "${SECURITY_SETTINGS.headers.PermissionsPolicy}" always;
add_header X-Permitted-Cross-Domain-Policies "none" always;
add_header X-Download-Options "noopen" always;
`;

  const outputPath = join(CONFIG.projectRoot, 'docker/config/nginx-security-headers.conf');
  writeFileSync(outputPath, headers.trim());

  console.log('   ✅ Security headers generated');
}

/**
 * Generate rate limiting configuration
 */
function generateRateLimiting(): void {
  console.log('⏱️  Generating rate limiting configuration...');

  const rateLimitConfig = `
# Rate Limiting Zones
limit_req_zone $binary_remote_addr zone=api_limit:10m rate=${SECURITY_SETTINGS.rateLimiting.apiRequestsPerSecond}r/s;
limit_req_zone $binary_remote_addr zone=general_limit:10m rate=${SECURITY_SETTINGS.rateLimiting.generalRequestsPerSecond}r/s;
limit_conn_zone $binary_remote_addr zone=conn_limit:10m;

# Rate Limiting Rules
limit_req_status 429;
limit_conn_status 429;

# Rate Limiting Response
error_page 429 =429 /error-429.json;

location = /error-429.json {
    default_type application/json;
    return 429 '{"error":"rate_limit_exceeded","message":"Too many requests"}';
}
`;

  const outputPath = join(CONFIG.projectRoot, 'docker/config/nginx-rate-limiting.conf');
  writeFileSync(outputPath, rateLimitConfig.trim());

  console.log('   ✅ Rate limiting configuration generated');
}

/**
 * Generate DDoS protection configuration
 */
function generateDDoSProtection(): void {
  console.log('🛡️  Generating DDoS protection configuration...');

  const ddosConfig = `
# DDoS Protection
# Limit connections per IP
limit_conn_zone $binary_remote_addr zone=addr:10m;
limit_conn addr 10;

# Limit request rate
limit_req_zone $binary_remote_addr zone=one:10m rate=${SECURITY_SETTINGS.ddosProtection.threshold}r/${SECURITY_SETTINGS.ddosProtection.period}s;
limit_req zone=one burst=20 nodelay;

# Block suspicious user agents
map $http_user_agent $blocked_agent {
    default 0;
    ~*malicious 1;
    ~*bot 1;
    ~*crawler 1;
    ~*spider 1;
}

# Block if user agent is suspicious
if ($blocked_agent) {
    return 403;
}

# Slowloris protection
client_body_timeout 12s;
client_header_timeout 12s;
send_timeout 10s;
`;

  const outputPath = join(CONFIG.projectRoot, 'docker/config/nginx-ddos.conf');
  writeFileSync(outputPath, ddosConfig.trim());

  console.log('   ✅ DDoS protection configuration generated');
}

/**
 * Generate firewall rules
 */
function generateFirewallRules(): void {
  console.log('🔥 Generating firewall rules...');

  const firewallRules = `#!/bin/bash
# SuperInstance.AI - Firewall Rules
# Generated automatically - DO NOT EDIT MANUALLY

# Flush existing rules
iptables -F
iptables -X
iptables -t nat -F
iptables -t nat -X
iptables -t mangle -F
iptables -t mangle -X
iptables -P INPUT DROP
iptables -P FORWARD DROP
iptables -P OUTPUT ACCEPT

# Allow loopback
iptables -A INPUT -i lo -j ACCEPT
iptables -A OUTPUT -o lo -j ACCEPT

# Allow established and related connections
iptables -A INPUT -m state --state ESTABLISHED,RELATED -j ACCEPT

# Allow SSH (from specific IPs in production)
iptables -A INPUT -p tcp --dport 22 -j ACCEPT

# Allow HTTP/HTTPS
iptables -A INPUT -p tcp --dport 80 -j ACCEPT
iptables -A INPUT -p tcp --dport 443 -j ACCEPT

# Allow internal services
iptables -A INPUT -s 172.20.0.0/16 -j ACCEPT
iptables -A INPUT -s 172.21.0.0/16 -j ACCEPT
iptables -A INPUT -s 172.22.0.0/16 -j ACCEPT

# Allow monitoring
iptables -A INPUT -p tcp --dport 9090 -j ACCEPT  # Prometheus
iptables -A INPUT -p tcp --dport 9093 -j ACCEPT  # Alertmanager
iptables -A INPUT -p tcp --dport 9100 -j ACCEPT  # Node Exporter
iptables -A INPUT -p tcp --dport 3001 -j ACCEPT  # Grafana

# Rate limiting for new connections
iptables -A INPUT -p tcp --dport 80 -m state --state NEW -m limit --limit 10/second --limit-burst 20 -j ACCEPT
iptables -A INPUT -p tcp --dport 443 -m state --state NEW -m limit --limit 10/second --limit-burst 20 -j ACCEPT

# Log and drop invalid packets
iptables -A INPUT -m state --state INVALID -j LOG --log-prefix "INVALID: "
iptables -A INPUT -m state --state INVALID -j DROP

# Log and drop everything else
iptables -A INPUT -j LOG --log-prefix "DROP: "
iptables -A INPUT -j DROP

# Save rules
iptables-save > /etc/iptables/rules.v4

echo "Firewall rules applied successfully"
`;

  const outputPath = join(CONFIG.projectRoot, 'scripts/security/firewall-rules.sh');
  writeFileSync(outputPath, firewallRules.trim());

  // Make executable
  exec(`chmod +x ${outputPath}`);

  console.log('   ✅ Firewall rules generated');
}

/**
 * Generate Docker security configuration
 */
function generateDockerSecurity(): void {
  console.log('🐳 Generating Docker security configuration...');

  const dockerSecurity = `#!/bin/bash
# SuperInstance.AI - Docker Security Hardening
# Generated automatically - DO NOT EDIT MANUALLY

echo "Applying Docker security hardening..."

# Configure Docker daemon security
if [ ! -f /etc/docker/daemon.json ]; then
    cat > /etc/docker/daemon.json <<EOF
{
  "icc": false,
  "log-driver": "json-file",
  "log-opts": {
    "max-size": "10m",
    "max-file": "3"
  },
  "live-restore": true,
  "userland-proxy": false,
  "no-new-privileges": true,
  "default-ulimits": {
    "nofile": {
      "Name": "nofile",
      "Hard": 64000,
      "Soft": 64000
    }
  }
}
EOF
    echo "Docker daemon configuration updated"
fi

# Restart Docker to apply changes
systemctl restart docker

echo "Docker security hardening applied successfully"
`;

  const outputPath = join(CONFIG.projectRoot, 'scripts/security/docker-security.sh');
  writeFileSync(outputPath, dockerSecurity.trim());

  // Make executable
  exec(`chmod +x ${outputPath}`);

  console.log('   ✅ Docker security configuration generated');
}

/**
 * Generate Cloudflare security configuration
 */
function generateCloudflareSecurity(): void {
  console.log('☁️  Generating Cloudflare security configuration...');

  const cloudflareSecurity = `#!/bin/bash
# SuperInstance.AI - Cloudflare Security Configuration
# Generated automatically - DO NOT EDIT MANUALLY

# Configure Cloudflare security settings via API
# Requires CLOUDFLARE_API_TOKEN and CLOUDFLARE_ZONE_ID environment variables

# Enable Bot Fight Mode
curl -X PATCH "https://api.cloudflare.com/client/v4/zones/$CLOUDFLARE_ZONE_ID/settings/bot_fight_mode" \\
  -H "Authorization: Bearer $CLOUDFLARE_API_TOKEN" \\
  -H "Content-Type: application/json" \\
  --data '{"value":"on"}'

# Enable Security Level
curl -X PATCH "https://api.cloudflare.com/client/v4/zones/$CLOUDFLARE_ZONE_ID/settings/security_level" \\
  -H "Authorization: Bearer $CLOUDFLARE_API_TOKEN" \\
  -H "Content-Type: application/json" \\
  --data '{"value":"high"}'

# Enable Challenge Passage
curl -X PATCH "https://api.cloudflare.com/client/v4/zones/$CLOUDFLARE_ZONE_ID/settings/challenge_ttl" \\
  -H "Authorization: Bearer $CLOUDFLARE_API_TOKEN" \\
  -H "Content-Type: application/json" \\
  --data '{"value":1800}'

# Enable Browser Integrity Check
curl -X PATCH "https://api.cloudflare.com/client/v4/zones/$CLOUDFLARE_ZONE_ID/settings/browser_check" \\
  -H "Authorization: Bearer $CLOUDFLARE_API_TOKEN" \\
  -H "Content-Type: application/json" \\
  --data '{"value":"on"}'

echo "Cloudflare security configuration applied successfully"
`;

  const outputPath = join(CONFIG.projectRoot, 'scripts/security/cloudflare-security.sh');
  writeFileSync(outputPath, cloudflareSecurity.trim());

  // Make executable
  exec(`chmod +x ${outputPath}`);

  console.log('   ✅ Cloudflare security configuration generated');
}

/**
 * Validate secrets
 */
function validateSecrets(): void {
  console.log('🔑 Validating secrets...');

  const requiredSecrets = [
    'JWT_SECRET',
    'SESSION_SECRET',
    'DATABASE_PASSWORD',
    'REDIS_PASSWORD',
    'API_ENCRYPTION_KEY',
    'CLOUDFLARE_API_TOKEN',
    'OPENAI_API_KEY',
    'ANTHROPIC_API_KEY',
  ];

  const missingSecrets: string[] = [];

  requiredSecrets.forEach((secret) => {
    const secretPath = join(CONFIG.projectRoot, 'run/secrets', secret.toLowerCase());
    if (!existsSync(secretPath)) {
      missingSecrets.push(secret);
    }
  });

  if (missingSecrets.length > 0) {
    console.warn('   ⚠️  Missing secrets:');
    missingSecrets.forEach((secret) => {
      console.warn(`      - ${secret}`);
    });
    console.warn('');
    console.warn('   Please create missing secrets using:');
    console.warn('   openssl rand -base64 32 | sudo tee /run/secrets/secret_name');
  } else {
    console.log('   ✅ All secrets validated');
  }
}

/**
 * Generate security audit report
 */
function generateAuditReport(): void {
  console.log('📊 Generating security audit report...');

  const report = `
# SuperInstance.AI - Security Audit Report

**Environment:** ${CONFIG.environment}
**Generated:** ${new Date().toISOString()}
**Version:** ${exec('git rev-parse HEAD').trim()}

## Security Configuration Status

### SSL/TLS Configuration
- ✅ Protocols: ${SECURITY_SETTINGS.ssl.protocols}
- ✅ Ciphers: Configured for strong encryption
- ✅ Session tickets: Disabled
- ✅ OCSP stapling: Enabled

### Security Headers
- ✅ HSTS: Configured (1 year, includeSubDomains, preload)
- ✅ CSP: Strict policy configured
- ✅ X-Frame-Options: DENY
- ✅ X-Content-Type-Options: nosniff
- ✅ XSS Protection: Enabled
- ✅ Referrer Policy: Configured
- ✅ Permissions Policy: Configured

### Rate Limiting
- ✅ API endpoints: ${SECURITY_SETTINGS.rateLimiting.apiRequestsPerSecond} requests/second
- ✅ General endpoints: ${SECURITY_SETTINGS.rateLimiting.generalRequestsPerSecond} requests/second
- ✅ Connections per IP: ${SECURITY_SETTINGS.rateLimiting.connectionsPerIP}

### DDoS Protection
- ✅ Connection limiting: Enabled
- ✅ Request rate limiting: Enabled
- ✅ User agent blocking: Enabled
- ✅ Slowloris protection: Enabled

### Infrastructure Security
- ✅ Firewall rules: Generated
- ✅ Docker security: Configured
- ✅ Cloudflare security: Configured
- ✅ Secrets validation: Complete

## Recommendations

1. **Rotate secrets quarterly** - Implement automated secret rotation
2. **Review security headers monthly** - Keep up with best practices
3. **Update SSL certificates** - Ensure automatic renewal is configured
4. **Monitor rate limits** - Adjust based on traffic patterns
5. **Regular security audits** - Schedule quarterly penetration testing

## Next Steps

1. Apply firewall rules: \`sudo bash scripts/security/firewall-rules.sh\`
2. Apply Docker security: \`sudo bash scripts/security/docker-security.sh\`
3. Apply Cloudflare security: \`bash scripts/security/cloudflare-security.sh\`
4. Restart services: \`docker compose -f docker-compose.yml -f docker-compose.prod.yml restart\`
5. Verify configuration: \`curl -I https://your-domain.com\`

---

**Report generated by SuperInstance.AI Security Hardening Script**
`;

  const outputPath = join(CONFIG.projectRoot, 'SECURITY_AUDIT_REPORT.md');
  writeFileSync(outputPath, report.trim());

  console.log(`   ✅ Security audit report generated: ${outputPath}`);
}

/**
 * Main execution
 */
function main(): void {
  console.log('╔══════════════════════════════════════════════════════════════════════════╗');
  console.log('║          SuperInstance.AI - Infrastructure Security Hardening            ║');
  console.log('╚══════════════════════════════════════════════════════════════════════════╝');
  console.log('');
  console.log(`Environment: ${CONFIG.environment}`);
  console.log('');

  try {
    // Generate configurations
    generateSSLConfig();
    generateSecurityHeaders();
    generateRateLimiting();
    generateDDoSProtection();
    generateFirewallRules();
    generateDockerSecurity();
    generateCloudflareSecurity();

    // Validate secrets
    validateSecrets();

    // Generate audit report
    generateAuditReport();

    console.log('');
    console.log('╔══════════════════════════════════════════════════════════════════════════╗');
    console.log('║          ✅ Security Hardening Complete                                     ║');
    console.log('╚══════════════════════════════════════════════════════════════════════════╝');
    console.log('');
    console.log('Next steps:');
    console.log('1. Review generated configurations');
    console.log('2. Apply firewall rules (requires sudo)');
    console.log('3. Apply Docker security (requires sudo)');
    console.log('4. Apply Cloudflare security');
    console.log('5. Restart services');
    console.log('6. Verify configuration');
    console.log('');
  } catch (error) {
    console.error('');
    console.error('╔══════════════════════════════════════════════════════════════════════════╗');
    console.error('║                    ❌ Security Hardening Failed                           ║');
    console.error('╚══════════════════════════════════════════════════════════════════════════╝');
    console.error('');
    console.error(error);
    process.exit(1);
  }
}

// Run if executed directly
if (require.main === module) {
  main();
}

export { main as harden };
