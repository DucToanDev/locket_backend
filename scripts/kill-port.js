// Script to kill process on port 5001 before starting server
const { exec } = require('child_process');
const os = require('os');

const PORT = 5001;

function killPort() {
    return new Promise((resolve, reject) => {
        if (os.platform() === 'win32') {
            // Windows: Find and kill process on port
            exec(`netstat -ano | findstr :${PORT}`, (error, stdout) => {
                if (error || !stdout) {
                    console.log(`No process found on port ${PORT}`);
                    resolve();
                    return;
                }
                
                const lines = stdout.trim().split('\n');
                const pids = new Set();
                
                lines.forEach(line => {
                    const parts = line.trim().split(/\s+/);
                    const pid = parts[parts.length - 1];
                    if (pid && pid !== '0' && !isNaN(pid)) {
                        pids.add(pid);
                    }
                });
                
                if (pids.size === 0) {
                    console.log(`No process found on port ${PORT}`);
                    resolve();
                    return;
                }
                
                console.log(`Found ${pids.size} process(es) on port ${PORT}: ${Array.from(pids).join(', ')}`);
                
                const killPromises = Array.from(pids).map(pid => {
                    return new Promise((resolve, reject) => {
                        exec(`taskkill /PID ${pid} /F`, (error) => {
                            if (error) {
                                console.log(`Failed to kill process ${pid}: ${error.message}`);
                            } else {
                                console.log(`Killed process ${pid}`);
                            }
                            resolve(); // Continue even if kill fails
                        });
                    });
                });
                
                Promise.all(killPromises).then(() => {
                    // Also kill all node processes to be safe
                    exec(`taskkill /F /IM node.exe 2>nul`, () => {
                        setTimeout(() => resolve(), 500); // Wait 500ms for port to be released
                    });
                });
            });
        } else {
            // Unix/Linux/Mac
            exec(`lsof -ti :${PORT} | xargs kill -9 2>/dev/null || true`, (error) => {
                if (error && error.code !== 1) {
                    console.log(`Error killing port ${PORT}: ${error.message}`);
                } else {
                    console.log(`Port ${PORT} cleared`);
                }
                setTimeout(() => resolve(), 500);
            });
        }
    });
}

killPort().then(() => {
    console.log('Port cleanup completed');
    process.exit(0);
}).catch((error) => {
    console.error('Error:', error);
    process.exit(1);
});

