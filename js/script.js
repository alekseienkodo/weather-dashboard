// Обрано Vue 3 через простоту інтеграції в наявний HTML та зручну реактивність даних.
console.log('script.js підключено')
// Завантажує початковий список міст із локального сервера.
async function loadDefaultCities() {
    const response = await fetch('/api/cities');

    if (!response.ok) {
        throw new Error(`Статус відповіді: ${response.status}`);
    }

    const data = await response.json();

    return data.map(city => ({
        ...city,
        temperature: null,
        weatherCode: null,
        time: null
    }));
}
let cities = [];
let activeCity = null;
let weatherRequestId = 0;
const app = document.querySelector('#app');
const weatherView = app.querySelector('.current-layout');
const forecastView = app.querySelector('#forecast');
const citiesView = app.querySelector('#saved-cities');
const weatherCards = weatherView.querySelector('#current-weather');
const cityListCards = citiesView.querySelector('#city-list');
const weatherCanvas = document.querySelector('#weather-canvas');
const weatherContext = weatherCanvas.getContext('2d');
const DB_NAME = 'WeatherDB';
const DB_VERSION = 1;
const STORE_NAME = 'cities';
// Маршрути застосунку та функції відображення сторінок.
const routes = [
    { path: '/', view: () => renderHome() },
    { path: '/cities', view: () => renderCityList() },
    { path: '/cities/:id', view: ({ id }) => renderCityDetails(id) }
];

function matchRoute(path) {
    const pathParts = path.split('/').filter(Boolean);

    for (const route of routes) {
        const routeParts = route.path.split('/').filter(Boolean);
        if (routeParts.length !== pathParts.length) continue;

        const params = {};
        const matches = routeParts.every((part, index) => {
            if (part.startsWith(':')) {
                params[part.slice(1)] = pathParts[index];
                return true;
            }

            return part === pathParts[index];
        });

        if (matches) return { view: route.view, params };
    }

    return null;
}

function loadFromLocalStorage() {
    try {
        const raw = localStorage.getItem('cities');
        return raw ? JSON.parse(raw) : null;
    } catch (error) {
        console.error('Пошкоджені дані в localStorage:', error);
        return null;
    }
}
// Відкриває базу даних і створює сховище за потреби.
function openDB() {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open(DB_NAME, DB_VERSION);

        request.onupgradeneeded = event => {
            const db = event.target.result;

            if (!db.objectStoreNames.contains(STORE_NAME)) {
                db.createObjectStore(STORE_NAME, { keyPath: 'id' });
            }
        };

        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
}
// Записує місто до сховища.
async function addItem(item) {
    const db = await openDB();

    return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).put(item);

        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);
    }).finally(() => db.close());
}
// Оновлює запис міста за його ідентифікатором.
function updateItem(item) {
    return addItem(item);
}
// Зчитує всі збережені міста.
async function getAllItems() {
    const db = await openDB();

    return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const request = tx.objectStore(STORE_NAME).getAll();

        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    }).finally(() => db.close());
}
// Видаляє місто за його ідентифікатором.
async function deleteItem(id) {
    const db = await openDB();

    return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).delete(id);

        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);
    }).finally(() => db.close());
}
// Заповнює IndexedDB даними з localStorage або локального сервера.
async function migrateData() {
    if (localStorage.getItem('citiesMigrated') === 'true') {
        return;
    }

    const storedItems = await getAllItems();

    if (storedItems.length === 0) {
        const localItems = loadFromLocalStorage() ?? await loadDefaultCities();

        for (const item of localItems) {
            await addItem(item);
        }
    }

    localStorage.setItem('citiesMigrated', 'true');
}

const WEATHER_API_URL =
    'https://api.open-meteo.com/v1/forecast';
const WEATHER_TIMEOUT_SECONDS = 10;
const weatherDescriptions = {
    0: 'Ясно',
    1: 'Переважно ясно',
    2: 'Мінлива хмарність',
    3: 'Хмарно',
    45: 'Туман',
    48: 'Туман з памороззю',
    51: 'Слабка мряка',
    53: 'Помірна мряка',
    55: 'Сильна мряка',
    56: 'Слабка крижана мряка',
    57: 'Сильна крижана мряка',
    61: 'Слабкий дощ',
    63: 'Помірний дощ',
    65: 'Сильний дощ',
    66: 'Слабкий крижаний дощ',
    67: 'Сильний крижаний дощ',
    71: 'Слабкий сніг',
    73: 'Помірний сніг',
    75: 'Сильний сніг',
    77: 'Снігові зерна',
    80: 'Слабка злива',
    81: 'Помірна злива',
    82: 'Сильна злива',
    85: 'Слабкий сніговий заряд',
    86: 'Сильний сніговий заряд',
    95: 'Гроза',
    96: 'Гроза з дрібним градом',
    97: 'Сильна гроза',
    99: 'Гроза із сильним градом',
};
const WeatherCard = {
    props: ['day', 'tempC', 'description'],
    data() {
        return {
            showFahrenheit: false
        };
    },
    computed: {
        tempF() {
            return (this.tempC * 9 / 5 + 32).toFixed(1);
        },
        temperatureClass() {
            if (this.tempC < 0) return 'cold';
            if (this.tempC < 20) return 'mild';
            return 'warm';
        }
    },
    template: `
        <article class="card" :class="temperatureClass"
                 @click="showFahrenheit = !showFahrenheit">
            <h3>{{ day }}</h3>
            <p>
                <strong class="temperature">
                    {{ tempC > 0 ? '+' : '' }}{{ tempC }} °C
                    <span v-if="showFahrenheit">({{ tempF }} °F)</span>
                </strong>
                <br>
                {{ description }}
            </p>
        </article>
    `
};

// Перетворює градуси Цельсія на градуси Фаренгейта.
const toFahrenheit = c => c * 9 / 5 + 32;
// Виводить прогноз у консоль і позначає морозні дні.
function printForecast(days) {
    for (const entry of days) {
        const tempF = toFahrenheit(entry.tempC).toFixed(1);
        let message = `${entry.day} — ${entry.tempC} °C (${tempF} °F)`;

        if (entry.tempC < 0) {
            message += ' — морозно';
        }

        console.log(message);
    }
}
// Малює іконку за кодом погоди відкритого міста.
function drawWeatherIcon(timestamp = 0) {
    const seconds = timestamp / 1000;
    const city = Number.isInteger(activeCity?.weatherCode) ? activeCity : null;
    const ctx = weatherContext;

    ctx.clearRect(0, 0, weatherCanvas.width, weatherCanvas.height);
    weatherCanvas.title = city?.name ?? '';

    if (!city) {
        return;
    }

    const code = city.weatherCode;

    if (code === 0 || code === 1) {
        ctx.fillStyle = '#f5b942';
        ctx.beginPath();
        ctx.arc(48, 48, 20, 0, 2 * Math.PI);
        ctx.fill();
        ctx.strokeStyle = '#f5b942';
        ctx.lineWidth = 3;
        ctx.beginPath();

        for (let ray = 0; ray < 8; ray++) {
            const angle = seconds + ray * Math.PI / 4;
            const x = Math.cos(angle);
            const y = Math.sin(angle);

            ctx.moveTo(48 + x * 25, 48 + y * 25);
            ctx.lineTo(48 + x * 33, 48 + y * 33);
        }

        ctx.stroke();
        return;
    }
    
    const offsetX = Math.sin(seconds * 2) * 6;
    ctx.fillStyle = '#94a3b8';
    ctx.beginPath();
    ctx.arc(30 + offsetX, 46, 12, 0, 2 * Math.PI);
    ctx.arc(47 + offsetX, 38, 17, 0, 2 * Math.PI);
    ctx.arc(65 + offsetX, 46, 12, 0, 2 * Math.PI);
    ctx.fill();

    const rainCodes = [51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82];

    if (rainCodes.includes(code)) {
        ctx.fillStyle = '#3b82f6';

        for (const x of [33, 48, 63]) {
            const y = 60 + (seconds * 35 + x) % 24;
            ctx.fillRect(x + offsetX, y, 3, 10);
        }
    }
}
let weatherFrameId = null;
let weatherCanvasVisible = false;

// Запускає один цикл перемальовування іконки погоди.
function startWeatherAnimation() {
    if (weatherFrameId !== null) {
        return;
    }

    function animate(timestamp) {
        drawWeatherIcon(timestamp);
        weatherFrameId = requestAnimationFrame(animate);
    }

    weatherFrameId = requestAnimationFrame(animate);
}
// Керує анімацією залежно від видимості холста й наявності даних.
function updateWeatherAnimation() {
    const hasWeather = Number.isInteger(activeCity?.weatherCode);

    if (weatherCanvas.isConnected && weatherCanvasVisible && hasWeather) {
        startWeatherAnimation();
        return;
    }

    if (weatherFrameId !== null) {
        cancelAnimationFrame(weatherFrameId);
        weatherFrameId = null;
    }

    if (!hasWeather) {
        drawWeatherIcon();
    }
}
// Створює картки прогнозу й додає їх до сітки.
function renderCities(
    items = cities,
    container = document.querySelector('#current-weather'),
    showDeleteButton = true
) {
    container.replaceChildren();

    for (const city of items) {
        const card = document.createElement('article');
        card.classList.add('card');

        const title = document.createElement('h3');
        title.textContent = city.name;

        const details = document.createElement('p');

        if (city.temperature !== null) {
            const temperature = document.createElement('strong');
            temperature.classList.add('temperature');
            temperature.textContent = `${city.temperature} °C`;

            card.classList.add(city.temperature < 0
                ? 'cold' : city.temperature < 20 ? 'mild' : 'warm');

            details.append(
                temperature,
                document.createElement('br'),
                weatherDescriptions[city.weatherCode] ?? 'Невідомі погодні умови',
                document.createElement('br'),
                city.time.replace('T', ' ')
            );
        } else {
            details.textContent = 'Дані про погоду відсутні';
        }

        card.append(title, details);

        if (showDeleteButton) {
            const cityLink = document.createElement('a');
            cityLink.href = `#/cities/${city.id}`;
            cityLink.dataset.link = '';
            cityLink.textContent = city.name;
            title.replaceChildren(cityLink);

            const button = document.createElement('button');
            button.textContent = 'Видалити';

            button.addEventListener('click', async () => {
                await deleteItem(city.id);
                await refreshCities();
            });

            card.append(button);
        }

        container.append(card);
    }
}

function renderHome() {
    const lastCityId = localStorage.getItem('lastCityId');
    const city = cities.find(item => String(item.id) === lastCityId) ?? cities[0];

    renderWeatherPage(city);
    app.append(forecastView);
}

function renderWeatherPage(city) {
    activeCity = city ?? null;
    app.replaceChildren(weatherView);
    renderCities(city ? [city] : [], weatherCards, false);
    updateWeatherAnimation();
    loadWeather();
}

function renderCityList() {
    activeCity = null;
    app.replaceChildren(citiesView);
    renderCities(cities, cityListCards);
    updateWeatherAnimation();
}

function renderCityDetails(id) {
    const city = cities.find(item => String(item.id) === id);

    if (!city) {
        renderWeatherPage(null);
        weatherCards.textContent = 'Місто не знайдено';
        return;
    }

    localStorage.setItem('lastCityId', String(city.id));
    renderWeatherPage(city);
}

async function refreshCities() {
    cities = await getAllItems();

    if (citiesView.isConnected) {
        renderCities(cities, cityListCards);
    }
}

Vue.createApp({
    components: { WeatherCard },

    data() {
        return {
            forecast: [
                { id: 1, day: 'Понеділок', tempC: 10, description: 'Дощ' },
                { id: 2, day: 'Вівторок', tempC: 13, description: 'Хмарно' },
                { id: 3, day: 'Середа', tempC: 7, description: 'Злива' },
                { id: 4, day: 'Четвер', tempC: 12, description: 'Ясно' },
                { id: 5, day: "П'ятниця", tempC: 19, description: 'Хмарно' },
                { id: 6, day: 'Субота', tempC: 23, description: 'Хмарно' },
                { id: 7, day: 'Неділя', tempC: 27, description: 'Ясно' },
            ],
            nextId: 8,
            warmestDayResult: ''
        };
    },

    computed: {
        averageTemp() {
            let totalTemp = 0;

            for (const entry of this.forecast) {
                totalTemp += entry.tempC;
            }

            return (totalTemp / this.forecast.length)
                .toFixed(1).replace('.', ',');
        }
    },

    methods: {
        validateTemperature(event) {
            const input = event.target;
            const tempC = input.valueAsNumber;

            input.setCustomValidity(tempC < -50 || tempC > 50
                ? 'Температура поза реалістичним діапазоном'
                : '');
        },

        addForecast(event) {
            const form = event.target;

            this.forecast.push({
                id: this.nextId++,
                day: form.elements.namedItem('day').value.trim(),
                tempC: Number(form.elements.namedItem('tempC').value),
                description: form.elements.namedItem('description').value.trim()
            });

            form.reset();
        },

        findWarmestDay() {
            let warmestDay = this.forecast[0];

            for (const entry of this.forecast) {
                if (entry.tempC > warmestDay.tempC) {
                    warmestDay = entry;
                }
            }

            this.warmestDayResult = `Найтепліший день — ${warmestDay.day}`;
        }
    },

    mounted() {
        printForecast(this.forecast);
    }
}).mount('#forecast');
// Завантажує поточну погоду з API Open-Meteo (https://open-meteo.com/).
async function loadWeather() {
    const city = activeCity;
    const requestId = ++weatherRequestId;
    const loadingElement = weatherView.querySelector('#weather-loading');
    const errorElement = weatherView.querySelector('#weather-error');
    const refreshButton = weatherView.querySelector('#weather-refresh');

    loadingElement.hidden = !city;
    errorElement.hidden = true;
    refreshButton.disabled = true;

    if (!city) return;

    const isCurrentRequest = () =>
        requestId === weatherRequestId && weatherView.isConnected;

    const signal = AbortSignal.timeout(WEATHER_TIMEOUT_SECONDS * 1000);
    try {
        const url = `${WEATHER_API_URL}?latitude=${city.lat}` +
            `&longitude=${city.lon}` +
            '&current=temperature_2m,weather_code&timezone=auto';

        const response = await fetch(url, { signal });
        if (!response.ok) {
            throw new Error(`Статус відповіді: ${response.status}`);
        }

        const data = await response.json();
        if (!isCurrentRequest()) return;

        const updatedCity = {
            ...city,
            temperature: data.current.temperature_2m,
            weatherCode: data.current.weather_code,
            time: data.current.time
        };

        await updateItem(updatedCity);
        Object.assign(city, updatedCity);

        if (isCurrentRequest()) {
            renderCities([city], weatherCards, false);
            updateWeatherAnimation();
        }
    } catch (error) {
        if (isCurrentRequest()) {
            errorElement.textContent = signal.aborted
                ? `Час очікування вичерпано (${WEATHER_TIMEOUT_SECONDS} с). Спробуйте ще раз.`
                : 'Не вдалося отримати прогноз погоди';
            errorElement.hidden = false;
            console.error('Помилка запиту до Open-Meteo:', error);
        }
    } finally {
        if (isCurrentRequest()) {
            loadingElement.hidden = true;
            refreshButton.disabled = false;
        }
    }
}
// Повторно завантажує погоду після натискання кнопки.
document.querySelector('#weather-refresh')
    .addEventListener('click', loadWeather);

document.querySelector('#city-form')
    .addEventListener('submit', async event => {
        event.preventDefault();

        await addItem({
            id: Math.max(0, ...cities.map(city => city.id)) + 1,
            name: document.querySelector('#city-name').value.trim(),
            lat: document.querySelector('#city-lat').valueAsNumber,
            lon: document.querySelector('#city-lon').valueAsNumber,
            temperature: null,
            weatherCode: null,
            time: null
        });

        event.target.reset();
        await refreshCities();
    });

document.addEventListener('click', event => {
    const link = event.target.closest('a[data-link]');
    if (!link) return;

    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) {
        return;
    }

    event.preventDefault();
    location.hash = link.hash;
});

function renderNotFound() {
    activeCity = null;
    app.innerHTML = `
        <section>
            <h2>Сторінку не знайдено</h2>
            <a href="#/" data-link>На головну</a>
        </section>
    `;
    updateWeatherAnimation();
}

function renderRoute() {
    const path = location.hash.slice(1) || '/';
    const route = matchRoute(path);

    if (!route) {
        renderNotFound();
        return;
    }

    route.view(route.params);
}

async function initializeCities() {
    try {
        await migrateData();
        await refreshCities();
    } catch (error) {
        document.querySelector('#db-error').hidden = false;
        console.error('Помилка ініціалізації IndexedDB:', error);
        return;
    }

    window.addEventListener('hashchange', renderRoute);
    renderRoute();
}

const weatherCanvasObserver = new IntersectionObserver(([entry]) => {
    weatherCanvasVisible = entry.isIntersecting;
    updateWeatherAnimation();
});

weatherCanvasObserver.observe(weatherCanvas);
initializeCities();