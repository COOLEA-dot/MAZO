document.addEventListener("DOMContentLoaded", function () {

    // =====================================================
    // 1. ACTIVAR Y DESACTIVAR RESERVAS
    // =====================================================

    const enabled = document.getElementById("appointmentsEnabled");
    const status = document.getElementById("activationStatus");

    if (enabled && status) {

        function updateActivationStatus() {

            status.innerHTML = enabled.checked
                ? '<i class="fas fa-check-circle"></i> Las reservas están activadas.'
                : '<i class="fas fa-info-circle"></i> Las reservas están desactivadas.';

        }

        enabled.addEventListener("change", updateActivationStatus);

        updateActivationStatus();

    }


    // =====================================================
    // 2. ACTIVAR Y DESACTIVAR HORARIOS SEMANALES
    // =====================================================

    document.querySelectorAll(".day-enabled").forEach(function (checkbox) {

        const day = checkbox.dataset.day;
        const hours = document.getElementById("hours-" + day);

        function updateDayHours() {

            if (hours) {
                hours.classList.toggle("disabled", !checkbox.checked);
            }

        }

        checkbox.addEventListener("change", updateDayHours);

        updateDayHours();

    });


    // =====================================================
    // 3. ELEMENTOS DEL CALENDARIO
    // =====================================================

    const calendar = document.getElementById("appointmentsCalendar");
    const monthYear = document.getElementById("calendarMonthYear");

    const previousMonth = document.getElementById("previousMonth");
    const nextMonth = document.getElementById("nextMonth");

    const selectedInfo = document.getElementById("calendarSelectedInfo");

    const legendOptions = document.querySelectorAll(".legend-option");

    const saveButton = document.getElementById("saveAppointmentSettings");


    // Comprobar que existen los elementos necesarios

    if (
        !calendar ||
        !monthYear ||
        !previousMonth ||
        !nextMonth ||
        legendOptions.length === 0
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


    // Tipo de color seleccionado inicialmente

    let selectedType = "normal";


    // Almacena las fechas especiales

    let daysOff = {};


    /*
        Estructura de los días especiales:

        {
            "2026-12-25": {
                reason_type: "holiday",
                note: ""
            },

            "2026-12-26": {
                reason_type: "vacation",
                note: ""
            }
        }

        Los días que no aparecen en daysOff
        conservan automáticamente su horario habitual.
    */


    // =====================================================
    // 5. CARGAR FECHAS INICIALES
    // =====================================================

    const initialDaysOff = window.APPOINTMENT_DAYS_OFF || [];

    initialDaysOff.forEach(function (item) {

        if (!item.date) {
            return;
        }

        // Admitir tanto YYYY-MM-DD como fechas ISO completas

        const dateString = String(item.date).substring(0, 10);

        daysOff[dateString] = {

            reason_type: item.reason_type || "unavailable",

            note: item.note || ""

        };

    });


    // =====================================================
    // 6. FUNCIONES AUXILIARES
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


    // =====================================================
    // 7. SELECCIONAR COLOR EN LA LEYENDA
    // =====================================================

    legendOptions.forEach(function (option) {

        option.addEventListener("click", function () {

            selectedType = option.dataset.calendarType;


            // Actualizar botón activo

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
    // 8. INFORMACIÓN DEL COLOR SELECCIONADO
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


    // =====================================================
    // 9. APLICAR COLOR A UN DÍA
    // =====================================================

    function paintDay(dateString) {

        // HORARIO NORMAL
        // Eliminar cualquier bloqueo existente

        if (selectedType === "normal") {

            delete daysOff[dateString];

        }

        // FESTIVO, VACACIONES O NO DISPONIBLE

        else {

            daysOff[dateString] = {

                reason_type: selectedType,

                note: ""

            };

        }


        // Actualizar calendario

        renderCalendar();


        // Actualizar información

        updateSelectedInfo();

    }


    // =====================================================
    // 10. DIBUJAR CALENDARIO
    // =====================================================

    function renderCalendar() {

        calendar.innerHTML = "";


        const year = currentMonth.getFullYear();

        const month = currentMonth.getMonth();


        // Mostrar mes y año

        const monthName = currentMonth.toLocaleDateString("es-ES", {

            month: "long",

            year: "numeric"

        });


        monthYear.textContent =
            monthName.charAt(0).toUpperCase() + monthName.slice(1);


        // Primer y último día del mes

        const firstDay = new Date(year, month, 1);

        const lastDay = new Date(year, month + 1, 0);


        // La semana empieza en lunes

        let startingDay = firstDay.getDay();

        startingDay = startingDay === 0 ? 6 : startingDay - 1;


        // =================================================
        // ESPACIOS VACÍOS ANTES DEL PRIMER DÍA
        // =================================================

        for (let i = 0; i < startingDay; i++) {

            const emptyCell = document.createElement("div");

            emptyCell.className = "calendar-day empty-day";

            emptyCell.setAttribute("aria-hidden", "true");

            calendar.appendChild(emptyCell);

        }


        // =================================================
        // GENERAR DÍAS DEL MES
        // =================================================

        for (let day = 1; day <= lastDay.getDate(); day++) {

            const date = new Date(year, month, day);

            const dateString = formatDate(date);


            const dayElement = document.createElement("button");

            dayElement.type = "button";

            dayElement.className = "calendar-day";

            dayElement.textContent = day;

            dayElement.dataset.date = dateString;


            // ---------------------------------------------
            // DÍAS ANTERIORES A HOY
            // ---------------------------------------------

            if (isPastDate(dateString)) {

                dayElement.classList.add("past-day");

                dayElement.disabled = true;

                dayElement.title = "No puedes modificar fechas pasadas.";

            }


            // ---------------------------------------------
            // DÍA ACTUAL
            // ---------------------------------------------

            if (dateString === formatDate(today)) {

                dayElement.classList.add("today");

            }


            // ---------------------------------------------
            // APLICAR COLOR SEGÚN EL TIPO DE DÍA
            // ---------------------------------------------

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

            }

            else {

                dayElement.title = "Horario habitual";

            }


            // ---------------------------------------------
            // ACCESIBILIDAD
            // ---------------------------------------------

            dayElement.setAttribute(
                "aria-label",
                `${day} de ${monthName}: ${
                    daysOff[dateString]
                        ? getReasonLabel(daysOff[dateString].reason_type)
                        : "Horario habitual"
                }`
            );


            // ---------------------------------------------
            // AL PULSAR UN DÍA, APLICAR EL COLOR
            // ---------------------------------------------

            dayElement.addEventListener("click", function () {

                paintDay(dateString);

            });


            calendar.appendChild(dayElement);

        }


    }


    // =====================================================
    // 11. NAVEGACIÓN ENTRE MESES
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
    // 12. BOTÓN GUARDAR CONFIGURACIÓN
    // =====================================================

    if (saveButton) {

        saveButton.addEventListener("click", function () {

            console.log("Configuración actual de MAZO Citas:");

            console.log({

                appointmentsEnabled: enabled
                    ? enabled.checked
                    : false,

                daysOff: daysOff

            });

            alert(
                "Los cambios están preparados, pero todavía debemos conectar el guardado con PostgreSQL."
            );

        });

    }


    // =====================================================
    // 13. INICIALIZAR CALENDARIO
    // =====================================================

    updateSelectedInfo();

    renderCalendar();


});