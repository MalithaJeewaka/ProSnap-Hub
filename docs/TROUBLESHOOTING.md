# Troubleshooting Guide

## Common Issues

### 1. Fatal Process Out of Memory (Zone / Effective Mark-Compacts)

**Symptoms:**
- The application crashes with `Fatal process out of memory: Zone`.
- `JavaScript heap out of memory`.
- The CLI exits abruptly during `npm run dev`.

**Cause:**
This usually happens in large Monorepos (especially on Windows) when running Next.js (with Turbopack) and NestJS simultaneously. The default Node.js heap size (~2GB) is insufficient.

**Solution:**
Increase the Node.js memory limit by setting the `NODE_OPTIONS` environment variable.

#### PowerShell (Windows)
```powershell
$env:NODE_OPTIONS="--max-old-space-size=4096"; npm run dev
```

#### Command Prompt (cmd)
```cmd
set NODE_OPTIONS="--max-old-space-size=4096" && npm run dev
```

#### Bash (Linux/Mac)
```bash
NODE_OPTIONS="--max-old-space-size=4096" npm run dev
```

> [!TIP]
> If 4096MB (4GB) is not enough, try increasing it to 8192MB (8GB).

### 2. Port Conflicts (EADDRINUSE)
**Symptoms:**
- `Error: listen EADDRINUSE: address already in use :::5000`

**Solution:**
Identify the process using the port and kill it.

#### PowerShell
```powershell
netstat -ano | findstr :5000
taskkill /F /PID <PID>
```
