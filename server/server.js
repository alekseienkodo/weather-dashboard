const express = require('express');
const path = require('path');
const cities = require('./cities.json');

const app = express();

// Vue компілює шаблони в браузері, тому для них потрібен 'unsafe-eval'.
app.use((req, res, next) => {
    res.set('X-Content-Type-Options', 'nosniff');
    res.set('Content-Security-Policy', [
        "default-src 'self'",
        "script-src 'self' https://unpkg.com/vue@3.5.47/dist/vue.global.prod.js 'unsafe-eval'",
        "connect-src 'self' https://api.open-meteo.com",
        "object-src 'none'",
        "base-uri 'none'"
    ].join('; '));
    next();
});

// Роздача статичних файлів застосунку
app.use('/css', express.static(path.join(__dirname, '../css')));
app.use('/js', express.static(path.join(__dirname, '../js')));
app.use('/assets', express.static(path.join(__dirname, '../assets')));

app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, '../index.html'));
});
// Повертає список збережених міст
app.get('/api/cities', (req, res) => {
    res.json(cities);
});
// Повертає дані міста за ідентифікатором
app.get('/api/cities/:id', (req, res) => {
    const city = cities.find(city => String(city.id) === req.params.id);

    if (!city) {
        return res.status(404).json({ error: 'Місто не знайдено' });
    }

    res.json(city);
});

app.use('/api', (req, res) => {
    res.status(404).json({ error: 'Маршрут API не знайдено' });
});

app.use('/api', (error, req, res, next) => {
    if (res.headersSent) return next(error);

    console.error('Помилка API:', error);
    res.status(500).json({ error: 'Внутрішня помилка сервера' });
});

// Запуск локального сервера
app.listen(3000, 'localhost', () => {
    console.log('Сервер запущено на http://localhost:3000');
});
