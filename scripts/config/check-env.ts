#!/usr/bin/env node
/**
 * Environment Variable Checker
 *
 * Checks that all required environment variables are set
 */

interface EnvVar {
  name: string;
  required: boolean;
  description: string;
  defaultValue?: string;
}

const environmentVariables: EnvVar[] = [
  // Cloudflare
  { name: 'CLOUDFLARE_ACCOUNT_ID', required: true, description: 'Cloudflare Account ID' },
  { name: 'CLOUDFLARE_API_TOKEN', required: true, description: 'Cloudflare API Token' },

  // AI Providers
  { name: 'ANTHROPIC_API_KEY', required: true, description: 'Anthropic API Key' },
  { name: 'OPENAI_API_KEY', required: false, description: 'OpenAI API Key' },
  { name: 'ZHIPU_API_KEY', required: false, description: 'Zhipu API Key' },
  { name: 'DEEPSEEK_API_KEY', required: false, description: 'DeepSeek API Key' },

  // Security
  { name: 'SESSION_SECRET', required: true, description: 'Session secret (min 32 chars)' },
  { name: 'ENCRYPTION_KEY', required: true, description: 'Encryption key' },

  // Environment
  { name: 'ENVIRONMENT', required: false, description: 'Environment (development/staging/production)', defaultValue: 'development' },
  { name: 'LOG_LEVEL', required: false, description: 'Log level (error/warn/info/debug)', defaultValue: 'info' },

  // Features
  { name: 'FEATURE_EXPERIMENTAL', required: false, description: 'Enable experimental features', defaultValue: 'false' },
  { name: 'FEATURE_SMART_BATCHING', required: false, description: 'Enable smart batching', defaultValue: 'true' },
  { name: 'FEATURE_GPU_ORCHESTRATOR', required: false, description: 'Enable GPU orchestration', defaultValue: 'true' },
];

function checkEnvVar(envVar: EnvVar): { set: boolean; value?: string } {
  const value = process.env[envVar.name];

  if (value) {
    return { set: true, value: maskValue(envVar.name, value) };
  }

  if (envVar.defaultValue) {
    return { set: true, value: envVar.defaultValue };
  }

  return { set: false };
}

function maskValue(name: string, value: string): string {
  // Mask sensitive values
  const sensitiveNames = [
    'KEY', 'SECRET', 'TOKEN', 'PASSWORD',
  ];

  const isSensitive = sensitiveNames.some(sensitive =>
    name.toUpperCase().includes(sensitive)
  );

  if (isSensitive) {
    return value.length > 0 ? '***set***' : '***empty***';
  }

  return value;
}

function main() {
  console.log('🔍 Checking environment variables...\n');

  let missingRequired = 0;
  let missingOptional = 0;

  console.log('Required Variables:');
  console.log('='.repeat(80));

  for (const envVar of environmentVariables.filter(e => e.required)) {
    const { set, value } = checkEnvVar(envVar);

    if (set) {
      console.log(`✅ ${envVar.name}`);
      console.log(`   ${envVar.description}`);
      console.log(`   Value: ${value}\n`);
    } else {
      console.log(`❌ ${envVar.name}`);
      console.log(`   ${envVar.description}`);
      console.log(`   ⚠️  MISSING!\n`);
      missingRequired++;
    }
  }

  console.log('\nOptional Variables:');
  console.log('='.repeat(80));

  for (const envVar of environmentVariables.filter(e => !e.required)) {
    const { set, value } = checkEnvVar(envVar);

    if (set) {
      console.log(`✅ ${envVar.name}`);
      console.log(`   ${envVar.description}`);
      console.log(`   Value: ${value}\n`);
    } else {
      console.log(`⚠️  ${envVar.name}`);
      console.log(`   ${envVar.description}`);
      console.log(`   Not set (using default: ${envVar.defaultValue || 'none'})\n`);
      missingOptional++;
    }
  }

  // Summary
  console.log('\n📊 Summary:');
  console.log('='.repeat(80));
  console.log(`Total variables: ${environmentVariables.length}`);
  console.log(`Required set: ${environmentVariables.filter(e => e.required).length - missingRequired}/${environmentVariables.filter(e => e.required).length}`);
  console.log(`Optional set: ${environmentVariables.filter(e => !e.required).length - missingOptional}/${environmentVariables.filter(e => !e.required).length}`);

  if (missingRequired > 0) {
    console.log(`\n❌ ${missingRequired} required variable(s) missing!`);
    console.log('\nPlease set the missing environment variables:');
    for (const envVar of environmentVariables.filter(e => e.required)) {
      const { set } = checkEnvVar(envVar);
      if (!set) {
        console.log(`  export ${envVar.name}=your_value_here`);
      }
    }
    process.exit(1);
  } else {
    console.log('\n✅ All required environment variables are set!');
  }

  if (missingOptional > 0) {
    console.log(`\n⚠️  ${missingOptional} optional variable(s) not set (using defaults)`);
  }

  console.log('\n💡 Tip: Copy .env.example to .env.local and fill in your values');
  console.log('   cp .env.example .env.local\n');
}

main();
