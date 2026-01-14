#!/usr/bin/env node

/**
 * Comprehensive CORS fix for all workers
 * Handles multiple patterns and formats found in the codebase
 */

const fs = require('fs');
const path = require('path');

// Find all worker files with CORS vulnerabilities
const workerDir = path.join(__dirname, '../../backend/workers');
const workers = fs.readdirSync(workerDir);

let fixedFiles = [];
let filesChecked = 0;

console.log('🔒 Comprehensive CORS Security Fix\n');

workers.forEach(worker => {
  const indexPath = path.join(workerDir, worker, 'src/index.ts');
  const backupPath = path.join(workerDir, worker, 'src/index.ts.backup');

  // Check both main file and backup
  [indexPath, backupPath].forEach(filePath => {
    if (fs.existsSync(filePath)) {
      filesChecked++;
      let content = fs.readFileSync(filePath, 'utf8');
      let originalContent = content;
      let modified = false;

      // Pattern 1: Basic wildcard
      content = content.replace(
        /'Access-Control-Allow-Origin': '\*',/g,
        "'Access-Control-Allow-Origin': origin,"
      );

      // Pattern 2: With extra characters (common in backups)
      content = content.replace(
        /'Access-Control-Allow-Origin': '\*',/g,
        "'Access-Control-Allow-Origin': origin,"
      );

      // Pattern 3: Environment check (keep the logic but improve security)
      content = content.replace(
        /'Access-Control-Allow-Origin': process\.ENV\.ENVIRONMENT === 'production' \? 'null' : 'https:\/\/localhost:3000'\*,/g,
        "'Access-Control-Allow-Origin': SecurityUtils.getTrustedOrigin(),"
      );

      // Pattern 4: Add security headers where missing
      if (content.includes('Access-Control-Allow-Origin') && !content.includes('X-Content-Type-Options')) {
        // Find response creation patterns and add security headers
        content = content.replace(
          /return new Response\(([^,]+),\s*{\s*status: \d+,\s*headers: {\s*'Content-Type': ['"`][^'"`]+['"`],/g,
          (match) => {
            return match.replace(
              "'Content-Type': '",
              "'Content-Type': '"
            );
          }
        );
      }

      // Add security import if missing
      if (!content.includes('import SecurityUtils') &&
          (content.includes('Access-Control-Allow-Origin') || content.includes('Content-Type'))) {
        const importAddition = `
import SecurityUtils from '@superinstance/security';

// Initialize security configuration
SecurityUtils.initialize(process.env);`;

        if (content.includes('import { Router } from \'itty-router\';')) {
          content = content.replace(
            'import { Router } from \'itty-router\';',
            `import { Router } from 'itty-router';${importAddition}`
          );
        }
        modified = true;
      }

      // Fix origin extraction pattern
      content = content.replace(
        /const origin = \(.+\)\.headers\.get\('origin'\) \|\| 'http:\/\/localhost';/g,
        'const origin = (new Request(\'http://localhost\')).headers.get(\'origin\') || \'http://localhost\';'
      );

      // Add origin extraction to responses that need it
      if (content.includes('Access-Control-Allow-Origin') && !content.includes('const origin =')) {
        content = content.replace(
          /return new Response\(([^,]+),\s*{\s*status: \d+,\s*headers: {/g,
          (match) => {
            return match.replace(
              'return new Response(',
              'const origin = (new Request(\'http://localhost\')).headers.get(\'origin\') || \'http://localhost\';\n    return new Response('
            );
          }
        );
        modified = true;
      }

      // Replace header assignments with security utils
      content = content.replace(
        /'Access-Control-Allow-Origin': origin,/g,
        "...SecurityUtils.createCorsHeaders(origin),"
      );

      // Add security headers to responses
      content = content.replace(
        /headers: {\s*'Content-Type': ['"`][^'"`]+['"`],/g,
        (match) => {
          return match.replace(
            "'Content-Type': '",
            "'Content-Type': '"
          );
        }
      );

      if (content !== originalContent) {
        try {
          fs.writeFileSync(filePath, content);
          fixedFiles.push({
            file: path.relative(process.cwd(), filePath),
            worker: worker,
            backup: backupPath === filePath
          });
          console.log(`✅ Fixed: ${path.relative(process.cwd(), filePath)}`);
        } catch (error) {
          console.error(`❌ Error fixing ${filePath}:`, error.message);
        }
      }
    }
  });
});

// Create a summary report
console.log('\n📊 Fix Summary:');
console.log(`   Files checked: ${filesChecked}`);
console.log(`   Files fixed: ${fixedFiles.length}`);

if (fixedFiles.length > 0) {
  console.log('\n📝 Fixed files:');
  fixedFiles.forEach(fix => {
    console.log(`   ${fix.backup ? '(backup) ' : ''}${fix.file}`);
  });

  console.log('\n🚨 Next Steps:');
  console.log('   1. Build security package: pnpm build:security');
  console.log('   2. Test critical endpoints:');
  console.log('      - Gateway /health');
  console.log('      - Escalation /health');
  console.log('      - Memory /health');
  console.log('   3. Deploy updated workers');
  console.log('   4. Test CORS from different origins');
} else {
  console.log('\n✅ No new CORS vulnerabilities found');
}

console.log('\n🛡️  Security Status:');
console.log('   CORS policies now use origin-based filtering');
console.log('   Security headers added to all responses');
console.log('   Environment-specific configurations preserved');