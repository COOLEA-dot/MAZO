document.addEventListener("DOMContentLoaded", function () {

    const calendar = document.getElementById("bookingCalendar");
    const monthYear = document.getElementById("calendarMonthYear");
    const previousButton = document.getElementById("previousMonth");
    const nextButton = document.getElementById("nextMonth");
    const availableHours = document.getElementById("availableHours");
    const selectedDateMessage = document.getElementById("selectedDateMessage");

    const bookingContainer = document.querySelector(".booking-container");

    if (!calendar || !monthYear || !bookingContainer) {
        console.error("No se han encontrado los elementos necesarios del calendario.");
        return;
    }

    // Obtener el nombre del profesional desde el HTML
    const professionalUsername = bookingContainer.dataset.professionalUsername;

    if (!professionalUsername) {
        console.error("No se ha encontrado el nombre del profesional.");

        calendar.innerHTML = `
            <div class="hours-placeholder">
                <p>No se ha podido identificar al profesional.</p>
            </div>
        `;

        return;
    }

    const today = new Date();

    today.setHours(0, 0, 0, 0);

    let currentMonth = new Date(
        today.getFullYear(),
        today.getMonth(),
        1
    );

    let selectedDate = null;
    let availability = {};

    const monthNames = [
        "Enero", "Febrero", "Marzo", "Abril",
        "Mayo", "Junio", "Julio", "Agosto",
        "Septiembre", "Octubre", "Noviembre", "Diciembre"
    ];

    const monthFormatter = new Intl.DateTimeFormat("es-ES", {
        weekday: "long",
        day: "numeric",
        month: "long"
    });

    function dateKey(year, month, day) {

        return [
            year,
            String(month + 1).padStart(2, "0"),
            String(day).padStart(2, "0")
        ].join("-");

    }

    async function loadAvailability() {

        const year = currentMonth.getFullYear();

        const month = String(
            currentMonth.getMonth() + 1
        ).padStart(2, "0");

        calendar.innerHTML = `
            <div class="hours-placeholder">
                <p>Consultando disponibilidad...</p>
            </div>
        `;

        try {

            const response = await fetch(
                `/api/appointments/availability/${encodeURIComponent(professionalUsername)}?month=${year}-${month}`
            );

            const data = await response.json();

            if (!response.ok || !data.success) {

                throw new Error(
                    data.message || "No se pudo consultar la disponibilidad."
                );

            }

            availability = data.availability || {};

            renderCalendar();

            if (selectedDate) {

                if (
                    availability[selectedDate] &&
                    availability[selectedDate].length > 0
                ) {

                    showHours(selectedDate);

                } else {

                    selectedDate = null;
                    showPlaceholder();

                }

            }

        } catch (error) {

            console.error("Error cargando disponibilidad:", error);

            calendar.innerHTML = `
                <div class="hours-placeholder">
                    <p>No se pudo cargar el calendario.</p>
                    <p>Inténtalo de nuevo más tarde.</p>
                </div>
            `;

        }

    }

    function renderCalendar() {

        calendar.innerHTML = "";

        const year = currentMonth.getFullYear();
        const month = currentMonth.getMonth();

        monthYear.textContent = `${monthNames[month]} ${year}`;

        const firstDay = new Date(year, month, 1);

        const startingDay = (firstDay.getDay() + 6) % 7;

        const daysInMonth = new Date(
            year,
            month + 1,
            0
        ).getDate();

        // Espacios anteriores al primer día del mes
        for (let i = 0; i < startingDay; i++) {

            const empty = document.createElement("div");

            empty.className = "calendar-day empty";

            calendar.appendChild(empty);

        }

        // Generar los días del mes
        for (let day = 1; day <= daysInMonth; day++) {

            const key = dateKey(year, month, day);

            const slots = availability[key] || [];

            const button = document.createElement("button");

            button.type = "button";
            button.textContent = day;
            button.className = "calendar-day";

            const currentDate = new Date(year, month, day);

            currentDate.setHours(0, 0, 0, 0);

            const isPastDate = currentDate < today;

            const isAvailable = slots.length > 0 && !isPastDate;

            if (isAvailable) {

                button.classList.add("available");

                button.addEventListener("click", function () {

                    selectedDate = key;

                    renderCalendar();

                    showHours(key);

                });

            } else {

                button.classList.add("unavailable");

                button.disabled = true;

            }

            if (selectedDate === key) {

                button.classList.add("selected");

            }

            calendar.appendChild(button);

        }

    }

    function showPlaceholder() {

        if (selectedDateMessage) {

            selectedDateMessage.textContent =
                "Selecciona un día disponible en el calendario.";

        }

        availableHours.innerHTML = `
            <div class="hours-placeholder">
                <i class="far fa-calendar-check"></i>
                <h4>Elige una fecha</h4>
                <p>Aquí aparecerán las horas que puedes reservar.</p>
            </div>
        `;

    }

    function showHours(key) {

        const slots = availability[key] || [];

        const parts = key.split("-").map(Number);

        const date = new Date(
            parts[0],
            parts[1] - 1,
            parts[2]
        );

        selectedDateMessage.textContent =
            monthFormatter.format(date);

        availableHours.innerHTML = "";

        if (slots.length === 0) {

            availableHours.innerHTML = `
                <div class="hours-placeholder">
                    <h4>No hay horas disponibles</h4>
                    <p>Selecciona otro día.</p>
                </div>
            `;

            return;

        }

        slots.forEach(function (hour) {

            const button = document.createElement("button");

            button.type = "button";
            button.className = "hour-button";
            button.textContent = hour;

            button.addEventListener("click", function () {

                document.querySelectorAll(".hour-button").forEach(
                    item => item.classList.remove("selected")
                );

                button.classList.add("selected");

                console.log("Fecha seleccionada:", key);
                console.log("Hora seleccionada:", hour);

            });

            availableHours.appendChild(button);

        });

    }

    // Mes anterior
    if (previousButton) {

        previousButton.addEventListener("click", function () {

            const previous = new Date(
                currentMonth.getFullYear(),
                currentMonth.getMonth() - 1,
                1
            );

            const firstAllowedMonth = new Date(
                today.getFullYear(),
                today.getMonth(),
                1
            );

            if (previous >= firstAllowedMonth) {

                currentMonth = previous;

                selectedDate = null;

                showPlaceholder();

                loadAvailability();

            }

        });

    }

    // Mes siguiente
    if (nextButton) {

        nextButton.addEventListener("click", function () {

            currentMonth = new Date(
                currentMonth.getFullYear(),
                currentMonth.getMonth() + 1,
                1
            );

            selectedDate = null;

            showPlaceholder();

            loadAvailability();

        });

    }

    showPlaceholder();

    loadAvailability();

});