console.log('script.js підключено')
const WEATHER_API_URL = 'https://api.open-meteo.com/v1/forecast?' +
    'latitude=50.45&longitude=30.52&current=temperature_2m,weather_code&timezone=auto';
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
const forecast = [
    { day: 'Понеділок', tempC: 10, description: 'Дощ' },
    { day: 'Вівторок', tempC: 13, description: 'Хмарно' },
    { day: 'Середа', tempC: 7, description: 'Злива' },
    { day: 'Четвер', tempC: 12, description: 'Ясно' },
    { day: "П'ятниця", tempC: 19, description: 'Хмарно' },
    { day: 'Субота', tempC: 23, description: 'Хмарно' },
    { day: 'Неділя', tempC: 27, description: 'Ясно' },
];
const listContainer = document.querySelector('#forecast');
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

printForecast(forecast);
// Створює картки прогнозу й додає їх до сітки.
function renderForecast(days, cardsContainer) {
    cardsContainer.replaceChildren();

    for (const entry of days) {
        const card = document.createElement('article');

        const title = document.createElement('h3');
        title.textContent = entry.day;

        const details = document.createElement('p');
        const temperature = document.createElement('strong');
        const sign = entry.tempC > 0 ? '+' : '';
        temperature.textContent = `${sign}${entry.tempC} °C`;

        details.append(temperature, document.createElement('br'), entry.description);
        card.append(title, details);

        card.dataset.tempC = entry.tempC;
        card.classList.add('card');
        temperature.classList.add('temperature');

        if (entry.tempC < 0) {
            card.classList.add('cold');
        } else if (entry.tempC < 20) {
            card.classList.add('mild');
        } else {
            card.classList.add('warm');
        }
        cardsContainer.append(card);
    }
}
// Відображає тижневий прогноз та обчислює середню температуру.
function renderWeeklyForecast(days) {
    renderForecast(days, listContainer.querySelector('.cards'));
    const avgTempElement = document.querySelector('#avg-temp');
    let totalTemp = 0;

    for (const entry of days) {
        totalTemp += entry.tempC;
    }

    const averageTemp = totalTemp / days.length;
    avgTempElement.textContent =
        `Середня температура за тиждень: ${averageTemp.toFixed(1).replace('.', ',')} °C`;
}

renderWeeklyForecast(forecast);

const form = document.querySelector('#forecast-form');
const tempInput = form.elements.namedItem('tempC');
// Перевіряє діапазон температури під час введення.
tempInput.addEventListener('input', () => {
    const tempC = tempInput.valueAsNumber;

    if (tempC < -50 || tempC > 50) {
        tempInput.setCustomValidity('Температура поза реалістичним діапазоном');
    } else {
        tempInput.setCustomValidity('');
    }
});
// Додає запис до прогнозу без перезавантаження сторінки.
form.addEventListener('submit', event => {
    event.preventDefault();

    const day = form.elements.namedItem('day').value.trim();
    const tempC = Number(form.elements.namedItem('tempC').value);
    const description = form.elements.namedItem('description').value.trim();

    forecast.push({ day, tempC, description });
    renderWeeklyForecast(forecast);
    form.reset();
});

const warmestDayButton = document.querySelector('#warmest-day-button');
const warmestDayResult = document.querySelector('#warmest-day-result');
// Знаходить і показує найтепліший день.
warmestDayButton.addEventListener('click', () => {
    let warmestDay = forecast[0];

    for (const entry of forecast) {
        if (entry.tempC > warmestDay.tempC) {
            warmestDay = entry;
        }
    }

    warmestDayResult.textContent = `Найтепліший день — ${warmestDay.day}`;
});
// Завантажує поточну погоду з API Open-Meteo (https://open-meteo.com/).
async function loadWeather() {
    const loadingElement = document.querySelector('#weather-loading');
    const errorElement = document.querySelector('#weather-error');
    const refreshButton = document.querySelector('#weather-refresh');

    loadingElement.hidden = false;
    errorElement.hidden = true;
    refreshButton.disabled = true;
    try {
        const response = await fetch(WEATHER_API_URL);
        if (!response.ok) {
            throw new Error(`Open-Meteo відповів зі статусом ${response.status}`);
        }

        const data = await response.json();
        const current = data.current;
        const currentWeather = {
            day: `Станом на ${current.time.replace('T', ' ')}`,
            tempC: current.temperature_2m,
            description: weatherDescriptions[current.weather_code] ?? 'Невідомі погодні умови',
        };

        renderForecast([currentWeather], document.querySelector('#current-weather'));
    } catch (error) {
        errorElement.hidden = false;
        console.error('Помилка запиту до Open-Meteo:', error);
    } finally {
        loadingElement.hidden = true;
        refreshButton.disabled = false;
    }
}
// Повторно завантажує погоду після натискання кнопки.
document.querySelector('#weather-refresh')
    .addEventListener('click', loadWeather);

loadWeather();