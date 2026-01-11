#!/usr/bin/env node
// scripts/dev.js

const { spawn } = require('child_process');

console.log('🚀 Starting SuperInstance dev environment...\n');

// 1. Theia Watch (terminal 1)
const theia = spawn('npm', ['run', 'watch'], {
  stdio: 'inherit',
  shell: true
});

// 2. Worker Dev (terminal 2)
const worker = spawn('wrangler', ['dev', '--env', 'dev'], {
  cwd: 'workers/skill-mill',
  stdio: 'inherit',
  shell: true
});

// 3. Hardware Simulator (terminal 3, optional)
const sim = spawn('npm', ['run', 'dev:wasm'], {
  cwd: 'hardware/simavr',
  stdio: 'inherit',
  shell: true
});

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('\n\n💤 Shutting down...');
  theia.kill();
  worker.kill();
  sim.kill();
  process.exit(0);
});