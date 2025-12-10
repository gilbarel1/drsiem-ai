/**
 * Script to start the pySigma microservice
 * Spawns a Python FastAPI process and manages its lifecycle
 */

const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');

const SERVICE_DIR = path.join(__dirname, '..', 'services', 'pysigma');
const MAIN_FILE = path.join(SERVICE_DIR, 'main.py');
const PID_FILE = path.join(SERVICE_DIR, 'pysigma.pid');
const PORT = process.env.PYSIGMA_PORT || 8000;

// Use venv Python if available, otherwise system Python
const VENV_PYTHON = process.platform === 'win32'
  ? path.join(SERVICE_DIR, '.venv', 'Scripts', 'python.exe')
  : path.join(SERVICE_DIR, '.venv', 'bin', 'python');

// Fallback to legacy 'venv' folder name
const LEGACY_VENV_PYTHON = process.platform === 'win32'
  ? path.join(SERVICE_DIR, 'venv', 'Scripts', 'python.exe')
  : path.join(SERVICE_DIR, 'venv', 'bin', 'python');

const PYTHON_CMD = fs.existsSync(VENV_PYTHON)
  ? VENV_PYTHON
  : fs.existsSync(LEGACY_VENV_PYTHON)
    ? LEGACY_VENV_PYTHON
    : (process.platform === 'win32' ? 'python' : 'python3');

/**
 * Check if service is already running
 */
function isServiceRunning() {
  if (!fs.existsSync(PID_FILE)) {
    return false;
  }

  try {
    const pid = parseInt(fs.readFileSync(PID_FILE, 'utf8').trim());
    // Try to send signal 0 to check if process exists
    process.kill(pid, 0);
    return true;
  } catch (e) {
    // Process doesn't exist, clean up stale PID file
    fs.unlinkSync(PID_FILE);
    return false;
  }
}

/**
 * Stop the service
 */
function stopService() {
  if (!fs.existsSync(PID_FILE)) {
    console.log('Service is not running (no PID file found)');
    return false;
  }

  try {
    const pid = parseInt(fs.readFileSync(PID_FILE, 'utf8').trim());
    console.log(`Stopping pySigma service (PID: ${pid})...`);
    process.kill(pid, 'SIGTERM');
    fs.unlinkSync(PID_FILE);
    console.log('Service stopped successfully');
    return true;
  } catch (e) {
    console.error(`Failed to stop service: ${e.message}`);
    // Clean up PID file anyway
    if (fs.existsSync(PID_FILE)) {
      fs.unlinkSync(PID_FILE);
    }
    return false;
  }
}

/**
 * Start the service
 */
function startService() {
  if (isServiceRunning()) {
    console.log('pySigma service is already running');
    return;
  }

  console.log('Starting pySigma service...');
  console.log(`Service directory: ${SERVICE_DIR}`);
  console.log(`Python command: ${PYTHON_CMD}`);
  console.log(`Port: ${PORT}`);

  // Check if main.py exists
  if (!fs.existsSync(MAIN_FILE)) {
    console.error(`Error: ${MAIN_FILE} not found`);
    console.error('Please ensure the pySigma service is properly set up');
    process.exit(1);
  }

  // Spawn Python process
  const pythonProcess = spawn(PYTHON_CMD, [MAIN_FILE], {
    cwd: SERVICE_DIR,
    stdio: 'inherit',
    env: {
      ...process.env,
      PORT: PORT.toString(),
    },
    detached: false,
  });

  // Save PID
  fs.writeFileSync(PID_FILE, pythonProcess.pid.toString());
  console.log(`pySigma service started with PID: ${pythonProcess.pid}`);
  console.log(`Service URL: http://localhost:${PORT}`);
  console.log(`API docs: http://localhost:${PORT}/docs`);

  // Handle process events
  pythonProcess.on('error', (error) => {
    console.error(`Failed to start pySigma service: ${error.message}`);
    if (fs.existsSync(PID_FILE)) {
      fs.unlinkSync(PID_FILE);
    }
    process.exit(1);
  });

  pythonProcess.on('exit', (code, signal) => {
    console.log(`pySigma service exited with code ${code} and signal ${signal}`);
    if (fs.existsSync(PID_FILE)) {
      fs.unlinkSync(PID_FILE);
    }
  });

  // Handle cleanup on parent process exit
  process.on('SIGINT', () => {
    console.log('\nShutting down pySigma service...');
    pythonProcess.kill('SIGTERM');
    setTimeout(() => {
      if (fs.existsSync(PID_FILE)) {
        fs.unlinkSync(PID_FILE);
      }
      process.exit(0);
    }, 1000);
  });

  process.on('SIGTERM', () => {
    pythonProcess.kill('SIGTERM');
    if (fs.existsSync(PID_FILE)) {
      fs.unlinkSync(PID_FILE);
    }
  });
}

// Parse command line arguments
const command = process.argv[2];

switch (command) {
  case 'start':
    startService();
    break;
  case 'stop':
    stopService();
    break;
  case 'restart':
    stopService();
    setTimeout(() => startService(), 1000);
    break;
  case 'status':
    if (isServiceRunning()) {
      const pid = fs.readFileSync(PID_FILE, 'utf8').trim();
      console.log(`pySigma service is running (PID: ${pid})`);
    } else {
      console.log('pySigma service is not running');
    }
    break;
  default:
    console.log('Usage: node pysigma_service.js [start|stop|restart|status]');
    console.log('');
    console.log('Commands:');
    console.log('  start   - Start the pySigma service');
    console.log('  stop    - Stop the pySigma service');
    console.log('  restart - Restart the pySigma service');
    console.log('  status  - Check if the service is running');
    process.exit(1);
}
