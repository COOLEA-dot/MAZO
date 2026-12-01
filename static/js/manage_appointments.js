document.addEventListener("DOMContentLoaded", function () {

    // =====================================================
    // 1. ACTIVAR Y DESACTIVAR RESERVAS
    // =====================================================

    const enabled = document.getElementById("appointmentsEnabled");
    const status = document.getElementById("activationStatus");

    if (enabled && status) {

        enabled.addEventListener("change", function () {

            status.innerHTML = enabled.checked
                ? '<i class="fas fa-check-circle"></i> Las reservas están activadas.'
                : '<i class="fas fa-info-circle"></i> Las reservas están desactivadas.';

        });

    }


    // =====================================================
    // 2. ACTIVAR Y DESACTIVAR HORARIOS SEMANALES
    // =====================================================

    document.querySelectorAll(".day-enabled").forEach(function (checkbox) {

        const day = checkbox.dataset.day;
        const hours = document.getElementById("hours-" + day);

        if (hours) {
            hours.classList.toggle("disabled", !checkbox.checked);
        }

        checkbox.addEventListener("change", function () {

            if (hours) {
                hours.classList.toggle("disabled", !checkbox.checked);
            }

        });

    });


    // =====================================================
    // 3. CALENDARIO DE MAZO CITAS
    // =====================================================

    const calendar = document.getElementById("appointmentsCalendar");
    const monthYear = document.getElementById("calendarMonthYear");

    const previousMonth = document.getElementById("previousMonth");
    const nextMonth = document.getElementById("nextMonth");

    const dayType = document.getElementById("calendarDayType");
    const dayNote = document.getElementById("calendarDayNote");

    const selectedInfo = document.getElementById("calendarSelectedInfo");

    const markButton = document.getElementById("markCalendarDates");
    const removeButton = document.getElementById("removeCalendarDates");
    const clearButton = document.getElementById("clearCalendarSelection");


    // Comprobar que el calendario existe
    if (
        !calendar ||
        !monthYear ||
        !previousMonth ||
        !nextMonth ||
        !dayType ||
        !markButton ||
        !removeButton ||
        !clearButton
    ) {
        console.warn("No se han encontrado todos los elementos del calendario.");
        return;
    }


    // =====================================================
    // 4. VARIABLES DEL CALENDARIO
    // =====================================================

    const today = new Date();

    today.setHours(0, 0, 0, 0);

    let currentMonth = new Date(
        today.getFullYear(),
        today.getMonth(),
        1
    );

    // Fechas seleccionadas por el usuario
    let selectedDates = new Set();

    /*
        Estructura de los días especiales:

        {
            "2026-12-25": {
                reason_type: "holiday",
                note: "Navidad"
            }
        }

        También se pueden cargar inicialmente desde Flask
        mediante window.APPOINTMENT_DAYS_OFF.
    */

    let daysOff = {};

    const initialDaysOff = window.APPOINTMENT_DAYS_OFF || [];

    initialDaysOff.forEach(function (item) {

        if (item.date) {

            daysOff[item.date] = {
                reason_type: item.reason_type,
                note: item.note || ""
            };

        }

    });


    // =====================================================
    // 5. FUNCIONES AUXILIARES
    // =====================================================

    function formatDate(date) {

        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, "0");
        const day = String(date.getDate()).padStart(2, "0");

        return `${year}-${month}-${day}`;

    }


    function formatDateSpanish(dateString) {

        const parts = dateString.split("-");

        return `${parts[2]}/${parts[1]}/${parts[0]}`;

    }


    function isPastDate(dateString) {

        return dateString < formatDate(today);

    }


    function getReasonLabel(reason) {

        const labels = {
            holiday: "Festivo",
            vacation: "Vacaciones",
            unavailable: "No disponible"
        };

        return labels[reason] || "No disponible";

    }


    // =====================================================
    // 6. DIBUJAR CALENDARIO
    // =====================================================

    function renderCalendar() {

        calendar.innerHTML = "";

        const year = currentMonth.getFullYear();
        const month = currentMonth.getMonth();

        const monthName = currentMonth.toLocaleDateString("es-ES", {
            month: "long",
            year: "numeric"
        });

        monthYear.textContent =
            monthName.charAt(0).toUpperCase() + monthName.slice(1);


        // Primer día del mes
        const firstDay = new Date(year, month, 1);

        // Último día del mes
        const lastDay = new Date(year, month + 1, 0);

        // Adaptar la semana para que empiece en lunes
        let startingDay = firstDay.getDay();

        startingDay = startingDay === 0 ? 6 : startingDay - 1;


        // Espacios vacíos antes del primer día
        for (let i = 0; i < startingDay; i++) {

            const emptyCell = document.createElement("div");

            emptyCell.className = "calendar-day empty-day";

            calendar.appendChild(emptyCell);

        }


        // Generar los días del mes
        for (let day = 1; day <= lastDay.getDate(); day++) {

            const date = new Date(year, month, day);

            const dateString = formatDate(date);

            const dayElement = document.createElement("button");

            dayElement.type = "button";
            dayElement.className = "calendar-day";
            dayElement.textContent = day;

            dayElement.dataset.date = dateString;


            // Días anteriores a hoy
            if (isPastDate(dateString)) {

                dayElement.classList.add("past-day");
                dayElement.disabled = true;

            }


            // Día actual
            if (dateString === formatDate(today)) {

                dayElement.classList.add("today");

            }


            // Día seleccionado
            if (selectedDates.has(dateString)) {

                dayElement.classList.add("selected-day");

            }


            // Comprobar si es un día especial
            if (daysOff[dateString]) {

                const reason = daysOff[dateString].reason_type;

                if (reason === "holiday") {

                    dayElement.classList.add("holiday-day");

                } else if (reason === "vacation") {

                    dayElement.classList.add("vacation-day");

                } else {

                    dayElement.classList.add("unavailable-day");

                }

                const note = daysOff[dateString].note;

                dayElement.title =
                    getReasonLabel(reason) +
                    (note ? " — " + note : "");

            }


            // Seleccionar o deseleccionar día
            dayElement.addEventListener("click", function () {

                if (selectedDates.has(dateString)) {

                    selectedDates.delete(dateString);

                } else {

                    selectedDates.add(dateString);

                }

                renderCalendar();
                updateSelectedInfo();

            });


            calendar.appendChild(dayElement);

        }


        updateSelectedInfo();

    }


    // =====================================================
    // 7. INFORMACIÓN DE LOS DÍAS SELECCIONADOS
    // =====================================================

    function updateSelectedInfo() {

        const total = selectedDates.size;

        if (selectedInfo) {

            if (total === 0) {

                selectedInfo.textContent =
                    "Selecciona uno o varios días del calendario.";

            } else {

                selectedInfo.textContent =
                    total === 1
                        ? "Has seleccionado 1 día."
                        : `Has seleccionado ${total} días.`;

            }

        }

        markButton.disabled = total === 0;
        removeButton.disabled = total === 0;

    }


    // =====================================================
    // 8. NAVEGACIÓN ENTRE MESES
    // =====================================================

    previousMonth.addEventListener("click", function () {

        currentMonth.setMonth(currentMonth.getMonth() - 1);

        renderCalendar();

    });


    nextMonth.addEventListener("click", function () {

        currentMonth.setMonth(currentMonth.getMonth() + 1);

        renderCalendar();

    });


    // =====================================================
    // 9. MARCAR DÍAS COMO FESTIVOS, VACACIONES, ETC.
    // =====================================================

    markButton.addEventListener("click", function () {

        if (selectedDates.size === 0) {

            alert("Selecciona al menos un día.");
            return;

        }

        const selectedType = dayType.value;

        const note = dayNote
            ? dayNote.value.trim()
            : "";


        const validTypes = [
            "holiday",
            "vacation",
            "unavailable"
        ];

        if (!validTypes.includes(selectedType)) {

            alert("Selecciona un tipo de día válido.");
            return;

        }


        // Guardar las fechas seleccionadas
        selectedDates.forEach(function (dateString) {

            daysOff[dateString] = {
                reason_type: selectedType,
                note: note
            };

        });


        selectedDates.clear();

        if (dayNote) {
            dayNote.value = "";
        }

        renderCalendar();

        alert("Las fechas se han marcado correctamente.");

    });


    // =====================================================
    // 10. ELIMINAR MARCAS Y RECUPERAR HORARIO HABITUAL
    // =====================================================

    removeButton.addEventListener("click", function () {

        if (selectedDates.size === 0) {

            alert("Selecciona los días que quieres reactivar.");
            return;

        }

        const datesToRemove = Array.from(selectedDates);

        let removed = 0;

        datesToRemove.forEach(function (dateString) {

            if (daysOff[dateString]) {

                delete daysOff[dateString];

                removed++;

            }

        });


        selectedDates.clear();

        renderCalendar();

        alert(
            removed > 0
                ? "Las fechas seleccionadas han recuperado su horario habitual."
                : "No había fechas especiales en la selección."
        );

    });


    // =====================================================
    // 11. LIMPIAR SELECCIÓN
    // =====================================================

    clearButton.addEventListener("click", function () {

        selectedDates.clear();

        renderCalendar();

    });


    // =====================================================
    // 12. INICIALIZAR CALENDARIO
    // =====================================================

    renderCalendar();

});