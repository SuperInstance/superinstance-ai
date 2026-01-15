/**
 * CodeGeeX Service - Basic Usage Examples
 *
 * This file demonstrates basic usage of the CodeGeeX service
 * for common code generation tasks.
 */

import {
  createCodeGeeXService,
  CodeGeeXModel,
  GenerationMode,
  CodeLanguage,
  CodeQuality,
  type CodeGenerationRequest,
  type CodeGeeXConfig,
} from '@superinstance/codegeex-service';

// ============================================================================
// Configuration
// ============================================================================

const config: CodeGeeXConfig = {
  apiKey: process.env.CODEGEEX_API_KEY || 'your-api-key-here',
  apiEndpoint: 'https://open.bigmodel.cn/api/paas/v4/chat/completions',
  defaultModel: CodeGeeXModel.CODEGEEX_4_ALL_9B,
  maxRetries: 3,
  timeout: 60000,
  cacheEnabled: true,
  cacheTTL: 3600000,
  maxConcurrency: 10,
};

const service = createCodeGeeXService(config);

// ============================================================================
// Example 1: Simple Function Generation
// ============================================================================

async function generateFunction() {
  console.log('Example 1: Generating a function...');

  const request: CodeGenerationRequest = {
    mode: GenerationMode.FUNCTION,
    language: CodeLanguage.TYPESCRIPT,
    prompt: 'Create a function that validates email addresses',
    quality: CodeQuality.PRODUCTION,
    options: {
      includeComments: true,
      includeTests: false,
      includeErrorHandling: true,
    },
  };

  const response = await service.generateCode(request);

  if (response.success) {
    console.log('Generated function:');
    console.log(response.code);
    console.log('\nMetadata:', response.metadata);
  } else {
    console.error('Generation failed:', response.error);
  }
}

// ============================================================================
// Example 2: Class Generation
// ============================================================================

async function generateClass() {
  console.log('Example 2: Generating a class...');

  const request: CodeGenerationRequest = {
    mode: GenerationMode.CLASS,
    language: CodeLanguage.TYPESCRIPT,
    prompt: 'Create a User class with properties for id, name, email, and methods for authentication',
    quality: CodeQuality.PRODUCTION,
    options: {
      includeComments: true,
      includeTests: true,
      includeErrorHandling: true,
      followProjectStyle: true,
    },
  };

  const response = await service.generateCode(request);

  if (response.success) {
    console.log('Generated class:');
    console.log(response.code);
    console.log('\nSuggestions:', response.suggestions);
  }
}

// ============================================================================
// Example 3: Code Refactoring
// ============================================================================

async function refactorCode() {
  console.log('Example 3: Refactoring code...');

  const originalCode = `
function getUserData(id) {
  var user = database.find(id);
  if (user) {
    return user;
  } else {
    return null;
  }
}
`;

  const refactored = await service.refactorCode({
    code: originalCode,
    language: CodeLanguage.JAVASCRIPT,
    refactorType: 'modernize',
    preserveBehavior: true,
  });

  if (refactored.success) {
    console.log('Original code:');
    console.log(originalCode);
    console.log('\nRefactored code:');
    console.log(refactored.code);
  }
}

// ============================================================================
// Example 4: Code Analysis
// ============================================================================

async function analyzeCode() {
  console.log('Example 4: Analyzing code...');

  const codeToAnalyze = `
function processData(data) {
  let result = [];
  for (let i = 0; i < data.length; i++) {
    for (let j = 0; j < data[i].items.length; j++) {
      result.push(data[i].items[j]);
    }
  }
  return result;
}
`;

  const analysis = await service.analyzeCode({
    code: codeToAnalyze,
    language: CodeLanguage.JAVASCRIPT,
    analysisTypes: ['complexity', 'performance', 'bugs'],
  });

  if (analysis.success) {
    console.log('Analysis summary:', analysis.summary);
    console.log('\nDetailed findings:');
    for (const result of analysis.analyses) {
      console.log(`\n${result.type}:`);
      for (const finding of result.findings) {
        console.log(`  [${finding.severity}] ${finding.message}`);
        if (finding.suggestion) {
          console.log(`  Suggestion: ${finding.suggestion}`);
        }
      }
    }
  }
}

// ============================================================================
// Example 5: Batch Generation
// ============================================================================

async function batchGenerate() {
  console.log('Example 5: Batch generating code...');

  const batchResponse = await service.generateBatch({
    requests: [
      {
        mode: GenerationMode.CLASS,
        language: CodeLanguage.TYPESCRIPT,
        prompt: 'Create a Product class with inventory management',
        quality: CodeQuality.PRODUCTION,
      },
      {
        mode: GenerationMode.CLASS,
        language: CodeLanguage.TYPESCRIPT,
        prompt: 'Create an Order class with status tracking',
        quality: CodeQuality.PRODUCTION,
      },
      {
        mode: GenerationMode.FUNCTION,
        language: CodeLanguage.TYPESCRIPT,
        prompt: 'Create a function to calculate order totals',
        quality: CodeQuality.PRODUCTION,
      },
    ],
    maxConcurrency: 3,
  });

  console.log('Batch summary:', batchResponse.summary);
  console.log('\nGenerated code:');

  for (let i = 0; i < batchResponse.results.length; i++) {
    const result = batchResponse.results[i];
    console.log(`\n--- Request ${i + 1} ---`);
    if (result.success) {
      console.log(result.code);
    } else {
      console.log('Failed:', result.error);
    }
  }
}

// ============================================================================
// Example 6: Generate with Context
// ============================================================================

async function generateWithContext() {
  console.log('Example 6: Generating code with context...');

  const request: CodeGenerationRequest = {
    mode: GenerationMode.FUNCTION,
    language: CodeLanguage.TYPESCRIPT,
    prompt: 'Add a method to validate user permissions',
    context: `
class User {
  id: string;
  name: string;
  email: string;
  role: 'admin' | 'user' | 'guest';
  permissions: string[];

  constructor(id: string, name: string, email: string, role: 'admin' | 'user' | 'guest') {
    this.id = id;
    this.name = name;
    this.email = email;
    this.role = role;
    this.permissions = [];
  }
}
`,
    options: {
      includeComments: true,
      includeErrorHandling: true,
    },
  };

  const response = await service.generateCode(request);

  if (response.success) {
    console.log('Generated method:');
    console.log(response.code);
  }
}

// ============================================================================
// Run Examples
// ============================================================================

async function main() {
  console.log('CodeGeeX Service - Basic Usage Examples\n');
  console.log('=====================================\n');

  try {
    await generateFunction();
    console.log('\n' + '='.repeat(50) + '\n');

    await generateClass();
    console.log('\n' + '='.repeat(50) + '\n');

    await refactorCode();
    console.log('\n' + '='.repeat(50) + '\n');

    await analyzeCode();
    console.log('\n' + '='.repeat(50) + '\n');

    await batchGenerate();
    console.log('\n' + '='.repeat(50) + '\n');

    await generateWithContext();

    // Print service metrics
    console.log('\n' + '='.repeat(50));
    console.log('\nService Metrics:');
    console.log(JSON.stringify(service.getMetrics(), null, 2));

  } catch (error) {
    console.error('Error running examples:', error);
  }
}

// Run if executed directly
if (require.main === module) {
  main();
}

// Export for use in other modules
export {
  generateFunction,
  generateClass,
  refactorCode,
  analyzeCode,
  batchGenerate,
  generateWithContext,
};
