const { spawn } = require('child_process');
const path = require('path');

const rootDir = __dirname;

const startService = (label, cwd, args) => {
  const child = spawn(process.execPath, args, {
    cwd: path.join(rootDir, cwd),
    stdio: ['inherit', 'pipe', 'pipe'],
    env: process.env,
  });

  const prefix = `[${label}]`;
  child.stdout.on('data', (chunk) => {
    const lines = chunk.toString().split(/\r?\n/);
    for (const line of lines) {
      if (line.length > 0) process.stdout.write(`${prefix} ${line}\n`);
    }
  });
  child.stderr.on('data', (chunk) => {
    const lines = chunk.toString().split(/\r?\n/);
    for (const line of lines) {
      if (line.length > 0) process.stderr.write(`${prefix} ${line}\n`);
    }
  });
  child.on('exit', (code) => {
    if (code !== null && code !== 0) {
      process.stderr.write(`${prefix} exited with code ${code}\n`);
    }
  });

  return child;
};

console.log('Starting StayDine backend (port 5000) and frontend (port 5173)...');
const server = startService('server', 'server', ['--watch', 'src/server.js']);
const client = startService('client', 'client', ['node_modules/vite/bin/vite.js']);

let shuttingDown = false;
const shutdown = () => {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log('\nStopping StayDine services...');
  server.kill('SIGINT');
  client.kill('SIGINT');
  setTimeout(() => process.exit(0), 500);
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
