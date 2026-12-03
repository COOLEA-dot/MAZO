document.addEventListener("DOMContentLoaded", function () {

    // =====================================================
    // 1. ELEMENTOS DE LA INTERFAZ
    // =====================================================

    const enabled = document.getElementById("appointmentsEnabled");
    const status = document.getElementById("activationStatus");

    const duration = document.getElementById("appointmentDuration");
    const bookingMode = document.getElementById("bookingMode");
    const advanceBooking = document.getElementById("advanceBooking");
    const bookingPeriod = document.getElementById("bookingPeriod");

    const calendar = document.getElementById("appointmentsCalendar");
    const monthYear = document.getElementById("calendarMonthYear");

    const previousMonth = document.getElementById("previousMonth");
    const nextMonth = document.getElementById("nextMonth");

    const selectedInfo = document.getElementById("calendarSelectedInfo");
    const legendOptions = document.querySelectorAll(".legend-option");

    const saveButton = document.getElementById("saveAppointmentSettings");

    const API_URL = "/api/appointments/settings";

    const DAYS = [
        "monday",
        "tuesday",
        "wednesday",
        "thursday",
        "friday",
        "saturday",
        "sunday"
    ];

    let daysOff = {};
    let selectedType = "normal";
    let isSaving = false;

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    let currentMonth = new Date(
        today.getFullYear(),
        today.getMonth(),
        1
    );


    // =====================================================
    // 2. CSRF TOKEN
    // =====================================================

    function getCSRFToken() {

        const meta = document.querySelector(
            'meta[name="csrf-token"]'
        );

        if (meta) {
            return meta.getAttribute("content");
        }

        const input = document.querySelector(
            'input[name="csrf_token"]'
        );

        if (input) {
            return input.value;
        }

        return null;
    }


    // =====================================================
    // 3. FUNCIONES AUXILIARES
    // =====================================================

    function formatDate(date) {

        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, "0");
        const day = String(date.getDate()).padStart(2, "0");

        return `${year}-${month}-${day}`;
    }


    function isPastDate(dateString) {
        return dateString < formatDate(today);
    }


    function getReasonLabel(type) {

        const labels = {
            normal: "Horario normal",
            holiday: "Festivo",
            vacation: "Vacaciones",
            unavailable: "No disponible"
        };

        return labels[type] || "Horario normal";
    }


    function showMessage(message, type = "info") {

        if (type === "success") {
            alert("✅ " + message);
        } else {
            alert("⚠️ " + message);
        }
    }


    async function apiRequest(url, options = {}) {

        const headers = {
            ...(options.headers || {})
        };

        const token = getCSRFToken();

        if (token) {
            headers["X-CSRFToken"] = token;
        }

        const response = await fetch(url, {
            ...options,
            headers: headers,
            credentials: "same-origin"
        });

        const result = await response.json();

        if (!response.ok || !result.success) {

            throw new Error(
                result.message || "No se pudo completar la operación."
            );
        }

        return result;
    }


    // =====================================================
    // 4. ACTIVAR Y DESACTIVAR RESERVAS
    // =====================================================

    function updateActivationStatus() {

        if (!enabled || !status) {
            return;
        }

        status.innerHTML = enabled.checked
            ? '<i class="fas fa-check-circle"></i> Las reservas están activadas.'
            : '<i class="fas fa-info-circle"></i> Las reservas están desactivadas.';
    }


    if (enabled) {
        enabled.addEventListener("change", updateActivationStatus);
        updateActivationStatus();
    }


    // =====================================================
    // 5. ACTIVAR Y DESACTIVAR HORARIOS SEMANALES
    // =====================================================

    function updateDayHours(checkbox) {

        const day = checkbox.dataset.day;
        const hours = document.getElementById("hours-" + day);

        if (hours) {
            hours.classList.toggle("disabled", !checkbox.checked);
        }
    }


    document.querySelectorAll(".day-enabled").forEach(function (checkbox) {

        checkbox.addEventListener("change", function () {
            updateDayHours(checkbox);
        });

        updateDayHours(checkbox);
    });


    // =====================================================
    // 6. RECUPERAR LOS DATOS DESDE POSTGRESQL
    // =====================================================

    async function loadAppointmentSettings() {

        try {

            const result = await apiRequest(API_URL, {
                method: "GET"
            });

            // ---------------------------------------------
            // CONFIGURACIÓN GENERAL
            // ---------------------------------------------

            if (result.settings) {

                const settings = result.settings;

                if (enabled) {
                    enabled.checked = settings.appointments_enabled;
                }

                if (duration) {
                    duration.value = settings.appointment_duration;
                }

                if (bookingMode) {
                    bookingMode.value = settings.booking_mode;
                }

                if (advanceBooking) {
                    advanceBooking.value = settings.advance_booking;
                }

                if (bookingPeriod) {
                    bookingPeriod.value = settings.booking_period;
                }
            }

            updateActivationStatus();


            // ---------------------------------------------
            // HORARIOS SEMANALES
            // ---------------------------------------------

            if (result.schedules) {

                DAYS.forEach(function (day) {

                    const schedule = result.schedules[day];

                    if (!schedule) {
                        return;
                    }

                    const checkbox = document.querySelector(
                        `.day-enabled[data-day="${day}"]`
                    );

                    if (checkbox) {
                        checkbox.checked = schedule.is_enabled;
                        updateDayHours(checkbox);
                    }

                    setTimeValue(day, "morning", "start", schedule.morning_start);
                    setTimeValue(day, "morning", "end", schedule.morning_end);

                    setTimeValue(day, "afternoon", "start", schedule.afternoon_start);
                    setTimeValue(day, "afternoon", "end", schedule.afternoon_end);
                });
            }


            // ---------------------------------------------
            // DÍAS ESPECIALES
            // ---------------------------------------------

            daysOff = {};

            (result.days_off || []).forEach(function (item) {

                if (!item.date) {
                    return;
                }

                const dateString = String(item.date).substring(0, 10);

                daysOff[dateString] = {
                    reason_type: item.reason_type || "unavailable",
                    note: item.note || ""
                };
            });

            renderCalendar();

            console.log("MAZO Citas: configuración recuperada correctamente.");

        } catch (error) {

            console.error("Error recuperando MAZO Citas:", error);

            showMessage(
                "No se ha podido cargar la configuración: " + error.message
            );
        }
    }


    function setTimeValue(day, period, position, value) {

        const className = position === "start"
            ? "time-start"
            : "time-end";

        const input = document.querySelector(
            `.${className}[data-day="${day}"][data-period="${period}"]`
        );

        if (input) {
            input.value = value || "";
        }
    }


    // =====================================================
    // 7. CALENDARIO: SELECCIÓN DE COLORES
    // =====================================================

    function updateSelectedInfo() {

        if (!selectedInfo) {
            return;
        }

        selectedInfo.textContent =
            "Herramienta seleccionada: " +
            getReasonLabel(selectedType) +
            ". Pulsa sobre los días que quieras modificar.";
    }


    legendOptions.forEach(function (option) {

        option.addEventListener("click", function () {

            selectedType = option.dataset.calendarType;

            legendOptions.forEach(function (item) {

                item.classList.remove("active");
                item.setAttribute("aria-pressed", "false");

            });

            option.classList.add("active");
            option.setAttribute("aria-pressed", "true");

            updateSelectedInfo();

        });

    });


    // =====================================================
    // 8. APLICAR COLOR A UN DÍA
    // =====================================================

    function paintDay(dateString) {

        if (isPastDate(dateString)) {
            return;
        }

        if (selectedType === "normal") {

            delete daysOff[dateString];

        } else {

            daysOff[dateString] = {
                reason_type: selectedType,
                note: ""
            };

        }

        renderCalendar();
        updateSelectedInfo();
    }


    // =====================================================
    // 9. DIBUJAR CALENDARIO
    // =====================================================

    function renderCalendar() {

        if (!calendar || !monthYear) {
            return;
        }

        calendar.innerHTML = "";

        const year = currentMonth.getFullYear();
        const month = currentMonth.getMonth();

        const monthName = currentMonth.toLocaleDateString("es-ES", {
            month: "long",
            year: "numeric"
        });

        monthYear.textContent =
            monthName.charAt(0).toUpperCase() + monthName.slice(1);


        const firstDay = new Date(year, month, 1);
        const lastDay = new Date(year, month + 1, 0);

        let startingDay = firstDay.getDay();

        // La semana empieza en lunes.
        startingDay = startingDay === 0 ? 6 : startingDay - 1;


        // ESPACIOS VACÍOS

        for (let i = 0; i < startingDay; i++) {

            const emptyCell = document.createElement("div");

            emptyCell.className = "calendar-day empty-day";
            emptyCell.setAttribute("aria-hidden", "true");

            calendar.appendChild(emptyCell);
        }


        // DÍAS DEL MES

        for (let day = 1; day <= lastDay.getDate(); day++) {

            const date = new Date(year, month, day);
            const dateString = formatDate(date);

            const dayElement = document.createElement("button");

            dayElement.type = "button";
            dayElement.className = "calendar-day";
            dayElement.textContent = day;
            dayElement.dataset.date = dateString;


            // FECHAS PASADAS

            if (isPastDate(dateString)) {

                dayElement.classList.add("past-day");
                dayElement.disabled = true;

                dayElement.title = "No puedes modificar fechas pasadas.";
            }


            // DÍA ACTUAL

            if (dateString === formatDate(today)) {
                dayElement.classList.add("today");
            }


            // COLORES

            if (daysOff[dateString]) {

                const reason = daysOff[dateString].reason_type;

                if (reason === "holiday") {
                    dayElement.classList.add("holiday-day");
                }

                else if (reason === "vacation") {
                    dayElement.classList.add("vacation-day");
                }

                else if (reason === "unavailable") {
                    dayElement.classList.add("unavailable-day");
                }

                const note = daysOff[dateString].note;

                dayElement.title =
                    getReasonLabel(reason) +
                    (note ? " — " + note : "");

            } else {

                dayElement.title = "Horario habitual";

            }


            // ACCESIBILIDAD

            dayElement.setAttribute(
                "aria-label",
                `${day} de ${monthName}: ${
                    daysOff[dateString]
                        ? getReasonLabel(daysOff[dateString].reason_type)
                        : "Horario habitual"
                }`
            );


            // SELECCIONAR DÍA

            dayElement.addEventListener("click", function () {
                paintDay(dateString);
            });

            calendar.appendChild(dayElement);
        }
    }


    // =====================================================
    // 10. NAVEGACIÓN ENTRE MESES
    // =====================================================

    if (previousMonth) {

        previousMonth.addEventListener("click", function () {

            currentMonth.setMonth(currentMonth.getMonth() - 1);

            renderCalendar();
        });
    }


    if (nextMonth) {

        nextMonth.addEventListener("click", function () {

            currentMonth.setMonth(currentMonth.getMonth() + 1);

            renderCalendar();
        });
    }


    // =====================================================
    // 11. RECOPILAR HORARIOS
    // =====================================================

    function collectSchedules() {

        const schedules = {};

        DAYS.forEach(function (day) {

            const checkbox = document.querySelector(
                `.day-enabled[data-day="${day}"]`
            );

            const morningStart = getTimeValue(day, "morning", "start");
            const morningEnd = getTimeValue(day, "morning", "end");

            const afternoonStart = getTimeValue(day, "afternoon", "start");
            const afternoonEnd = getTimeValue(day, "afternoon", "end");

            schedules[day] = {

                is_enabled: checkbox ? checkbox.checked : false,

                morning_start: morningStart,
                morning_end: morningEnd,

                afternoon_start: afternoonStart,
                afternoon_end: afternoonEnd
            };

        });

        return schedules;
    }


    function getTimeValue(day, period, position) {

        const className = position === "start"
            ? "time-start"
            : "time-end";

        const input = document.querySelector(
            `.${className}[data-day="${day}"][data-period="${period}"]`
        );

        return input ? input.value.trim() : "";
    }


    // =====================================================
    // 12. VALIDAR HORARIOS ANTES DE GUARDAR
    // =====================================================

    function validateSchedules(schedules) {

        for (const day of DAYS) {

            const schedule = schedules[day];

            const morningStart = schedule.morning_start;
            const morningEnd = schedule.morning_end;

            const afternoonStart = schedule.afternoon_start;
            const afternoonEnd = schedule.afternoon_end;


            // COMPROBAR QUE LAS FRANJAS ESTÁN COMPLETAS

            if (Boolean(morningStart) !== Boolean(morningEnd)) {

                return `Completa el horario de mañana del ${day}.`;
            }

            if (Boolean(afternoonStart) !== Boolean(afternoonEnd)) {

                return `Completa el horario de tarde del ${day}.`;
            }


            // COMPROBAR DÍA ACTIVADO

            if (
                schedule.is_enabled &&
                !morningStart &&
                !afternoonStart
            ) {

                return `El ${day} está activado pero no tiene ningún horario.`;
            }


            // COMPROBAR SOLAPAMIENTO

            if (
                morningEnd &&
                afternoonStart &&
                afternoonStart < morningEnd
            ) {

                return `Los horarios de mañana y tarde se solapan el ${day}.`;
            }

        }

        return null;
    }


    // =====================================================
    // 13. RECOPILAR DÍAS ESPECIALES
    // =====================================================

    function collectDaysOff() {

        return Object.keys(daysOff).map(function (dateString) {

            return {
                date: dateString,
                reason_type: daysOff[dateString].reason_type,
                note: daysOff[dateString].note || ""
            };

        });
    }


    // =====================================================
    // 14. GUARDAR CONFIGURACIÓN EN POSTGRESQL
    // =====================================================

    async function saveAppointmentSettings() {

        if (isSaving) {
            return;
        }

        if (!enabled || !duration || !bookingMode ||
            !advanceBooking || !bookingPeriod) {

            showMessage(
                "No se han encontrado todos los campos de configuración."
            );

            return;
        }


        const schedules = collectSchedules();

        const validationError = validateSchedules(schedules);

        if (validationError) {

            showMessage(validationError);

            return;
        }


        if (saveButton) {
            saveButton.disabled = true;
            saveButton.textContent = "Guardando...";
        }

        isSaving = true;


        const payload = {

            appointments_enabled: enabled.checked,

            appointment_duration: Number(duration.value),

            booking_mode: bookingMode.value,

            advance_booking: Number(advanceBooking.value),

            booking_period: Number(bookingPeriod.value),

            schedules: schedules,

            days_off: collectDaysOff()

        };


        try {

            const result = await apiRequest(API_URL, {

                method: "POST",

                headers: {
                    "Content-Type": "application/json"
                },

                body: JSON.stringify(payload)

            });

            showMessage(result.message, "success");

            console.log(
                "Configuración de MAZO Citas guardada:",
                payload
            );

        } catch (error) {

            console.error("Error guardando MAZO Citas:", error);

            showMessage(
                "No se ha podido guardar la configuración: " +
                error.message
            );

        } finally {

            isSaving = false;

            if (saveButton) {
                saveButton.disabled = false;
                saveButton.textContent = "Guardar configuración";
            }
        }
    }


    // =====================================================
    // 15. EVENTO DEL BOTÓN GUARDAR
    // =====================================================

    if (saveButton) {

        saveButton.addEventListener("click", function (event) {

            event.preventDefault();

            saveAppointmentSettings();

        });

    }


    // =====================================================
    // 16. INICIALIZACIÓN
    // =====================================================

    updateSelectedInfo();

    renderCalendar();

    loadAppointmentSettings();

});