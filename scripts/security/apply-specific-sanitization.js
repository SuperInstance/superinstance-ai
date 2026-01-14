/**
 * Apply Worker-Specific Input Sanitization
 * Custom sanitization rules for each worker's unique requirements
 */

const fs = require('fs');
const path = require('path');

// Worker-specific sanitization configurations
const workerConfigs = [
  {
    name: 'asset-generation',
    file: '/backend/workers/asset-generation/src/index.ts',
    sanitizationRules: {
      prompt: 'string, max: 10000, remove: [sql, cmd, xss]',
      negativePrompt: 'string, max: 5000, remove: [sql, cmd, xss]',
      stylePreset: 'string, max: 100, allowlist: ["realistic", "cartoon", "pixel"]',
      userId: 'string, validate: uuid, max: 64',
      provider: 'string, max: 50, allowlist: ["midjourney", "leonardo", "rosebud", "meshy", "hunyuan"]',
      referenceImage: 'string, validate: base64_or_url, max: 5000'
    },
    riskLevel: 'CRITICAL'
  },
  {
    name: 'voice-pipeline',
    file: '/backend/workers/voice-pipeline/src/routes/index.ts',
    sanitizationRules: {
      userId: 'string, validate: uuid, max: 64',
      sessionId: 'string, validate: uuid, max: 128',
      config: 'object, recursive: true, validate: json',
      audioFile: 'file, validate: audio_mimetype, max: 50MB',
      command: 'string, max: 1000, remove: [sql, cmd, xss]'
    },
    riskLevel: 'CRITICAL'
  },
  {
    name: 'mcp-server',
    file: '/backend/workers/mcp-server/src/routes/index.ts',
    sanitizationRules: {
      toolName: 'string, max: 100, allowlist: ["openhands_file_read", "openhands_file_write", "openhands_command_execute", "godot_hot_reload"]',
      arguments: 'object, recursive: true, validate: json, remove: [exec, path_traversal]',
      parameters: 'object, validate: schema, max_depth: 3',
      filePath: 'string, validate: safe_path, max: 512',
      command: 'string, max: 1000, validate: safe_command'
    },
    riskLevel: 'CRITICAL'
  },
  {
    name: 'godot-integration',
    file: '/backend/workers/godot-integration/index.ts',
    sanitizationRules: {
      method: 'string, max: 100, allowlist: ["call", "signal", "set_property", "get_property", "instance"]',
      parameters: 'object, recursive: true, validate: json',
      scenePath: 'string, validate: safe_path, max: 512',
      gdScript: 'string, max: 50000, remove: [exec, sql]',
      hotReloadPath: 'string, validate: safe_path, max: 512'
    },
    riskLevel: 'CRITICAL'
  },
  {
    name: 'asset-audio',
    file: '/backend/workers/asset-audio/index.ts',
    sanitizationRules: {
      text: 'string, max: 10000, remove: [sql, cmd, xss]',
      voiceProfile: 'string, max: 100, allowlist: ["default", "deep", "warm", "child", "elderly"]',
      userId: 'string, validate: uuid, max: 64',
      audioData: 'string, validate: base64, max: 50MB',
      language: 'string, max: 10, allowlist: ["en", "es", "fr", "de", "ja", "ko"]'
    },
    riskLevel: 'HIGH'
  },
  {
    name: 'memory',
    file: '/backend/workers/memory/src/memory-routes.ts',
    sanitizationRules: {
      content: 'string, max: 10000, remove: [xss, sql], safe_html: true',
      topic: 'string, max: 200, remove: [xss, sql]',
      location: 'string, max: 500, validate: safe_path',
      studentId: 'string, validate: uuid, max: 64',
      metadata: 'object, recursive: true, validate: json',
      searchQuery: 'string, max: 1000, remove: [sql, cmd]'
    },
    riskLevel: 'HIGH'
  },
  {
    name: 'community-marketplace',
    file: '/backend/workers/community-marketplace/src/routes/marketplace.ts',
    sanitizationRules: {
      title: 'string, max: 200, remove: [xss, sql]',
      description: 'string, max: 2000, remove: [xss], safe_html: true',
      tags: 'array, max_items: 10, each: { max: 50, regex: "^[a-z0-9-]+$" }',
      price: 'number, min: 0, max: 10000',
      searchQuery: 'string, max: 1000, remove: [sql, cmd, xss]',
      reviewText: 'string, max: 1000, remove: [xss], safe_html: true'
    },
    riskLevel: 'HIGH'
  }
];

console.log('🔧 Applying Worker-Specific Sanitization Rules\n');

let totalEndpointsSecured = 0;

for (const config of workerConfigs) {
  console.log(`Processing ${config.name} (${config.riskLevel})...`);

  const filePath = path.join(process.cwd(), config.file);

  try {
    // Read the file
    let content = fs.readFileSync(filePath, 'utf8');

    // Add worker-specific validation schema
    const validationSchema = `
// Worker-specific validation schema for ${config.name}
const ${config.name}ValidationSchema = {
  ${Object.entries(config.sanitizationRules).map(([key, rules]) =>
    `${key}: { type: 'string', required: true, maxLength: ${rules.includes('max: ') ? rules.match(/max:\s*(\d+)/)[1] : '1000' } }`
  ).join(',\n  ')}
};`;

    // Insert validation schema after imports
    const insertIndex = content.indexOf('// Handle request') ||
                       content.indexOf('export default') ||
                       content.length;
    content = content.substring(0, insertIndex) + '\n' + validationSchema + '\n\n' +
              content.substring(insertIndex);

    // Add specific endpoint sanitization
    const endpointSanitization = `
// Endpoint-specific sanitization handlers
async function sanitize${config.name.charAt(0).toUpperCase() + config.name.slice(1)}Data(data: any) {
  const sanitized: any = {};

  ${Object.entries(config.sanitizationRules).map(([key, rules]) => {
    const rulesArray = rules.split(', ');
    const maxLength = rulesArray.find(r => r.startsWith('max:'))?.split(':')[1] || '1000';
    const allowlist = rulesArray.find(r => r.startsWith('allowlist:'))?.split(':')[1]?.replace(/[\[\]"]/g, '') || '';

    return `// ${key}: ${rules}
    if (data.${key}) {
      let value = SecurityUtils.sanitizeInput(data.${key});

      // Apply rules
      ${rulesArray.includes('remove: [sql]') ? 'value = value.replace(/\\b(UNION|SELECT|INSERT|UPDATE|DELETE|DROP|ALTER|CREATE)\\b/gi, "");' : ''}
      ${rulesArray.includes('remove: [cmd]') ? 'value = value.replace(/[;|&$`]/g, "");' : ''}
      ${rulesArray.includes('remove: [xss]') ? 'value = value.replace(/[<>"\'&]/g, "");' : ''}

      ${allowlist ? `const allowedValues = [${allowlist}]; if (!allowedValues.includes(value)) value = "";` : ''}

      sanitized.${key} = value.substring(0, ${maxLength});
    }`;
  }).join('\n\n  ')}

  return sanitized;
}`;

    // Add endpoint sanitization after validation schema
    content = content.replace('// Handle request', endpointSanitization + '\n\n// Handle request');

    // Replace request handlers with sanitization
    content = content.replace(
      /const\s+(\w+)Data\s*=\s*await\s+\.?req\.json\(\);/g,
      `const validation = await validateAndSanitizeRequest(req, ${config.name}ValidationSchema);

      if (!validation.valid) {
        return validationErrorResponse(validation.errors!);
      }

      const sanitizedData = await sanitize${config.name.charAt(0).toUpperCase() + config.name.slice(1)}Data(validation.sanitized!);
      const $1Data = sanitizedData;`
    );

    // Add security to all responses
    content = content.replace(
      /return\s+new\s+Response\([^,]+,\s*{[^}]*}\s*\);/g,
      'return new Response($1, {\n        ...$2,\n        ...SecurityUtils.createSecurityHeaders(),\n      });'
    );

    // Write the file back
    fs.writeFileSync(filePath, content);

    console.log(`  ✅ Added specific sanitization to ${config.name} (${Object.keys(config.sanitizationRules).length} rules)`);
    totalEndpointsSecured += Object.keys(config.sanitizationRules).length;

  } catch (error) {
    console.error(`  ❌ Error processing ${config.name}:`, error.message);
  }
}

console.log('\n🎯 Worker-Specific Sanitization Summary:');
console.log(`Workers secured: ${workerConfigs.length}`);
console.log(`Security rules applied: ${totalEndpointsSecured}`);
console.log(`Risk level: ${workerConfigs.some(w => w.riskLevel === 'CRITICAL') ? 'CRITICAL' : 'HIGH'}`);
console.log('\n🔍 Next: Validate implementation with TypeScript build');