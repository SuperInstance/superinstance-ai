#!/bin/bash
# Security Operations Automation Setup
# Automated deployment of security operations framework

set -e

echo "🔒 Deploying Security Operations Automation Framework..."

# Install security dependencies
echo "📦 Installing security dependencies..."
pip install -r requirements/security-operations.txt

# Set up security monitoring
echo "⚙️  Setting up security monitoring..."
python deploy/scripts/security/setup-security-monitoring.py

# Configure automated remediation
echo "🛠️  Configuring automated remediation..."
python deploy/scripts/security/setup-automated-remediation.py

# Set up compliance monitoring
echo "📋 Setting up compliance monitoring..."
python deploy/scripts/security/setup-compliance-monitoring.py

# Deploy security automation playbooks
echo "🚀 Deploying security automation playbooks..."
python deploy/scripts/security/deploy-playbooks.py

# Configure security alerting
echo "📡 Setting up security alerting..."
python deploy/scripts/security/setup-security-alerting.py

# Initialize security metrics
echo "📊 Initializing security metrics..."
python deploy/scripts/security/initialize-metrics.py

# Test security operations
echo "🧪 Testing security operations..."
python deploy/scripts/security/test-security-operations.py

# Deploy security dashboard
echo "📊 Deploying security dashboard..."
python deploy/scripts/security/deploy-security-dashboard.py

echo "✅ Security Operations Framework deployed successfully!"
echo "🌐 Access Security Dashboard at: https://security.superinstance.ai"
echo "📧 Critical alerts will be sent to: security-team@superinstance.ai"