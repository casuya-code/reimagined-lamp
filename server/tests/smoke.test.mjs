import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';

import { generateResetToken, hashToken } from '../dist/utils/token.util.js';
import { createApp } from '../dist/app.js';

function listen(app) {
  return new Promise((resolve) => {
    const server = http.createServer(app);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${port}` });
    });
  });
}

test('generateResetToken returns a 64-char hex token', () => {
  const token = generateResetToken();
  assert.match(token, /^[a-f0-9]{64}$/);
});

test('hashToken is deterministic and different from input', () => {
  const token = 'sample-token';
  const a = hashToken(token);
  const b = hashToken(token);
  assert.equal(a, b);
  assert.notEqual(a, token);
  assert.match(a, /^[a-f0-9]{64}$/);
});

test('GET /api/health returns ok', async () => {
  const app = createApp();
  const { server, baseUrl } = await listen(app);
  try {
    const res = await fetch(`${baseUrl}/api/health`);
    const body = await res.json();
    assert.equal(res.status, 200);
    assert.equal(body.ok, true);
    assert.equal(body.service, '3d-studio-api');
  } finally {
    await new Promise((r) => server.close(r));
  }
});

test('unknown API route returns JSON 404', async () => {
  const app = createApp();
  const { server, baseUrl } = await listen(app);
  try {
    const res = await fetch(`${baseUrl}/api/nope`);
    const body = await res.json();
    assert.equal(res.status, 404);
    assert.equal(body.error.message, 'Not found');
  } finally {
    await new Promise((r) => server.close(r));
  }
});
