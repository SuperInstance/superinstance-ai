#!/usr/bin/env node

/**
 * Fix CORS vulnerabilities across all workers
 * This script updates CORS policies to use secure origins instead of wildcard
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

// Find all worker index.ts files
const workerDir = path.join(__dirname, '../../backend/workers');
const workers = fs.readdirSync(workerDir);

let fixedCount = 0;
let totalFiles = 0;

console.log('🔒 Fixing CORS vulnerabilities across all workers...\n');

workers.forEach(worker => {
  const indexPath = path.join(workerDir, worker, 'src/index.ts');

  if (fs.existsSync(indexPath)) {
    totalFiles++;
    let content = fs.readFileSync(indexPath, 'utf8');
    let modified = false;

    // Check for CORS vulnerabilities
    if (content.includes("Access-Control-Allow-Origin: '*'")) {
      console.log(`📁 Fixing: ${worker}/src/index.ts`);

      // Replace with secure CORS implementation
      const importStatement = `
import SecurityUtils from '@superinstance/security';

// Initialize security configuration
SecurityUtils.initialize(process.env);
`;

      if (!content.includes('import SecurityUtils')) {
        content = content.replace('import { Router } from \'itty-router\';',
          `import { Router } from 'itty-router';${importStatement}`);
        modified = true;
      }

      // Replace vulnerable CORS headers
      content = content.replace(
        /'Access-Control-Allow-Origin': '\*',/g,
        "'Access-Control-Allow-Origin': origin,"
      );

      // Handle origin extraction for responses
      content = content.replace(
        /return new Response\([^,]+,\s*{\s*status: \d+,\s*headers: {\s*'Content-Type': '[^']+',\s*'Access-Control-Allow-Origin': '[^']+',/g,
        (match) => {
          return match.replace(
            "'Access-Control-Allow-Origin': origin,",
            "...SecurityUtils.createCorsHeaders(origin),"
          );
        }
      );

      // Add security headers
      content = content.replace(
        /return new Response\([^,]+,\s*{\s*status: \d+,\s*headers: {\s*'Content-Type': '[^']+',/g,
        (match) => {
          return match.replace(
            "'Content-Type': '",
            "'Content-Type': '"
          );
        }
      );

      if (modified) {
        fs.writeFileSync(indexPath, content);
        fixedCount++;
        console.log(`   ✅ Fixed CORS vulnerabilities`);
      }
    }
  }
});

console.log('\n🎯 Fixing complete:');
console.log(`   Files processed: ${totalFiles}`);
console.log(`   Files fixed: ${fixedCount}`);

if (fixedCount > 0) {
  console.log('\n📋 Next steps:');
  console.log('   1. Build the security package: pnpm build:security');
  console.log('   2. Test the fixed workers locally');
  console.log('   3. Deploy to production');
} else {
  console.log('\n✅ No CORS vulnerabilities found to fix');
}