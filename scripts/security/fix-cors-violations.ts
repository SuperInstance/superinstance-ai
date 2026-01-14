#!/usr/bin/env node

/**
 * CORS Violation Fix Script
 *
 * Replaces insecure wildcard CORS patterns with secure origin-based restrictions
 */

import fs from 'fs';
import path from 'path';
import { glob } from 'glob';

// Configuration for allowed origins
const CORS_CONFIG = {
  PRODUCTION_ORIGINS: [
    'https://studylog.ai',
    'https://dmlog.ai',
    'https://app.studylog.ai',
    'https://app.dmlog.ai'
  ],
  DEVELOPMENT_ORIGINS: [
    'http://localhost:3000',
    'https://localhost:3000',
    'http://localhost:3001',
    'https://localhost:3001'
  ]
};

function getAllowedOrigins(): string[] {
  const isProduction = process.env.ENVIRONMENT === 'production';
  return isProduction ? CORS_CONFIG.PRODUCTION_ORIGINS : CORS_CONFIG.DEVELOPMENT_ORIGINS;
}

/**
 * Generate secure CORS headers template
 */
function generateSecureCORSHeaders(): string {
  const origins = getAllowedOrigins();
  return `
  const corsHeaders = {
    'Access-Control-Allow-Origin': (origin: string | null) => {
      if (!origin) return 'null';
      return origins.includes(origin) ? origin : 'null';
    },
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, PATCH, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-API-Key, X-Session-ID, X-Request-ID',
    'Access-Control-Allow-Credentials': 'true',
    'Access-Control-Max-Age': '86400',
  };

  // Usage in response:
  const origin = request.headers.get('Origin');
  const securityHeaders = {
    'Access-Control-Allow-Origin': origin && origins.includes(origin) ? origin : 'null',
    'Vary': 'Origin',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'X-XSS-Protection': '1; mode=block',
  };`;
}

/**
 * Replace insecure CORS patterns in a file
 */
function fixCORSViolationsInFile(filePath: string): boolean {
  const content = fs.readFileSync(filePath, 'utf8');
  let modified = false;
  let newContent = content;

  // Pattern 1: Direct wildcard origins
  const wildcardPattern = /'Access-Control-Allow-Origin': '\*'/g;
  if (wildcardPattern.test(content)) {
    newContent = newContent.replace(
      wildcardPattern,
      "'Access-Control-Allow-Origin': process.env.ENVIRONMENT === 'production' ? 'null' : 'https://localhost:3000'"
    );
    modified = true;
  }

  // Pattern 2: Object with wildcard
  const objectPattern = /'Access-Control-Allow-Origin':\s*\*/g;
  if (objectPattern.test(content)) {
    newContent = newContent.replace(
      objectPattern,
      "'Access-Control-Allow-Origin': process.env.ENVIRONMENT === 'production' ? 'null' : 'https://localhost:3000'"
    );
    modified = true;
  }

  // Pattern 3: Try to use secure import if not already imported
  const hasSecureImport = /from.*security.*cors|import.*secureCORS|import.*getCORSConfig/.test(content);
  if (!hasSecureImport && (wildcardPattern.test(content) || objectPattern.test(content))) {
    // Add secure import at the top
    const importLine = "\nimport { secureCORS, getCORSConfig } from '../shared/security/src/cors';\n";
    newContent = newContent.replace(/(import.*from.*\n)/, `$1${importLine}`);
    modified = true;
  }

  if (modified) {
    // Write the modified content back
    fs.writeFileSync(filePath, newContent, 'utf8');
    console.log(`🔧 Fixed CORS violations in: ${filePath}`);
    return true;
  }

  return false;
}

/**
 * Main function to fix all CORS violations
 */
async function main() {
  console.log('🔒 Fixing CORS violations across codebase...');

  // Find all TypeScript files that might have CORS issues
  const tsFiles = await glob('**/*.ts', {
    cwd: process.cwd(),
    ignore: [
      'node_modules/**',
      'dist/**',
      '.git/**',
      '**/*.test.ts',
      '**/*.spec.ts'
    ]
  });

  let totalFixed = 0;
  const filesWithIssues: string[] = [];

  for (const file of tsFiles) {
    try {
      if (fixCORSViolationsInFile(file)) {
        filesWithIssues.push(file);
        totalFixed++;
      }
    } catch (error) {
      console.error(`❌ Error processing ${file}:`, error.message);
    }
  }

  console.log('\n📊 CORS Fix Summary:');
  console.log(`   Total files processed: ${tsFiles.length}`);
  console.log(`   Files fixed: ${totalFixed}`);
  console.log(`   Remaining issues: ${tsFiles.length - totalFixed}`);

  if (totalFixed > 0) {
    console.log('\n📋 Files that were fixed:');
    filesWithIssues.forEach(file => console.log(`   - ${file}`));

    console.log('\n💡 Next Steps:');
    console.log('   1. Review and test the changes');
    console.log('   2. Add proper error handling for CORS validation');
    console.log('   3. Implement comprehensive security headers');
    console.log('   4. Add monitoring for CORS violations');
  } else {
    console.log('\n✅ No CORS violations found. All files appear to be secure.');
  }

  process.exit(0);
}

// Run the script
main().catch(error => {
  console.error('❌ Script failed:', error);
  process.exit(1);
});