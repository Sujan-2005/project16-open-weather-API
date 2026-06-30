// index.js (CommonJS)
require('dotenv').config();
const express = require('express');
const axios = require('axios');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
const API_KEY = process.env.OPENWEATHER_API_KEY; // put key in .env

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.urlencoded({ extended: true }));

// Home page: show form
app.get('/', (req, res) => {
  res.render('index', { weather: null, error: null });
});

// POST route: get weather for city
app.post('/weather', async (req, res) => {
  const city = req.body.city;
  if (!city) return res.render('index', { weather: null, error: 'Please enter a city.' });

  try {
    // 1) Get current weather by city name
    const currentUrl = `https://api.openweathermap.org/data/2.5/weather`;
    const currentResp = await axios.get(currentUrl, {
      params: { q: city, appid: API_KEY, units: 'metric' },
      timeout: 8000
    });

    const current = currentResp.data;
    // example fields: current.weather, current.main.temp, current.wind.speed, current.coord.lat/lon

    // 2) OPTIONAL: call One Call 3.0 for forecast (if you want)
    // NOTE: One Call v3 endpoint path might be /data/3.0/onecall or /3.0/onecall depending on plan/docs.
    // We’ll attempt to call One Call 3.0 using coordinates if available:
    const { lat, lon } = current.coord || {};
    let forecast = null;
    if (lat && lon && API_KEY) {
      try {
        const onecallUrl = `https://api.openweathermap.org/data/3.0/onecall`;
        const oc = await axios.get(onecallUrl, {
          params: { lat, lon, appid: API_KEY, units: 'metric', exclude: 'minutely' },
          timeout: 8000
        });
        forecast = oc.data; // contains hourly, daily arrays etc.
      } catch (ocErr) {
        // If One Call fails (maybe subscription requirement), we’ll ignore and continue with current weather
        console.warn('One Call fetch failed:', ocErr.response ? ocErr.response.status : ocErr.message);
      }
    }

    const weatherResult = {
      city: current.name,
      country: current.sys && current.sys.country,
      temp: current.main && current.main.temp,
      feels_like: current.main && current.main.feels_like,
      description: current.weather && current.weather[0] && current.weather[0].description,
      wind: current.wind && current.wind.speed,
      forecast // may be null if One Call failed or not used
    };

    res.render('index', { weather: weatherResult, error: null });
  } catch (err) {
    console.error('Fetch error:', err.message);
    // give user a friendly message but log details in server console
    res.render('index', { weather: null, error: 'Could not fetch weather. Check server console for details.' });
  }
});

app.listen(PORT, () => console.log(`Server running at http://localhost:${PORT}`));
