// Обрано Vue 3 через простоту інтеграції в наявний HTML та зручну реактивність даних.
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