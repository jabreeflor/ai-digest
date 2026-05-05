import { request as httpsRequest } from 'https';
import { request as httpRequest } from 'http';

const BROWSER_UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';

function rawRequest(url, headers = {}) {
  return new Promise((resolve, reject) => {
    const parsed = new URL(url);
    const mod = parsed.protocol === 'https:' ? httpsRequest : httpRequest;
    const mergedHeaders = { 'User-Agent': BROWSER_UA, ...headers };

    const req = mod(
      { hostname: parsed.hostname, path: parsed.pathname + parsed.search, headers: mergedHeaders },
      res => {
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          rawRequest(res.headers.location, headers).then(resolve).catch(reject);
          res.resume();
          return;
        }
        if (res.statusCode < 200 || res.statusCode >= 300) {
          reject(new Error(`HTTP ${res.statusCode} — ${url}`));
          res.resume();
          return;
        }
        const chunks = [];
        res.on('data', c => chunks.push(c));
        res.on('end', () => resolve({ statusCode: res.statusCode, headers: res.headers, body: Buffer.concat(chunks).toString('utf8') }));
        res.on('error', reject);
      }
    );
    req.on('error', reject);
    req.end();
  });
}

async function doGet(url, { headers = {}, retries = 2 } = {}) {
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await rawRequest(url, headers);
    } catch (err) {
      if (attempt === retries) throw err;
      await new Promise(r => setTimeout(r, 1000 * (attempt + 1)));
    }
  }
}

export async function httpGetText(url, opts = {}) {
  const res = await doGet(url, opts);
  return res.body;
}

export async function httpGetJson(url, opts = {}) {
  const res = await doGet(url, opts);
  try {
    return JSON.parse(res.body);
  } catch {
    throw new Error(`Invalid JSON from ${url}: ${res.body.slice(0, 100)}`);
  }
}
