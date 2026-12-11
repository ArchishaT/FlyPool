# FlyPool × Aurelia Air (pitch demo)

Aurelia React frontend + FlyPool (Aviationstack) backend.

## Run (one server, production-style)
    npm install
    npm run build
    APILAYER_ACCESS_KEY=your_key npm start      # then open http://localhost:3000
(or put APILAYER_ACCESS_KEY=... in a .env file next to server.cjs)

## Develop (two terminals)
    APILAYER_ACCESS_KEY=your_key npm start
    npm run dev                                  # http://localhost:5173 (proxies /api to :3000)

The backend is `server.cjs` (.cjs because package.json is "type": "module").

## Real vs dummy
- Real: flight-status search (Aviationstack free plan), timezone difference, destination weather.
- Dummy: travel pool matching and the pool chat (scripted), destination "sample fares".
- Not available on the free plan: fares, future dates, booking. The date fields are not sent to the API.
