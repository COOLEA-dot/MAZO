document.addEventListener("DOMContentLoaded", function () {

    const enabled = document.getElementById("appointmentsEnabled");
    const status = document.getElementById("activationStatus");

    // Activar y desactivar reservas
    enabled.addEventListener("change", function () {
        status.innerHTML = enabled.checked
            ? '<i class="fas fa-check-circle"></i> Las reservas están activadas.'
            : '<i class="fas fa-info-circle"></i> Las reservas están desactivadas.';
    });

    // Activar y desactivar horarios por día
    document.querySelectorAll(".day-enabled").forEach(function (checkbox) {

        checkbox.addEventListener("change", function () {

            const day = checkbox.dataset.day;
            const hours = document.getElementById("hours-" + day);

            hours.classList.toggle("disabled", !checkbox.checked);

        });

    });

    // Fechas bloqueadas
    const blockedDate = document.getElementById("blockedDate");
    const blockedReason = document.getElementById("blockedReason");
    const blockedList = document.getElementById("blockedDatesList");
    const addButton = document.getElementById("addBlockedDate");

    let blockedDates = [];

    addButton.addEventListener("click", function () {

        const date = blockedDate.value;

        if (!date) {
            alert("Selecciona una fecha.");
            return;
        }

        if (blockedDates.some(item => item.date === date)) {
            alert("Esta fecha ya está bloqueada.");
            return;
        }

        blockedDates.push({
            date: date,
            reason: blockedReason.value.trim()
        });

        renderBlockedDates();

        blockedDate.value = "";
        blockedReason.value = "";

    });

    function renderBlockedDates() {

        blockedList.innerHTML = "";

        if (blockedDates.length === 0) {
            blockedList.innerHTML =
                '<p class="empty-message">Todavía no has bloqueado ninguna fecha.</p>';
            return;
        }

        blockedDates.forEach(function (item, index) {

            const row = document.createElement("div");
            row.className = "blocked-date-item";

            const info = document.createElement("span");
            info.textContent = item.date +
                (item.reason ? " — " + item.reason : "");

            const remove = document.createElement("button");
            remove.className = "remove-blocked-date";
            remove.type = "button";
            remove.textContent = "Eliminar";

            remove.addEventListener("click", function () {
                blockedDates.splice(index, 1);
                renderBlockedDates();
            });

            row.appendChild(info);
            row.appendChild(remove);

            blockedList.appendChild(row);

        });

    }

});