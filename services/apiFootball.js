const axios = require('axios');
require('dotenv').config();

// Centralized Axios instance for API-Football
const api = axios.create({
  baseURL: 'https://v3.football.api-sports.io',
  headers: {
    'x-apisports-key': process.env.API_FOOTBALL_KEY
  }
});

module.exports = api;
