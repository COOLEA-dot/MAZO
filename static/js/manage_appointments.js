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

            // CONFIGURACIÓN GENERAL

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

            // HORARIOS SEMANALES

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

            // DÍAS ESPECIALES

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
    // 11. RECOPILAR LOS HORARIOS SEMANALES
    // =====================================================

    function collectWeeklySchedules() {

        const schedules = {};

        DAYS.forEach(function (day) {

            const checkbox = document.querySelector(
                `.day-enabled[data-day="${day}"]`
            );

            schedules[day] = {
                is_enabled: checkbox ? checkbox.checked : false,

                morning_start: getTimeValue(day, "morning", "start"),
                morning_end: getTimeValue(day, "morning", "end"),

                afternoon_start: getTimeValue(day, "afternoon", "start"),
                afternoon_end: getTimeValue(day, "afternoon", "end")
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

        return input ? input.value : "";
    }


    // =====================================================
    // 12. RECOPILAR LOS DÍAS ESPECIALES
    // =====================================================

    function collectDaysOff() {

        const result = [];

        Object.keys(daysOff).forEach(function (dateString) {

            const item = daysOff[dateString];

            result.push({
                date: dateString,
                reason_type: item.reason_type,
                note: item.note || ""
            });

        });

        return result;
    }


    // =====================================================
    // 13. VALIDAR LOS HORARIOS
    // =====================================================

    function validateSchedules(schedules) {

        for (const day of DAYS) {

            const schedule = schedules[day];

            if (!schedule.is_enabled) {
                continue;
            }

            const morningStart = schedule.morning_start;
            const morningEnd = schedule.morning_end;

            const afternoonStart = schedule.afternoon_start;
            const afternoonEnd = schedule.afternoon_end;


            // Comprobar que existe al menos una franja.

            const hasMorning = morningStart && morningEnd;
            const hasAfternoon = afternoonStart && afternoonEnd;

            if (!hasMorning && !hasAfternoon) {

                showMessage(
                    `Debes configurar al menos una franja horaria para ${day}.`
                );

                return false;
            }


            // Comprobar franja de mañana.

            if (hasMorning && morningStart >= morningEnd) {

                showMessage(
                    `El horario de mañana del día ${day} no es válido.`
                );

                return false;
            }


            // Comprobar franja de tarde.

            if (hasAfternoon && afternoonStart >= afternoonEnd) {

                showMessage(
                    `El horario de tarde del día ${day} no es válido.`
                );

                return false;
            }


            // Comprobar que las franjas no se solapan.

            if (
                hasMorning &&
                hasAfternoon &&
                morningEnd > afternoonStart
            ) {

                showMessage(
                    `Las franjas horarias de ${day} se solapan.`
                );

                return false;
            }

        }

        return true;
    }


    // =====================================================
    // 14. GUARDAR TODA LA CONFIGURACIÓN
    // =====================================================

    async function saveAppointmentSettings() {

        if (isSaving) {
            return;
        }

        try {

            const schedules = collectWeeklySchedules();

            if (!validateSchedules(schedules)) {
                return;
            }


            const payload = {

                appointments_enabled: enabled
                    ? enabled.checked
                    : false,

                appointment_duration: duration
                    ? parseInt(duration.value, 10)
                    : 30,

                booking_mode: bookingMode
                    ? bookingMode.value
                    : "manual",

                advance_booking: advanceBooking
                    ? parseInt(advanceBooking.value, 10)
                    : 24,

                booking_period: bookingPeriod
                    ? parseInt(bookingPeriod.value, 10)
                    : 30,

                schedules: schedules,

                days_off: collectDaysOff()

            };


            isSaving = true;

            if (saveButton) {
                saveButton.disabled = true;
                saveButton.textContent = "Guardando...";
            }


            const result = await apiRequest(API_URL, {

                method: "POST",

                headers: {
                    "Content-Type": "application/json"
                },

                body: JSON.stringify(payload)

            });


            showMessage(
                result.message || "La configuración se ha guardado correctamente.",
                "success"
            );


            console.log("MAZO Citas: configuración guardada correctamente.");


        } catch (error) {

            console.error("Error guardando MAZO Citas:", error);

            showMessage(
                "No se pudo guardar la configuración: " + error.message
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
    // 16. GESTIÓN DE SERVICIOS
    // =====================================================

    const SERVICES_API_URL = "/api/appointments/services";

    const serviceForm = document.getElementById("serviceForm");
    const serviceFormTitle = document.getElementById("serviceFormTitle");
    const serviceIdInput = document.getElementById("serviceId");

    const serviceNameInput = document.getElementById("serviceName");
    const serviceDurationInput = document.getElementById("serviceDuration");
    const servicePriceInput = document.getElementById("servicePrice");
    const serviceDescriptionInput = document.getElementById("serviceDescription");

    const saveServiceButton = document.getElementById("saveServiceButton");
    const cancelServiceEdit = document.getElementById("cancelServiceEdit");

    const servicesList = document.getElementById("appointmentServicesList");
    const servicesCount = document.getElementById("servicesCount");

    let appointmentServices = [];
    let isSavingService = false;


    // =====================================================
    // 17. REINICIAR FORMULARIO
    // =====================================================

    function resetServiceForm() {

        if (!serviceForm) {
            return;
        }

        serviceForm.reset();

        if (serviceIdInput) {
            serviceIdInput.value = "";
        }

        if (serviceFormTitle) {
            serviceFormTitle.textContent = "Añadir nuevo servicio";
        }

        if (saveServiceButton) {
            saveServiceButton.textContent = "Guardar servicio";
            saveServiceButton.disabled = false;
        }

        if (cancelServiceEdit) {
            cancelServiceEdit.style.display = "none";
        }
    }


    // =====================================================
    // 18. FORMATEAR PRECIO
    // =====================================================

    function formatServicePrice(price) {

        const value = Number(price || 0);

        return value.toLocaleString("es-ES", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        }) + " €";
    }


    // =====================================================
    // 19. CARGAR SERVICIOS
    // =====================================================

    async function loadAppointmentServices() {

        if (!servicesList) {
            return;
        }

        try {

            const result = await apiRequest(SERVICES_API_URL, {
                method: "GET"
            });

            appointmentServices = result.services || [];

            renderAppointmentServices();

            console.log(
                "MAZO Citas: servicios recuperados correctamente."
            );

        } catch (error) {

            console.error("Error cargando servicios:", error);

            servicesList.textContent =
                "No se pudieron cargar los servicios.";

        }
    }


    // =====================================================
    // 20. MOSTRAR SERVICIOS
    // =====================================================

    function renderAppointmentServices() {

        if (!servicesList) {
            return;
        }

        servicesList.innerHTML = "";

        if (servicesCount) {
            servicesCount.textContent = appointmentServices.length;
        }

        if (appointmentServices.length === 0) {

            const emptyMessage = document.createElement("p");

            emptyMessage.textContent =
                "Todavía no has creado ningún servicio.";

            servicesList.appendChild(emptyMessage);

            return;
        }


        appointmentServices.forEach(function (service) {

            const card = document.createElement("div");

            card.className = "appointment-service-card";

            if (!service.is_active) {
                card.classList.add("service-inactive");
            }


            const title = document.createElement("h3");
            title.textContent = service.name;


            const description = document.createElement("p");
            description.textContent =
                service.description || "Sin descripción";


            const durationText = document.createElement("p");
            durationText.textContent =
                "Duración: " + service.duration + " minutos";


            const priceText = document.createElement("p");
            priceText.textContent =
                "Precio: " + formatServicePrice(service.price);


            const statusText = document.createElement("span");

            statusText.textContent = service.is_active
                ? "Activo"
                : "Inactivo";

            statusText.className = service.is_active
                ? "service-status active"
                : "service-status inactive";


            const actions = document.createElement("div");
            actions.className = "service-actions";


            const editButton = document.createElement("button");

            editButton.type = "button";
            editButton.textContent = "Editar";
            editButton.dataset.action = "edit";
            editButton.dataset.id = service.id;


            const toggleButton = document.createElement("button");

            toggleButton.type = "button";

            toggleButton.textContent = service.is_active
                ? "Desactivar"
                : "Activar";

            toggleButton.dataset.action = "toggle";
            toggleButton.dataset.id = service.id;


            const deleteButton = document.createElement("button");

            deleteButton.type = "button";
            deleteButton.textContent = "Eliminar";
            deleteButton.dataset.action = "delete";
            deleteButton.dataset.id = service.id;


            actions.appendChild(editButton);
            actions.appendChild(toggleButton);
            actions.appendChild(deleteButton);


            card.appendChild(title);
            card.appendChild(description);
            card.appendChild(durationText);
            card.appendChild(priceText);
            card.appendChild(statusText);
            card.appendChild(actions);

            servicesList.appendChild(card);

        });
    }


    // =====================================================
    // 21. EDITAR SERVICIO
    // =====================================================

    function startServiceEdit(serviceId) {

        const service = appointmentServices.find(function (item) {
            return String(item.id) === String(serviceId);
        });

        if (!service) {
            return;
        }

        serviceIdInput.value = service.id;

        serviceNameInput.value = service.name || "";
        serviceDurationInput.value = service.duration || 30;
        servicePriceInput.value = service.price ?? 0;
        serviceDescriptionInput.value = service.description || "";

        if (serviceFormTitle) {
            serviceFormTitle.textContent = "Editar servicio";
        }

        if (saveServiceButton) {
            saveServiceButton.textContent = "Actualizar servicio";
        }

        if (cancelServiceEdit) {
            cancelServiceEdit.style.display = "inline-block";
        }

        serviceForm.scrollIntoView({
            behavior: "smooth",
            block: "center"
        });
    }


    // =====================================================
    // 22. GUARDAR O ACTUALIZAR SERVICIO
    // =====================================================

    async function saveAppointmentService(event) {

        if (event) {
            event.preventDefault();
        }

        if (isSavingService) {
            return;
        }

        const name = serviceNameInput.value.trim();
        const durationValue = serviceDurationInput.value.trim();
        const priceValue = servicePriceInput.value.trim();
        const description = serviceDescriptionInput.value.trim();

        const serviceId = serviceIdInput.value;


        if (!name) {
            showMessage("Escribe el nombre del servicio.");
            return;
        }

        if (name.length > 120) {
            showMessage("El nombre no puede superar los 120 caracteres.");
            return;
        }

        const serviceDuration = Number(durationValue);

        if (
            !Number.isInteger(serviceDuration) ||
            serviceDuration < 1 ||
            serviceDuration > 480
        ) {
            showMessage("La duración debe estar entre 1 y 480 minutos.");
            return;
        }

        if (!/^\d+(\.\d{1,2})?$/.test(priceValue)) {
            showMessage(
                "El precio puede tener como máximo dos decimales. Utiliza un punto."
            );
            return;
        }

        const servicePrice = Number(priceValue);

        if (!Number.isFinite(servicePrice) || servicePrice < 0) {
            showMessage("Introduce un precio válido.");
            return;
        }

        if (description.length > 5000) {
            showMessage("La descripción no puede superar los 5000 caracteres.");
            return;
        }


        const payload = {
            name: name,
            description: description,
            duration: serviceDuration,
            price: servicePrice,
            is_active: true
        };


        const url = serviceId
            ? `${SERVICES_API_URL}/${serviceId}`
            : SERVICES_API_URL;

        const method = serviceId ? "PUT" : "POST";


        try {

            isSavingService = true;

            if (saveServiceButton) {
                saveServiceButton.disabled = true;
                saveServiceButton.textContent = "Guardando...";
            }

            const result = await apiRequest(url, {

                method: method,

                headers: {
                    "Content-Type": "application/json"
                },

                body: JSON.stringify(payload)

            });

            showMessage(
                result.message || "El servicio se ha guardado correctamente.",
                "success"
            );

            resetServiceForm();

            await loadAppointmentServices();

        } catch (error) {

            console.error("Error guardando servicio:", error);

            showMessage(
                "No se pudo guardar el servicio: " + error.message
            );

        } finally {

            isSavingService = false;

            if (saveServiceButton) {
                saveServiceButton.disabled = false;
                saveServiceButton.textContent = serviceIdInput.value
                    ? "Actualizar servicio"
                    : "Guardar servicio";
            }
        }
    }


    // =====================================================
    // 23. ACTIVAR O DESACTIVAR SERVICIO
    // =====================================================

    async function updateAppointmentServiceStatus(serviceId) {

        const service = appointmentServices.find(function (item) {
            return String(item.id) === String(serviceId);
        });

        if (!service) {
            return;
        }

        try {

            const result = await apiRequest(
                `${SERVICES_API_URL}/${serviceId}`,
                {
                    method: "PUT",

                    headers: {
                        "Content-Type": "application/json"
                    },

                    body: JSON.stringify({
                        is_active: !service.is_active
                    })
                }
            );

            showMessage(
                result.message || "Estado del servicio actualizado.",
                "success"
            );

            await loadAppointmentServices();

        } catch (error) {

            console.error("Error actualizando servicio:", error);

            showMessage(
                "No se pudo actualizar el servicio: " + error.message
            );

        }
    }


    // =====================================================
    // 24. ELIMINAR SERVICIO
    // =====================================================

    async function deleteAppointmentService(serviceId) {

        const service = appointmentServices.find(function (item) {
            return String(item.id) === String(serviceId);
        });

        if (!service) {
            return;
        }

        const confirmed = confirm(
            `¿Seguro que quieres eliminar el servicio "${service.name}"?`
        );

        if (!confirmed) {
            return;
        }

        try {

            const result = await apiRequest(
                `${SERVICES_API_URL}/${serviceId}`,
                {
                    method: "DELETE"
                }
            );

            showMessage(
                result.message || "Servicio eliminado correctamente.",
                "success"
            );

            await loadAppointmentServices();

        } catch (error) {

            console.error("Error eliminando servicio:", error);

            showMessage(
                "No se pudo eliminar el servicio: " + error.message
            );

        }
    }

        // =====================================================
    // 25. EVENTOS DEL FORMULARIO DE SERVICIOS
    // =====================================================

    if (serviceForm) {

        serviceForm.addEventListener("submit", function (event) {
            saveAppointmentService(event);
        });

    }


    // =====================================================
    // 26. CANCELAR EDICIÓN DE SERVICIO
    // =====================================================

    if (cancelServiceEdit) {

        cancelServiceEdit.addEventListener("click", function (event) {

            event.preventDefault();

            resetServiceForm();

        });

    }


    // =====================================================
    // 27. EVENTOS DE LOS BOTONES DE CADA SERVICIO
    // =====================================================

    if (servicesList) {

        servicesList.addEventListener("click", function (event) {

            const button = event.target.closest("button[data-action]");

            if (!button || !servicesList.contains(button)) {
                return;
            }

            const action = button.dataset.action;
            const serviceId = button.dataset.id;

            if (!serviceId) {
                return;
            }


            // EDITAR

            if (action === "edit") {

                startServiceEdit(serviceId);

            }


            // ACTIVAR / DESACTIVAR

            else if (action === "toggle") {

                updateAppointmentServiceStatus(serviceId);

            }


            // ELIMINAR

            else if (action === "delete") {

                deleteAppointmentService(serviceId);

            }

        });

    }


    // =====================================================
    // 28. INICIALIZACIÓN DE MAZO CITAS
    // =====================================================

    updateSelectedInfo();

    renderCalendar();

    loadAppointmentSettings();

    loadAppointmentServices();


    console.log("MAZO Citas: JavaScript inicializado correctamente.");

});
