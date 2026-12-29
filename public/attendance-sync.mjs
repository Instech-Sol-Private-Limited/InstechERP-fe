#!/usr/bin/env node
// Copies the attendance records stored on a Hikvision device into the ERP.
//
// Run it on a computer in the office, on the same network as the device. It needs Node.js 18 or newer.
//
//   node attendance-sync.mjs                     fetch once
//   node attendance-sync.mjs --every 15          keep running, and fetch every 15 minutes
//   node attendance-sync.mjs --from 2026-01-01   fetch again from a date
//
// It asks for what it needs. To run it unattended, set these environment variables instead:
//   DEVICE_ADDRESS   the device's IP address, such as 192.168.1.64
//   DEVICE_USER      the device's user name (admin if not set)
//   DEVICE_PASSWORD  the device's password. It is only sent to the device, never to the ERP
//   ERP_ADDRESS      the full address shown in the ERP when the device was added
import { createHash, randomBytes } from 'node:crypto';
import { createInterface } from 'node:readline';

const EARLIEST = new Date('2015-01-01T00:00:00Z');
const BATCH = 200;
const TIMEOUT = 30000;

class Stop extends Error {} // trying again would not help

function readOptions(args) {
  const options = {};
  for (let i = 0; i < args.length; i += 2) {
    const value = args[i + 1];
    if (args[i] === '--every' && Number(value) >= 1) options.every = Number(value);
    else if (args[i] === '--from' && /^\d{4}-\d{2}-\d{2}$/.test(value || '') && !Number.isNaN(Date.parse(value))) options.from = new Date(`${value}T00:00:00`);
    else throw new Stop('Use: node attendance-sync.mjs [--every MINUTES] [--from YYYY-MM-DD]');
  }
  return options;
}

// Asks until the answer is usable. `check` returns what is wrong with it, or an empty string.
async function ask(question, { hidden = false, fallback = '', check = () => '' } = {}) {
  if (!process.stdin.isTTY) throw new Stop(`${question} is not set. See the top of this file.`);
  for (;;) {
    const answer = clean(await askOnce(question, hidden), hidden) || fallback;
    const problem = answer ? check(answer) : 'Please enter it, then press Enter.';
    if (!problem) return answer;
    console.log(`  ${problem}`);
  }
}

// Addresses are often pasted with quotes or spaces around them. A password is left as typed.
const clean = (answer, hidden) => (hidden ? answer : answer.trim().replace(/^["'<]+|["'>]+$/g, '').trim());

function askOnce(question, hidden) {
  return new Promise((resolve, reject) => {
    const prompt = createInterface({ input: process.stdin, output: process.stdout });
    let answered = false;
    prompt.on('close', () => answered || reject(new Stop('Stopped.'))); // Ctrl+C
    prompt.question(`${question}: `, (answer) => {
      answered = true;
      prompt.close();
      if (hidden) process.stdout.write('\n');
      resolve(answer);
    });
    if (hidden) prompt._writeToOutput = () => {}; // what is typed stays off the screen
  });
}

const erpProblem = (address) =>
  /^https?:\/\/.+\/device-events\/[\w-]+$/.test(address) ? '' : 'That is not the full address. In the ERP, open Devices and choose New address, then copy "Full address". It contains /api/device-events/';

async function readSettings() {
  const { env } = process;
  // The ERP address first: it is the longest to find, and nothing works without it.
  const erp = env.ERP_ADDRESS || (await ask('Full address from the ERP Devices page', { check: erpProblem }));
  if (erpProblem(erp)) throw new Stop(erpProblem(erp));
  const address = env.DEVICE_ADDRESS || (await ask('Device IP address'));
  const user = env.DEVICE_USER || (process.stdin.isTTY && !env.DEVICE_PASSWORD && (await ask('Device user name (Enter for admin)', { fallback: 'admin' }))) || 'admin';
  const password = env.DEVICE_PASSWORD || (await ask('Device password (stays hidden while you type)', { hidden: true }));
  return { device: /^https?:\/\//.test(address) ? address.replace(/\/+$/, '') : `http://${address}`, user, password, erp };
}

// ─── The device ──────────────────────────────────────────────────────────────
const hash = (algorithm, text) => createHash(algorithm).update(text).digest('hex');

// The answer to the device's sign-in challenge (HTTP Digest).
function signIn({ user, password }, challenge, method, path) {
  const read = (name) => new RegExp(`\\b${name}="?([^",]+)"?`, 'i').exec(challenge)?.[1];
  const realm = read('realm');
  const nonce = read('nonce');
  const opaque = read('opaque');
  if (!/digest/i.test(challenge) || !nonce) throw new Stop('The device uses a sign-in method this program does not know.');
  const named = read('algorithm') || 'MD5';
  const algorithm = /sha-?256/i.test(named) ? 'sha256' : 'md5';
  const cnonce = randomBytes(8).toString('hex');
  const nc = '00000001';
  const withQop = /qop="?[^"]*\bauth\b/i.test(challenge);
  const secret = hash(algorithm, `${user}:${realm}:${password}`);
  const request = hash(algorithm, `${method}:${path}`);
  const response = hash(algorithm, withQop ? `${secret}:${nonce}:${nc}:${cnonce}:auth:${request}` : `${secret}:${nonce}:${request}`);
  const parts = [`username="${user}"`, `realm="${realm}"`, `nonce="${nonce}"`, `uri="${path}"`, `algorithm=${named}`, `response="${response}"`];
  if (withQop) parts.push('qop=auth', `nc=${nc}`, `cnonce="${cnonce}"`);
  if (opaque) parts.push(`opaque="${opaque}"`);
  return `Digest ${parts.join(', ')}`;
}

async function callDevice(settings, method, path, body) {
  const send = (authorization) =>
    fetch(settings.device + path, {
      method,
      headers: { ...(body && { 'content-type': 'application/json' }), ...(authorization && { authorization }) },
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT),
    }).catch((err) => {
      throw new Error(`Could not reach the device at ${settings.device} (${err.cause?.code || err.message}). Check that this address opens the device's page in a browser on this computer.`);
    });
  let res = await send();
  if (res.status === 401) {
    const challenge = res.headers.get('www-authenticate') || '';
    await res.arrayBuffer();
    res = await send(signIn(settings, challenge, method, path));
    // Repeated wrong passwords lock the device, so this is never tried again.
    if (res.status === 401) throw new Stop('The device refused the user name or password.');
  }
  const text = await res.text();
  let data = null;
  try {
    data = JSON.parse(text);
  } catch {
    // An error can come back as XML.
  }
  return { ok: res.ok, status: res.status, data, reason: data?.subStatusCode || data?.statusString || '' };
}

const SEARCH = '/ISAPI/AccessControl/AcsEvent';

// Fingerprint models can allow only 10 records in one answer.
async function pageSize(settings) {
  const { data } = await callDevice(settings, 'GET', `${SEARCH}/capabilities?format=json`);
  const most = Number((data?.AcsEvent || data)?.AcsEventCond?.maxResults?.['@max']);
  return most >= 1 ? Math.min(most, 30) : 10;
}

// Local time with its offset, which is how the device wants it.
function deviceTime(date) {
  const offset = -date.getTimezoneOffset();
  const pad = (n) => String(Math.trunc(Math.abs(n))).padStart(2, '0');
  return `${new Date(date.getTime() + offset * 60000).toISOString().slice(0, 19)}${offset < 0 ? '-' : '+'}${pad(offset / 60)}:${pad(offset % 60)}`;
}

async function* storedRecords(settings, from, to) {
  const maxResults = await pageSize(settings);
  const searchID = randomBytes(8).toString('hex'); // some models allow at most 20 characters
  let position = 0;
  for (;;) {
    const { ok, status, data, reason } = await callDevice(settings, 'POST', `${SEARCH}?format=json`, {
      AcsEventCond: { searchID, searchResultPosition: position, maxResults, major: 5, minor: 0, startTime: deviceTime(from), endTime: deviceTime(to) },
    });
    const page = data?.AcsEvent;
    if (!ok || !page) throw new Error(`The device did not give its records (${status}${reason && `, ${reason}`}).`);
    const records = page.InfoList || [];
    yield { records, total: page.totalMatches };
    position += records.length;
    if (page.responseStatusStrg !== 'MORE') return;
    if (!records.length) throw new Error('The device stopped before the end of its records.');
  }
}

// ─── The ERP ─────────────────────────────────────────────────────────────────
async function callErp({ erp }, method, body) {
  const res = await fetch(`${erp}/sync`, {
    method,
    headers: body && { 'content-type': 'application/json' },
    body: body && JSON.stringify(body),
    signal: AbortSignal.timeout(TIMEOUT * 2),
  }).catch((err) => {
    throw new Error(`Could not reach the ERP (${err.cause?.code || err.message}).`);
  });
  const answer = await res.json().catch(() => ({}));
  if (res.status === 404) throw new Stop('The ERP does not know this address. Make a new address on its Devices page.');
  if (!res.ok || !answer.data) throw new Error(`The ERP answered: ${answer.message || res.status}`);
  return answer.data;
}

async function sync(settings, wantedFrom) {
  const { name, from } = await callErp(settings, 'GET');
  const start = wantedFrom || (from ? new Date(from) : EARLIEST);
  const until = new Date();
  let read = 0;
  let added = 0;
  let waiting = [];
  const send = async () => {
    if (waiting.length) added += (await callErp(settings, 'POST', { records: waiting })).added;
    waiting = [];
  };
  for await (const { records, total } of storedRecords(settings, start, until)) {
    read += records.length;
    // Only what the ERP needs leaves the office. Photos and card numbers do not.
    waiting.push(...records.map(({ major, minor, time, employeeNoString, name: person }) => ({ major, minor, time, employeeNoString, name: person })));
    if (waiting.length >= BATCH) {
      await send();
      console.log(`  ${read}${total ? ` of ${total}` : ''} records read`);
    }
  }
  await send();
  // Only now, so that a fetch that was cut short starts over.
  await callErp(settings, 'POST', { records: [], syncedUntil: until });
  console.log(`${until.toLocaleString()}  ${name}: ${read} records read, ${added} new scans added.`);
}

async function main() {
  const options = readOptions(process.argv.slice(2));
  const settings = await readSettings();
  let { from } = options;
  for (;;) {
    try {
      await sync(settings, from);
      from = undefined;
    } catch (err) {
      if (err instanceof Stop || !options.every) throw err;
      console.error(`${new Date().toLocaleString()}  ${err.message} Trying again in ${options.every} minutes.`);
    }
    if (!options.every) return;
    await new Promise((resolve) => setTimeout(resolve, options.every * 60000));
  }
}

main().catch((err) => {
  console.error(err.message);
  process.exitCode = 1;
});
