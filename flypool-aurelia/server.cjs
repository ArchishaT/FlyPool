// FlyPool travel intelligence backend
// Node.js 18+. No npm dependencies required.
// Aviationstack FREE plan: live flight data only; no fare shopping or ticket booking.

const http = require('http');
const fs = require('fs');
const path = require('path');

// Optional zero-dependency .env loader. Existing process environment wins.
const envPath = path.join(__dirname, '.env');
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const index = trimmed.indexOf('=');
    if (index < 1) continue;
    const key = trimmed.slice(0, index).trim();
    let value = trimmed.slice(index + 1).trim();
    if ((value.startsWith('\"') && value.endsWith('\"')) || (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1, -1);
    if (!process.env[key]) process.env[key] = value;
  }
}

const { APILAYER_ACCESS_KEY, PORT = 3000 } = process.env;
const AVIATIONSTACK_BASE = 'https://api.apilayer.net/aviationstack/v1';

const jsonHeaders = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
};
const send = (res, status, payload) => {
  res.writeHead(status, jsonHeaders);
  res.end(JSON.stringify(payload));
};

function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', chunk => {
      raw += chunk;
      if (raw.length > 100_000) {
        reject(new Error('Request body is too large.'));
        req.destroy();
      }
    });
    req.on('end', () => {
      try { resolve(JSON.parse(raw || '{}')); }
      catch { reject(new Error('Request body must be valid JSON.')); }
    });
    req.on('error', reject);
  });
}

// Small in-memory cache. Flight data is cached briefly to conserve the free quota.
const cache = new Map();
function cacheGet(key) {
  const hit = cache.get(key);
  if (!hit) return null;
  if (Date.now() > hit.expiresAt) { cache.delete(key); return null; }
  return hit.value;
}
function cacheSet(key, value, ttlMs) {
  cache.set(key, { value, expiresAt: Date.now() + ttlMs });
}
function sweepCache() {
  for (const [key, value] of cache) if (Date.now() > value.expiresAt) cache.delete(key);
}

async function aviationstack(endpoint, params = {}) {
  if (!APILAYER_ACCESS_KEY) {
    const error = new Error('Missing APILAYER_ACCESS_KEY. Add your Aviationstack API key to the server environment.');
    error.status = 503;
    throw error;
  }
  const url = new URL(`${AVIATIONSTACK_BASE}/${endpoint}`);
  url.searchParams.set('access_key', APILAYER_ACCESS_KEY);
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') url.searchParams.set(key, String(value));
  }
  const response = await fetch(url, { headers: { Accept: 'application/json' } });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || data.error) {
    const message = data.error?.message || `Aviationstack request failed (${response.status}).`;
    const error = new Error(message);
    error.status = response.status || 502;
    error.code = data.error?.code || null;
    throw error;
  }
  return data;
}

const SUPPORTED_CURRENCIES = new Set(['INR', 'USD', 'GBP', 'EUR', 'AED', 'SGD', 'AUD', 'CAD', 'JPY', 'CHF']);
async function getCurrencyRates(base) {
  base = String(base || 'INR').toUpperCase();
  if (!SUPPORTED_CURRENCIES.has(base)) throw new Error('Unsupported base currency.');
  const key = `fx:${base}`;
  const cached = cacheGet(key);
  if (cached) return cached;
  const response = await fetch(`https://open.er-api.com/v6/latest/${encodeURIComponent(base)}`);
  const data = await response.json().catch(() => ({}));
  if (!response.ok || data.result !== 'success') throw new Error('Currency conversion is temporarily unavailable.');
  const rates = {};
  for (const code of SUPPORTED_CURRENCIES) {
    if (Number.isFinite(data.rates?.[code])) rates[code] = data.rates[code];
  }
  const result = {
    base,
    rates,
    updatedAt: data.time_last_update_utc || null,
    source: 'ExchangeRate-API',
    indicative: true,
  };
  cacheSet(key, result, 6 * 60 * 60 * 1000);
  return result;
}

function timezoneOffsetMinutes(timeZone, date = new Date()) {
  if (!timeZone) return null;
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
    }).formatToParts(date);
    const v = Object.fromEntries(parts.map(p => [p.type, p.value]));
    const asUtc = Date.UTC(+v.year, +v.month - 1, +v.day, +v.hour, +v.minute, +v.second);
    return Math.round((asUtc - date.getTime()) / 60000);
  } catch { return null; }
}
function offsetLabel(minutes) {
  if (minutes === null || minutes === undefined) return null;
  const sign = minutes >= 0 ? '+' : '-';
  const n = Math.abs(minutes);
  return `UTC${sign}${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`;
}
function localTime(timeZone) {
  if (!timeZone) return null;
  try {
    return new Intl.DateTimeFormat('en-GB', {
      timeZone, weekday: 'short', day: '2-digit', month: 'short',
      hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    }).format(new Date());
  } catch { return null; }
}

function climateAdvice(min, max, precipitation, wind) {
  const avg = (Number(min) + Number(max)) / 2;
  let zone = 'Mild conditions';
  const suggestions = [];
  if (avg < 10) {
    zone = 'Cold-weather conditions';
    suggestions.push('Pack warm layers, a coat and closed shoes.');
  } else if (avg < 18) {
    zone = 'Cool-weather conditions';
    suggestions.push('Pack a light-to-medium jacket and comfortable layers.');
  } else if (avg >= 30) {
    zone = 'Hot-weather conditions';
    suggestions.push('Choose breathable clothing, sun protection and carry water.');
  } else if (avg >= 24) {
    zone = 'Warm-weather conditions';
    suggestions.push('Light clothing should be comfortable; consider sun protection.');
  } else {
    suggestions.push('Pack versatile layers for changing conditions.');
  }
  if (Number(precipitation) >= 5) suggestions.push('Rain is possible; consider a compact umbrella or rain layer.');
  if (Number(wind) >= 30) suggestions.push('Wind may feel noticeable; bring a wind-resistant outer layer.');
  return { zone, suggestions };
}

async function getClimateForAirport(airportName) {
  if (!airportName) return null;
  const key = `geo-weather:${airportName.toLowerCase()}`;
  const cached = cacheGet(key);
  if (cached) return cached;
  // Open-Meteo geocoding + forecast are separate from Aviationstack and do not consume its quota.
  const geoUrl = new URL('https://geocoding-api.open-meteo.com/v1/search');
  geoUrl.search = new URLSearchParams({ name: airportName, count: '1', language: 'en', format: 'json' }).toString();
  const geoResponse = await fetch(geoUrl);
  const geo = await geoResponse.json().catch(() => ({}));
  const place = geo.results?.[0];
  if (!geoResponse.ok || !place) return null;

  const weatherUrl = new URL('https://api.open-meteo.com/v1/forecast');
  weatherUrl.search = new URLSearchParams({
    latitude: String(place.latitude), longitude: String(place.longitude),
    daily: 'temperature_2m_max,temperature_2m_min,precipitation_sum,wind_speed_10m_max,weather_code',
    forecast_days: '1', timezone: 'auto',
  }).toString();
  const weatherResponse = await fetch(weatherUrl);
  const weather = await weatherResponse.json().catch(() => ({}));
  const daily = weather.daily;
  if (!weatherResponse.ok || !daily?.time?.length) return null;
  const min = daily.temperature_2m_min?.[0];
  const max = daily.temperature_2m_max?.[0];
  if (!Number.isFinite(min) || !Number.isFinite(max)) return null;
  const precipitation = daily.precipitation_sum?.[0] ?? 0;
  const wind = daily.wind_speed_10m_max?.[0] ?? 0;
  const code = daily.weather_code?.[0];
  const labels = {
    0: 'Clear', 1: 'Mostly clear', 2: 'Partly cloudy', 3: 'Overcast',
    45: 'Fog', 48: 'Fog', 51: 'Light drizzle', 53: 'Drizzle', 55: 'Heavy drizzle',
    61: 'Light rain', 63: 'Rain', 65: 'Heavy rain', 71: 'Light snow', 73: 'Snow', 75: 'Heavy snow',
    80: 'Rain showers', 81: 'Rain showers', 82: 'Heavy showers', 95: 'Thunderstorm', 96: 'Thunderstorm', 99: 'Thunderstorm',
  };
  const result = {
    place: `${place.name}${place.country ? `, ${place.country}` : ''}`,
    date: daily.time[0],
    source: 'Open-Meteo forecast',
    label: 'Today’s destination forecast',
    temperature: { min: Number(min), max: Number(max), unit: '°C' },
    precipitationMm: Number(precipitation),
    windKmh: Number(wind),
    conditions: labels[code] || 'Conditions vary',
    ...climateAdvice(min, max, precipitation, wind),
  };
  cacheSet(key, result, 30 * 60 * 1000);
  return result;
}

function normalizeFlight(item, index) {
  const dep = item.departure || {};
  const arr = item.arrival || {};
  const airline = item.airline || {};
  const flight = item.flight || {};
  return {
    id: `${flight.iata || flight.number || 'flight'}-${item.flight_date || 'today'}-${index}`,
    date: item.flight_date || null,
    status: item.flight_status || 'unknown',
    airline: airline.name || 'Airline unavailable',
    airlineCode: airline.iata || null,
    flightNumber: flight.iata || [airline.iata, flight.number].filter(Boolean).join(' ') || '—',
    aircraft: item.aircraft?.iata || item.aircraft?.icao || null,
    departure: {
      airport: dep.airport || 'Departure airport',
      iata: dep.iata || null,
      scheduled: dep.scheduled || null,
      estimated: dep.estimated || null,
      actual: dep.actual || null,
      delay: Number.isFinite(dep.delay) ? dep.delay : null,
      timezone: dep.timezone || null,
    },
    arrival: {
      airport: arr.airport || 'Arrival airport',
      iata: arr.iata || null,
      scheduled: arr.scheduled || null,
      estimated: arr.estimated || null,
      actual: arr.actual || null,
      delay: Number.isFinite(arr.delay) ? arr.delay : null,
      timezone: arr.timezone || null,
    },
  };
}

async function getTravelInsights(flights) {
  const first = flights[0];
  if (!first) return null;
  const originZone = first.departure.timezone;
  const destinationZone = first.arrival.timezone;
  const now = new Date();
  const originOffset = timezoneOffsetMinutes(originZone, now);
  const destinationOffset = timezoneOffsetMinutes(destinationZone, now);
  const difference = originOffset === null || destinationOffset === null ? null : destinationOffset - originOffset;
  const destinationClimate = await getClimateForAirport(first.arrival.airport).catch(() => null);
  return {
    origin: {
      airport: first.departure.airport,
      code: first.departure.iata,
      timezone: originZone,
      localTime: localTime(originZone),
      offset: offsetLabel(originOffset),
    },
    destination: {
      airport: first.arrival.airport,
      code: first.arrival.iata,
      timezone: destinationZone,
      localTime: localTime(destinationZone),
      offset: offsetLabel(destinationOffset),
    },
    timeDifference: difference === null ? null : {
      minutes: difference,
      label: `${difference >= 0 ? '+' : '-'}${Math.floor(Math.abs(difference) / 60)}h ${Math.abs(difference) % 60}m`,
      destinationAhead: difference > 0,
    },
    climate: destinationClimate,
  };
}

const DIST = path.join(__dirname, 'dist');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.json': 'application/json', '.woff2': 'font/woff2' };
function serveStatic(res, pathname) {
  const indexFile = path.join(DIST, 'index.html');
  if (!fs.existsSync(indexFile)) {
    res.writeHead(503, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('Frontend not built yet. Run "npm run build" first (or "npm run dev" for development).');
  }
  let rel; try { rel = decodeURIComponent(pathname); } catch { rel = '/'; }
  let file = path.normalize(path.join(DIST, rel));
  if (file !== DIST && !file.startsWith(DIST + path.sep)) { res.writeHead(403); return res.end(); }
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) file = indexFile;
  res.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream', 'X-Content-Type-Options': 'nosniff' });
  fs.createReadStream(file).pipe(res);
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  try {

    if (req.method === 'GET' && url.pathname === '/api/health') {
      return send(res, 200, {
        ok: true,
        provider: 'Aviationstack (APILayer)',
        apiKeyConfigured: Boolean(APILAYER_ACCESS_KEY),
        flightDataMode: 'live-status',
      });
    }

    if (req.method === 'GET' && url.pathname === '/api/currency/rates') {
      const base = (url.searchParams.get('base') || 'INR').toUpperCase();
      return send(res, 200, await getCurrencyRates(base));
    }

    if (req.method === 'POST' && url.pathname === '/api/search') {
      const { from, to } = await readBody(req);
      const origin = String(from || '').trim().toUpperCase();
      const destination = String(to || '').trim().toUpperCase();
      if (!/^[A-Z]{3}$/.test(origin) || !/^[A-Z]{3}$/.test(destination)) {
        return send(res, 400, { error: 'Enter valid three-letter IATA airport codes, such as BOM and LHR.' });
      }
      if (origin === destination) return send(res, 400, { error: 'Origin and destination must be different.' });

      const cacheKey = `flights:${origin}:${destination}`;
      let rawFlights = cacheGet(cacheKey);
      let cached = Boolean(rawFlights);
      if (!rawFlights) {
        // The Aviationstack Free plan exposes real-time flight data. Future schedules,
        // historical lookup and route search require an upgraded plan.
        const result = await aviationstack('flights', {
          dep_iata: origin,
          arr_iata: destination,
          limit: 100,
        });
        rawFlights = Array.isArray(result.data) ? result.data : [];
        cacheSet(cacheKey, rawFlights, 2 * 60 * 1000);
      }
      sweepCache();
      const flights = rawFlights.map(normalizeFlight);
      const travelInsights = await getTravelInsights(flights).catch(() => null);
      return send(res, 200, {
        provider: 'Aviationstack',
        mode: 'live-status',
        from: origin,
        to: destination,
        cached,
        count: flights.length,
        flights,
        travelInsights,
        notice: 'These are live flight-status records, not future fare offers or ticket availability. Flight data coverage depends on the provider.',
      });
    }

    if (req.method === 'GET' && !url.pathname.startsWith('/api/')) return serveStatic(res, url.pathname);
    return send(res, 404, { error: 'Endpoint not found.' });
  } catch (error) {
    const message = error?.message || 'Unexpected server error.';
    const status = error.status || (/unsupported base currency|three-letter|different/i.test(message) ? 400 : 502);
    console.error(`[${req.method} ${url.pathname}]`, error.code || '', message);
    return send(res, status, { error: message, code: error.code || undefined });
  }
});

server.listen(Number(PORT), () => {
  console.log(`FlyPool server running on http://localhost:${PORT}`);
  console.log(`Aviationstack API key: ${APILAYER_ACCESS_KEY ? 'configured' : 'NOT CONFIGURED'}`);
});
