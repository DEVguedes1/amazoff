'use strict';

const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');

const frontendDirectory = path.join(__dirname, 'frontend');
const port = Number(process.env.PORT || 3000);
const host = process.env.HOST || '127.0.0.1';
const backend = new URL(process.env.AMAZOFF_BACKEND_URL || 'http://127.0.0.1:8080');
const mimeTypes = {
    '.css': 'text/css; charset=utf-8',
    '.html': 'text/html; charset=utf-8',
    '.ico': 'image/x-icon',
    '.jpeg': 'image/jpeg',
    '.jpg': 'image/jpeg',
    '.js': 'text/javascript; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.png': 'image/png',
    '.svg': 'image/svg+xml',
    '.webp': 'image/webp'
};

function isInsideDirectory(directory, target) {
    const relativePath = path.relative(directory, target);
    return relativePath === '' ||
        (!path.isAbsolute(relativePath) && relativePath !== '..' && !relativePath.startsWith('..' + path.sep));
}

function sendText(response, statusCode, message, headers) {
    response.writeHead(statusCode, Object.assign({
        'Content-Type': 'text/plain; charset=utf-8',
        'X-Content-Type-Options': 'nosniff'
    }, headers));
    response.end(message);
}

async function findPublicFile(requestUrl, realFrontendDirectory) {
    let pathname;
    try {
        pathname = decodeURIComponent(new URL(requestUrl, 'http://localhost').pathname);
    } catch (error) {
        return { statusCode: 400, message: 'Bad request' };
    }

    if (pathname.includes('\0')) return { statusCode: 400, message: 'Bad request' };
    if (pathname === '/') pathname = '/index.html';

    let targetPath = path.resolve(realFrontendDirectory, '.' + pathname);
    if (!isInsideDirectory(realFrontendDirectory, targetPath)) {
        return { statusCode: 403, message: 'Forbidden' };
    }

    try {
        let targetStat = await fs.promises.stat(targetPath);
        if (targetStat.isDirectory()) {
            targetPath = path.join(targetPath, 'index.html');
            targetStat = await fs.promises.stat(targetPath);
        }
        if (!targetStat.isFile()) return { statusCode: 404, message: 'Not found' };

        const realTargetPath = await fs.promises.realpath(targetPath);
        if (!isInsideDirectory(realFrontendDirectory, realTargetPath)) {
            return { statusCode: 403, message: 'Forbidden' };
        }
        return { path: realTargetPath, stat: targetStat };
    } catch (error) {
        if (error.code === 'ENOENT' || error.code === 'ENOTDIR') {
            return { statusCode: 404, message: 'Not found' };
        }
        throw error;
    }
}

function proxyCart(request, response, pathname) {
    const upstream = http.request(new URL(pathname, backend), {
        method: request.method,
        headers: {
            ...(request.headers['content-type'] && { 'Content-Type': request.headers['content-type'] }),
            ...(request.headers.cookie && { Cookie: request.headers.cookie })
        },
        timeout: 12000
    }, reply => {
        response.writeHead(reply.statusCode, reply.headers);
        reply.pipe(response);
    });
    upstream.on('timeout', () => upstream.destroy());
    upstream.on('error', () => {
        if (!response.headersSent) sendText(response, 503, 'Cart backend unavailable');
        else response.destroy();
    });
    response.on('close', () => upstream.destroy());
    request.pipe(upstream);
}

async function handleRequest(request, response, realFrontendDirectory) {
    if (/^\/api\/[A-Za-z0-9_/?=&%.-]+$/.test(request.url || '') && ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'].includes(request.method)) {
        proxyCart(request, response, request.url);
        return;
    }
    if (request.method !== 'GET' && request.method !== 'HEAD') {
        sendText(response, 405, 'Method not allowed', { Allow: 'GET, HEAD, POST, PUT, PATCH, DELETE' });
        return;
    }

    const result = await findPublicFile(request.url || '/', realFrontendDirectory);
    if (result.statusCode) {
        sendText(response, result.statusCode, result.message);
        return;
    }

    response.writeHead(200, {
        'Content-Type': mimeTypes[path.extname(result.path).toLowerCase()] || 'application/octet-stream',
        'Content-Length': result.stat.size,
        'Cache-Control': 'no-cache',
        'X-Content-Type-Options': 'nosniff'
    });
    if (request.method === 'HEAD') {
        response.end();
        return;
    }

    const fileStream = fs.createReadStream(result.path);
    fileStream.on('error', error => {
        console.error('Could not stream requested frontend file:', error.message);
        if (!response.headersSent) sendText(response, 500, 'Internal server error');
        else response.destroy(error);
    });
    fileStream.pipe(response);
}

async function startServer() {
    if (!Number.isInteger(port) || port < 0 || port > 65535) {
        throw new Error('PORT must be an integer between 0 and 65535.');
    }

    const realFrontendDirectory = await fs.promises.realpath(frontendDirectory);
    const server = http.createServer((request, response) => {
        handleRequest(request, response, realFrontendDirectory).catch(error => {
            console.error('Request failed:', error.message);
            if (!response.headersSent) sendText(response, 500, 'Internal server error');
            else response.destroy(error);
        });
    });

    server.on('error', error => {
        console.error('Could not start the AmazOFF frontend server:', error.message);
        process.exitCode = 1;
    });
    server.listen(port, host, () => {
        const address = server.address();
        const listeningPort = address && typeof address === 'object' ? address.port : port;
        console.log('AmazOFF frontend running at http://' + host + ':' + listeningPort);
    });
}

startServer().catch(error => {
    console.error('Could not start the AmazOFF frontend server:', error.message);
    process.exitCode = 1;
});
