#!/usr/bin/env node
// hardware/simavr/compile-wasm.js

const { execSync } = require('child_process');
const fs = require('fs');

console.log('🔨 Building simavr WASM...');

// 1. Clone simavr if not exists
if (!fs.existsSync('./simavr')) {
  execSync('git clone https://github.com/buserror/simavr.git', { stdio: 'inherit' });
}

// 2. Apply patches for browser compatibility
execSync('git apply ../patches/simavr-browser.patch', { stdio: 'inherit' });

// 3. Build with Emscripten
execSync(`
  emmake make -C simavr \
    CC=emcc \
    AR=emar \
    CFLAGS="-O3 -s WASM=1 -s MODULARIZE=1 -s EXPORT_NAME=SimAVR"
`, { stdio: 'inherit' });

// 4. Copy WASM to extensions
fs.copyFileSync(
  './simavr/simavr.wasm',
  '../../extensions/si-simulator/src/common/simavr.wasm'
);

console.log('✅ WASM built and copied!');