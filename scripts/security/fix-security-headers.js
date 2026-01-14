#!/usr/bin/env node

/**
 * Fix Security Headers in All Responses
 * Ensure all worker responses include proper security headers
 */

import fs from 'fs';
import path from 'path';

console.log('🔒 Fixing Security Headers in All Worker Responses\n');

// Find all TypeScript files that contain new Response() calls
const workersDir = '/home/eileen/projects/cognitivemill/backend/workers';
const filesToFix = [];

// Find all worker files
function findWorkerFiles(dir) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);

    if (entry.isDirectory() && entry.name !== 'node_modules') {
      findWorkerFiles(fullPath);
    } else if (entry.isFile() && entry.name.endsWith('.ts')) {
      // Check if file contains new Response() and doesn't already have security headers
      const content = fs.readFileSync(fullPath, 'utf8');
      if (content.includes('new Response(') && !content.includes('SecurityUtils.createSecurityHeaders()')) {
        filesToFix.push(fullPath);
      }
    }
  }
}

findWorkerFiles(workersDir);
console.log(`Found ${filesToFix.length} files that need security headers\n`);

// Import statements to add
const securityImports = `import { SecurityUtils } from '@superinstance/security';\n\n`;

// Function to fix security headers in a file
function fixFile(filePath) {
  let content = fs.readFileSync(filePath, 'utf8');
  let modified = false;

  // Check if we need to add import
  if (!content.includes("import { SecurityUtils } from '@superinstance/security'")) {
    content = securityImports + content;
    modified = true;
    console.log(`✅ Added import to ${path.basename(filePath)}`);
  }

  // Pattern to find new Response() calls that don't include security headers
  const responsePattern = /new Response\(([^)]+),\s*\{\s*status:\s*\d+,\s*headers:\s*\{([^}]*)\}\s*\}/g;

  content = content.replace(responsePattern, (match, data, existingHeaders) => {
    // Skip if already includes security headers
    if (existingHeaders.includes('SecurityUtils.createSecurityHeaders()') ||
        existingHeaders.includes('Content-Security-Policy') ||
        existingHeaders.includes('Strict-Transport-Security') ||
        existingHeaders.includes('X-Content-Type-Options')) {
      return match;
    }

    modified = true;
    const indent = match.match(/new Response\(/)[0].replace('new Response(', '').length;
    const securityHeaders = ' '.repeat(indent) + '...SecurityUtils.createSecurityHeaders()';

    return `new Response(${data}, {
        status,
        headers: {
          ${securityHeaders},
          ${existingHeaders ? existingHeaders.trim() : ''}
        }
      })`;
  });

  // Fix Response objects with status code but no headers
  const simpleResponsePattern = /new Response\(([^,]+),\s*\{\s*status:\s*(\d+)\s*\}/g;

  content = content.replace(simpleResponsePattern, (match, data, status) => {
    if (match.includes('SecurityUtils.createSecurityHeaders()')) {
      return match;
    }

    modified = true;
    const indent = ' '.repeat(match.indexOf('status'));

    return `new Response(${data}, {
        status: ${status},
        headers: {
          ${' '.repeat(indent)}...SecurityUtils.createSecurityHeaders(),
        }
      })`;
  });

  // Fix Response objects with only data and status
  const minimalResponsePattern = /new Response\(([^,]+),\s*(\d+)\)/g;

  content = content.replace(minimalResponsePattern, (match, data, status) => {
    if (match.includes('SecurityUtils.createSecurityHeaders()')) {
      return match;
    }

    modified = true;

    return `new Response(${data}, {
        status: ${status},
        headers: {
          ...SecurityUtils.createSecurityHeaders(),
        }
      })`;
  });

  // Fix JSON Response objects with status and headers object
  const jsonResponsePattern = /new Response\(([^)]+),\s*\{\s*status:\s*(\d+),\s*headers:\s*\{[^}]*\}\s*\}\s*\)/g;

  content = content.replace(jsonResponsePattern, (match, data, status) => {
    if (match.includes('SecurityUtils.createSecurityHeaders()')) {
      return match;
    }

    modified = true;

    // Extract existing headers
    const headersMatch = match.match(/headers:\s*\{([^}]*)\}/);
    if (headersMatch) {
      const existingHeaders = headersMatch[1];
      return `new Response(${data}, {
        status: ${status},
        headers: {
          ...SecurityUtils.createSecurityHeaders(),
          ${existingHeaders}
        }
      })`;
    }

    return match;
  });

  if (modified) {
    fs.writeFileSync(filePath, content);
    console.log(`✅ Fixed security headers in ${path.basename(filePath)}`);
  }

  return modified;
}

// Fix all files
let totalModified = 0;
for (const filePath of filesToFix) {
  if (fixFile(filePath)) {
    totalModified++;
  }
}

console.log('\n📊 Summary');
console.log(`Total files processed: ${filesToFix.length}`);
console.log(`Files modified: ${totalModified}`);

if (totalModified > 0) {
  console.log('\n✅ Security headers have been added to all worker responses!');
  console.log('\n🔒 Next steps:');
  console.log('1. Verify that security headers are present in responses');
  console.log('2. Test that functionality still works correctly');
  console.log('3. Run penetration testing script to validate fixes');
} else {
  console.log('\n📋 No changes needed - security headers are already properly implemented');
}

console.log('\n⚡ Security headers fix complete!');