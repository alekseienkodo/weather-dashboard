const express = require('express');
const path = require('path');
const cities = require('./cities.json');

const app = express();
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
// Запуск локального сервера
app.listen(3000, 'localhost', () => {
    console.log('Сервер запущено на http://localhost:3000');
});