/**
 * Development startup script with all services
 * Starts pySigma microservice and Next.js dev server together
 */

const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');

const SERVICE_DIR = path.join(__dirname, '..', 'services', 'pysigma');
const VENV_PYTHON = path.join(SERVICE_DIR, 'venv', 'Scripts', 'python.exe');
const PYTHON_CMD = fs.existsSync(VENV_PYTHON) ? VENV_PYTHON : 'python';
const PORT = process.env.PYSIGMA_PORT || 8000;

console.log('🚀 Starting DrSIEM.ai development environment...\n');

// Check if venv exists
if (!fs.existsSync(VENV_PYTHON)) {
  console.error('❌ Error: Python virtual environment not found!');
  console.error('📝 Please set up the pySigma service first:');
  console.error('   cd services/pysigma');
  console.error('   python -m venv venv');
  console.error('   venv\\Scripts\\activate');
  console.error('   pip install -r requirements.txt');
  process.exit(1);
}

// Start pySigma service
console.log('📦 Starting pySigma microservice...');
console.log(`   Python: ${PYTHON_CMD}`);
console.log(`   Port: ${PORT}\n`);

const pysigmaProcess = spawn(
  PYTHON_CMD,
  ['-m', 'uvicorn', 'main:app', '--host', '0.0.0.0', '--port', PORT.toString()],
  {
    cwd: SERVICE_DIR,
    stdio: ['ignore', 'pipe', 'pipe'],
    shell: true,
  }
);

let pysigmaReady = false;
let nextProcess = null;

// Monitor pySigma output
pysigmaProcess.stdout.on('data', (data) => {
  const output = data.toString();
  process.stdout.write(`[pySigma] ${output}`);
  
  // Detect when service is ready
  if (output.includes('Uvicorn running') || output.includes('Application startup complete')) {
    pysigmaReady = true;
  }
});

pysigmaProcess.stderr.on('data', (data) => {
  process.stderr.write(`[pySigma] ${data}`);
});

pysigmaProcess.on('error', (error) => {
  console.error(`❌ Failed to start pySigma service: ${error.message}`);
  process.exit(1);
});

pysigmaProcess.on('exit', (code) => {
  if (code !== 0 && code !== null) {
    console.error(`❌ pySigma service exited with code ${code}`);
    if (nextProcess) {
      nextProcess.kill();
    }
    process.exit(1);
  }
});

// Wait for pySigma to be ready, then start Next.js
setTimeout(() => {
  if (pysigmaReady) {
    console.log('✅ pySigma service ready on http://localhost:' + PORT);
  } else {
    console.log('⏳ pySigma service starting...');
  }
  
  console.log('\n⚡ Starting Next.js dev server...\n');
  
  // Check if bun is available, otherwise use npm
  const useCommand = fs.existsSync(path.join(__dirname, '..', 'bun.lockb')) ? 'bun' : 'npm';
  
  nextProcess = spawn(useCommand, ['run', 'dev'], {
    stdio: 'inherit',
    shell: true,
    cwd: path.join(__dirname, '..'),
  });

  nextProcess.on('error', (error) => {
    console.error(`❌ Failed to start Next.js: ${error.message}`);
    pysigmaProcess.kill();
    process.exit(1);
  });

  nextProcess.on('exit', (code) => {
    console.log('\n🛑 Next.js dev server stopped');
    pysigmaProcess.kill();
    process.exit(code || 0);
  });
}, 3000);

// Handle graceful shutdown
const cleanup = (signal) => {
  console.log(`\n🛑 Received ${signal}, shutting down services...`);
  
  if (nextProcess) {
    nextProcess.kill('SIGTERM');
  }
  
  pysigmaProcess.kill('SIGTERM');
  
  // Force exit after 2 seconds if processes don't stop
  setTimeout(() => {
    console.log('⚠️ Force stopping...');
    process.exit(0);
  }, 2000);
};

process.on('SIGINT', () => cleanup('SIGINT'));
process.on('SIGTERM', () => cleanup('SIGTERM'));

// Handle uncaught errors
process.on('uncaughtException', (error) => {
  console.error('❌ Uncaught exception:', error);
  cleanup('ERROR');
});
