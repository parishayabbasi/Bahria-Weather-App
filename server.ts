import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";

let cachedData: any = null;
let lastFetchTime: number = 0;
const CACHE_DURATION_MS = 15 * 60 * 1000; // 15 minutes

async function startServer() {
  const app = express();
  const PORT = 3000;

  // API routes FIRST
  
      app.get("/api/weather", async (req, res) => {
    try {
      const apiKey = process.env.TOMORROW_API_KEY;
      if (!apiKey) {
        return res.status(500).json({ error: "Missing TOMORROW_API_KEY. Please add your Tomorrow.io API key to the Secrets panel as TOMORROW_API_KEY." });
      }

      const now = Date.now();

      if (cachedData && (now - lastFetchTime) < CACHE_DURATION_MS) {
        console.log("Serving weather from cache.");
        return res.json(cachedData);
      }

      // Use Tomorrow.io v4 API
      const realtimeUrl = `https://api.tomorrow.io/v4/weather/realtime?location=24.8607,67.0011&apikey=${apiKey}`;
      const url = `https://api.tomorrow.io/v4/weather/forecast?location=24.8607,67.0011&apikey=${apiKey}`;
      
      const [wxRes, rlRes] = await Promise.all([fetch(url), fetch(realtimeUrl)]);
      if (!wxRes.ok) {
        if (wxRes.status === 401 || wxRes.status === 403) {
           throw new Error("Invalid TOMORROW_API_KEY. Please check your Tomorrow.io API key in the Secrets panel.");
        }
        if (wxRes.status === 429) {
          if (cachedData) {
            console.warn("Rate limited by Tomorrow.io. Serving stale cache with backoff.");
            // Reset fetch time to apply backoff
            lastFetchTime = Date.now();
            return res.json(cachedData);
          }
          throw new Error("Tomorrow.io API rate limit exceeded (429). The free tier allows limited requests per hour. Please wait a few minutes and try again.");
        }
        throw new Error(`Tomorrow.io API error: ${wxRes.status}`);
      }
      const data = await wxRes.json();
      
      if (rlRes.ok) {
        const rlData = await rlRes.json();
        console.log("Realtime Data:", JSON.stringify(rlData, null, 2));
        data.current = rlData.data?.values;
      } else if (rlRes.status === 429) {
        console.warn("Realtime API rate limited (429). Skipping realtime current values update.");
      } else {
        console.warn(`Realtime API returned ${rlRes.status}. Skipping realtime current values update.`);
      }
      
      cachedData = data;
      lastFetchTime = now;
      res.json(data);
    } catch (error: any) {
      console.error(error);
      res.status(500).json({ error: error.message || "Internal server error" });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
