document.addEventListener("DOMContentLoaded", function () {

    const calendar = document.getElementById("bookingCalendar");
    const monthYear = document.getElementById("calendarMonthYear");
    const previousButton = document.getElementById("previousMonth");
    const nextButton = document.getElementById("nextMonth");

    if (!calendar || !monthYear) return;

    const today = new Date();

    let currentMonth = new Date(
        today.getFullYear(),
        today.getMonth(),
        1
    );

    let selectedDate = null;

    const monthNames = [
        "Enero", "Febrero", "Marzo", "Abril",
        "Mayo", "Junio", "Julio", "Agosto",
        "Septiembre", "Octubre", "Noviembre", "Diciembre"
    ];

    function renderCalendar() {

        calendar.innerHTML = "";

        const year = currentMonth.getFullYear();
        const month = currentMonth.getMonth();

        monthYear.textContent =
            `${monthNames[month]} ${year}`;

        const firstDay = new Date(year, month, 1);

        // Ajustar para que la semana empiece en lunes.
        let startingDay = (firstDay.getDay() + 6) % 7;

        const daysInMonth = new Date(
            year,
            month + 1,
            0
        ).getDate();

        // Espacios anteriores al primer día.
        for (let i = 0; i < startingDay; i++) {

            const empty = document.createElement("div");

            empty.className = "calendar-day empty";

            calendar.appendChild(empty);
        }

        // Generar los días del mes.
        for (let day = 1; day <= daysInMonth; day++) {

            const button = document.createElement("button");

            button.type = "button";
            button.textContent = day;
            button.className = "calendar-day unavailable";

            const date = new Date(year, month, day);

            const isPast =
                date < new Date(
                    today.getFullYear(),
                    today.getMonth(),
                    today.getDate()
                );

            if (isPast) {
                button.disabled = true;
            }

            if (
                selectedDate &&
                selectedDate.getFullYear() === year &&
                selectedDate.getMonth() === month &&
                selectedDate.getDate() === day
            ) {
                button.classList.add("selected");
            }

            calendar.appendChild(button);
        }
    }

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
            renderCalendar();
        }
    });

    nextButton.addEventListener("click", function () {

        currentMonth = new Date(
            currentMonth.getFullYear(),
            currentMonth.getMonth() + 1,
            1
        );

        renderCalendar();
    });

    renderCalendar();

});