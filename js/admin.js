
document.addEventListener("DOMContentLoaded", async () => {

    // =====================================
    // INITIAL SETUP
    // =====================================

    const supabase = window.supabaseClient;

    const appointmentTable = document.getElementById("appointment-table");
    const vaccineTable = document.getElementById("vaccine-table");
    const recordTable = document.getElementById("record-table");

    const appointmentMessage = document.getElementById("appointment-message");
    const vaccineMessage = document.getElementById("vaccine-message");
    const recordMessage = document.getElementById("record-message");

    const vaccineForm = document.getElementById("vaccine-form");
    const recordForm = document.getElementById("record-form");

    const patientSelect = document.getElementById("record-patient");
    const recordVaccineSelect = document.getElementById("record-vaccine");
    const appointmentSelect = document.getElementById("record-appointment");

    let completedAppointments = [];

    const currentYear = document.getElementById("current-year");

    if (currentYear) {
        currentYear.textContent = new Date().getFullYear();
    }

    function showMessage(element, message, type) {
        if (!element) return;

        element.textContent = message;
        element.className = "message " + type;
    }

    function formatDate(dateString) {
        if (!dateString) return "-";

        const [year, month, day] = dateString.split("-");

        return new Date(
            Number(year),
            Number(month) - 1,
            Number(day)
        ).toLocaleDateString("en-IN");
    }

    function formatTime(timeString) {
        if (!timeString) return "-";

        const [hours, minutes] = timeString.split(":");

        const date = new Date();

        date.setHours(Number(hours), Number(minutes), 0, 0);

        return date.toLocaleTimeString("en-IN", {
            hour: "2-digit",
            minute: "2-digit",
            hour12: true
        });
    }

    if (!supabase) {
        alert("Database connection failed.");
        return;
    }


    // =====================================
    // AUTHENTICATION AND ADMIN VERIFICATION
    // =====================================

    const { data: userData, error: userError } =
        await supabase.auth.getUser();

    if (userError || !userData.user) {
        window.location.href = "login.html";
        return;
    }

    const currentUserId = userData.user.id;

    const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("full_name, role")
        .eq("id", currentUserId)
        .single();

    if (profileError || !profile || profile.role !== "admin") {
        alert("Admin access required.");
        window.location.href = "dashboard.html";
        return;
    }

    document.getElementById("admin-name").textContent =
        "Welcome, " + (profile.full_name || "Admin");


    // =====================================
    // APPOINTMENT MANAGEMENT
    // =====================================

    async function loadAppointments() {

        appointmentTable.innerHTML =
            '<tr><td colspan="7">Loading appointments...</td></tr>';

        const { data, error } = await supabase
            .from("appointments")
            .select(`
                id,
                patient_id,
                vaccine_id,
                appointment_date,
                appointment_time,
                status,
                profiles(full_name, phone),
                vaccines(name)
            `)
            .order("appointment_date", { ascending: false });

        if (error) {

            console.error("Appointment loading error:", error);

            appointmentTable.innerHTML =
                '<tr><td colspan="7">Unable to load appointments.</td></tr>';

            showMessage(appointmentMessage, error.message, "error");

            return;
        }

        updateStatistics(data || []);

        appointmentTable.innerHTML = "";

        if (!data || data.length === 0) {

            appointmentTable.innerHTML =
                '<tr><td colspan="7">No appointments found.</td></tr>';

            loadCompletedAppointmentOptions([]);

            return;
        }

        data.forEach(appointment => {

            const row = document.createElement("tr");

            const values = [
                appointment.profiles?.full_name || "Unknown",
                appointment.profiles?.phone || "Not provided",
                appointment.vaccines?.name || "Unknown",
                formatDate(appointment.appointment_date),
                formatTime(appointment.appointment_time)
            ];

            values.forEach(value => {

                const cell = document.createElement("td");

                cell.textContent = value;

                row.appendChild(cell);
            });

            const statusCell = document.createElement("td");

            const badge = document.createElement("span");

            badge.className = "status " + appointment.status;
            badge.textContent = appointment.status;

            statusCell.appendChild(badge);
            row.appendChild(statusCell);

            const actionCell = document.createElement("td");

            const actions = document.createElement("div");

            actions.className = "action-buttons";

            if (appointment.status === "pending") {

                actions.appendChild(
                    createAppointmentButton(
                        "Confirm",
                        "confirm-btn",
                        appointment.id,
                        "confirmed"
                    )
                );
            }

            if (
                appointment.status === "pending" ||
                appointment.status === "confirmed"
            ) {

                actions.appendChild(
                    createAppointmentButton(
                        "Cancel",
                        "cancel-btn",
                        appointment.id,
                        "cancelled"
                    )
                );
            }

            if (appointment.status === "confirmed") {

                actions.appendChild(
                    createAppointmentButton(
                        "Complete",
                        "complete-btn",
                        appointment.id,
                        "completed"
                    )
                );
            }

            if (actions.children.length === 0) {
                actionCell.textContent = "No actions";
            } else {
                actionCell.appendChild(actions);
            }

            row.appendChild(actionCell);

            appointmentTable.appendChild(row);
        });

        loadCompletedAppointmentOptions(data);
    }


    function updateStatistics(appointments) {

        document.getElementById("total-count").textContent =
            appointments.length;

        document.getElementById("pending-count").textContent =
            appointments.filter(a => a.status === "pending").length;

        document.getElementById("confirmed-count").textContent =
            appointments.filter(a => a.status === "confirmed").length;

        document.getElementById("completed-count").textContent =
            appointments.filter(a => a.status === "completed").length;
    }


    function createAppointmentButton(label, className, id, newStatus) {

        const button = document.createElement("button");

        button.textContent = label;
        button.className = className;

        button.addEventListener("click", async () => {

            if (!confirm(
                `Are you sure you want to ${label.toLowerCase()} this appointment?`
            )) {
                return;
            }

            button.disabled = true;

            const { error } = await supabase
                .from("appointments")
                .update({ status: newStatus })
                .eq("id", id);

            if (error) {

                showMessage(
                    appointmentMessage,
                    error.message,
                    "error"
                );

                button.disabled = false;

                return;
            }

            showMessage(
                appointmentMessage,
                "Appointment " + newStatus + " successfully.",
                "success"
            );

            await loadAppointments();
        });

        return button;
    }


    // =====================================
    // VACCINE MANAGEMENT
    // =====================================

    async function loadVaccines() {

        vaccineTable.innerHTML =
            '<tr><td colspan="6">Loading vaccines...</td></tr>';

        const { data, error } = await supabase
            .from("vaccines")
            .select("*")
            .order("id", { ascending: true });

        if (error) {

            console.error("Vaccine loading error:", error);

            vaccineTable.innerHTML =
                '<tr><td colspan="6">Unable to load vaccines.</td></tr>';

            showMessage(vaccineMessage, error.message, "error");

            return;
        }

        vaccineTable.innerHTML = "";

        if (!data || data.length === 0) {

            vaccineTable.innerHTML =
                '<tr><td colspan="6">No vaccines found.</td></tr>';

            return;
        }

        data.forEach(vaccine => {

            const row = document.createElement("tr");

            const values = [
                vaccine.name,
                vaccine.description,
                vaccine.eligible_group || "-",
                vaccine.dose_information || "-"
            ];

            values.forEach(value => {

                const cell = document.createElement("td");

                cell.textContent = value;

                row.appendChild(cell);
            });

            const availabilityCell = document.createElement("td");

            const availability = document.createElement("span");

            availability.className = vaccine.is_active
                ? "availability active"
                : "availability inactive";

            availability.textContent = vaccine.is_active
                ? "Active"
                : "Inactive";

            availabilityCell.appendChild(availability);

            row.appendChild(availabilityCell);

            const actionCell = document.createElement("td");

            const actions = document.createElement("div");

            actions.className = "action-buttons";

            const editButton = document.createElement("button");

            editButton.textContent = "Edit";
            editButton.className = "edit-btn";

            editButton.addEventListener("click", () => {
                openEditForm(vaccine);
            });

            const toggleButton = document.createElement("button");

            toggleButton.textContent = vaccine.is_active
                ? "Deactivate"
                : "Activate";

            toggleButton.className = vaccine.is_active
                ? "deactivate-btn"
                : "activate-btn";

            toggleButton.addEventListener("click", async () => {

                const action = vaccine.is_active
                    ? "deactivate"
                    : "activate";

                if (!confirm(
                    `Are you sure you want to ${action} ${vaccine.name}?`
                )) {
                    return;
                }

                toggleButton.disabled = true;

                const { error } = await supabase
                    .from("vaccines")
                    .update({
                        is_active: !vaccine.is_active
                    })
                    .eq("id", vaccine.id);

                if (error) {

                    showMessage(vaccineMessage, error.message, "error");

                    toggleButton.disabled = false;

                    return;
                }

                showMessage(
                    vaccineMessage,
                    "Vaccine availability updated successfully.",
                    "success"
                );

                await loadVaccines();
                await loadRecordOptions();
            });

            actions.appendChild(editButton);
            actions.appendChild(toggleButton);

            actionCell.appendChild(actions);

            row.appendChild(actionCell);

            vaccineTable.appendChild(row);
        });
    }


    // Add vaccine
    document.getElementById("add-vaccine-btn").addEventListener(
        "click",
        () => {

            vaccineForm.reset();

            document.getElementById("vaccine-id").value = "";

            document.getElementById("form-heading").textContent =
                "Add New Vaccine";

            document.getElementById("save-vaccine-btn").textContent =
                "Save Vaccine";

            vaccineForm.hidden = false;

            vaccineForm.scrollIntoView({
                behavior: "smooth"
            });
        }
    );


    // Edit vaccine
    function openEditForm(vaccine) {

        document.getElementById("vaccine-id").value = vaccine.id;

        document.getElementById("vaccine-name").value =
            vaccine.name;

        document.getElementById("eligible-group").value =
            vaccine.eligible_group || "";

        document.getElementById("vaccine-description").value =
            vaccine.description;

        document.getElementById("dose-information").value =
            vaccine.dose_information || "";

        document.getElementById("form-heading").textContent =
            "Edit Vaccine";

        document.getElementById("save-vaccine-btn").textContent =
            "Update Vaccine";

        vaccineForm.hidden = false;

        vaccineForm.scrollIntoView({
            behavior: "smooth"
        });
    }


    // Save or update vaccine
    vaccineForm.addEventListener("submit", async event => {

        event.preventDefault();

        const id = document.getElementById("vaccine-id").value;

        const vaccineData = {

            name: document.getElementById("vaccine-name").value.trim(),

            eligible_group:
                document.getElementById("eligible-group").value.trim(),

            description:
                document.getElementById("vaccine-description").value.trim(),

            dose_information:
                document.getElementById("dose-information").value.trim()
        };

        if (!vaccineData.name || !vaccineData.description) {

            showMessage(
                vaccineMessage,
                "Vaccine name and description are required.",
                "error"
            );

            return;
        }

        const saveButton =
            document.getElementById("save-vaccine-btn");

        saveButton.disabled = true;
        saveButton.textContent = "Saving...";

        let result;

        if (id) {

            result = await supabase
                .from("vaccines")
                .update(vaccineData)
                .eq("id", Number(id));

        } else {

            result = await supabase
                .from("vaccines")
                .insert(vaccineData);
        }

        saveButton.disabled = false;

        saveButton.textContent = id
            ? "Update Vaccine"
            : "Save Vaccine";

        if (result.error) {

            console.error("Vaccine save error:", result.error);

            showMessage(
                vaccineMessage,
                result.error.message,
                "error"
            );

            return;
        }

        showMessage(
            vaccineMessage,
            id
                ? "Vaccine updated successfully."
                : "New vaccine added successfully.",
            "success"
        );

        vaccineForm.reset();
        vaccineForm.hidden = true;

        await loadVaccines();
        await loadRecordOptions();
    });


    // Cancel vaccine form
    document.getElementById("cancel-form-btn").addEventListener(
        "click",
        () => {

            vaccineForm.reset();
            vaccineForm.hidden = true;
        }
    );


    // =====================================
    // VACCINATION RECORD OPTIONS
    // =====================================

    async function loadRecordOptions() {

        // Load patients
        patientSelect.innerHTML =
            '<option value="">Loading patients...</option>';

        const { data: patients, error: patientError } = await supabase
            .from("profiles")
            .select("id, full_name, phone")
            .eq("role", "patient")
            .order("full_name", { ascending: true });

        if (patientError) {

            console.error("Patient loading error:", patientError);

            patientSelect.innerHTML =
                '<option value="">Unable to load patients</option>';

            showMessage(
                recordMessage,
                "Patient loading failed: " + patientError.message,
                "error"
            );

            return;
        }

        console.log("Patients loaded:", patients);

        patientSelect.innerHTML =
            '<option value="">Select patient</option>';

        if (!patients || patients.length === 0) {

            patientSelect.innerHTML =
                '<option value="">No patients registered</option>';

        } else {

            patients.forEach(patient => {

                const option = document.createElement("option");

                option.value = patient.id;

                option.textContent =
                    patient.full_name || "Unnamed Patient";

                if (patient.phone) {
                    option.textContent += " - " + patient.phone;
                }

                patientSelect.appendChild(option);
            });
        }


        // Load vaccines
        recordVaccineSelect.innerHTML =
            '<option value="">Loading vaccines...</option>';

        const { data: vaccines, error: vaccineError } = await supabase
            .from("vaccines")
            .select("id, name, is_active")
            .order("name");

        if (vaccineError) {

            console.error("Record vaccine loading error:", vaccineError);

            showMessage(
                recordMessage,
                vaccineError.message,
                "error"
            );

            return;
        }

        recordVaccineSelect.innerHTML =
            '<option value="">Select vaccine</option>';

        (vaccines || []).forEach(vaccine => {

            const option = document.createElement("option");

            option.value = vaccine.id;

            option.textContent = vaccine.name +
                (vaccine.is_active ? "" : " (Inactive)");

            recordVaccineSelect.appendChild(option);
        });


        // Load completed appointments
        const { data: appointments, error: appointmentError } =
            await supabase
                .from("appointments")
                .select(`
                    id,
                    patient_id,
                    vaccine_id,
                    appointment_date,
                    status,
                    profiles(full_name),
                    vaccines(name)
                `)
                .eq("status", "completed")
                .order("appointment_date", { ascending: false });

        if (appointmentError) {

            console.error(
                "Completed appointment loading error:",
                appointmentError
            );

            showMessage(
                recordMessage,
                appointmentError.message,
                "error"
            );

            return;
        }

        loadCompletedAppointmentOptions(appointments || []);
    }


    function loadCompletedAppointmentOptions(appointments) {

        completedAppointments = appointments.filter(
            appointment => appointment.status === "completed"
        );

        appointmentSelect.innerHTML =
            '<option value="">No linked appointment</option>';

        completedAppointments.forEach(appointment => {

            const option = document.createElement("option");

            option.value = appointment.id;

            option.textContent =
                `${appointment.profiles?.full_name || "Patient"} - ` +
                `${appointment.vaccines?.name || "Vaccine"} - ` +
                `${formatDate(appointment.appointment_date)}`;

            appointmentSelect.appendChild(option);
        });
    }


    // Auto-select patient and vaccine when appointment is selected
    appointmentSelect.addEventListener("change", () => {

        const appointment = completedAppointments.find(
            item => String(item.id) === appointmentSelect.value
        );

        if (!appointment) return;

        patientSelect.value = appointment.patient_id;

        recordVaccineSelect.value = appointment.vaccine_id;
    });


    // =====================================
    // SAVE VACCINATION RECORD
    // =====================================

    recordForm.addEventListener("submit", async event => {

        event.preventDefault();

        const patientId = patientSelect.value;
        const vaccineId = recordVaccineSelect.value;
        const appointmentId = appointmentSelect.value;

        const doseNumber = Number(
            document.getElementById("dose-number").value
        );

        const vaccinationDate =
            document.getElementById("vaccination-date").value;

        const nextDoseDate =
            document.getElementById("next-dose-date").value;

        const batchNumber =
            document.getElementById("batch-number").value.trim();

        const notes =
            document.getElementById("record-notes").value.trim();


        if (
            !patientId ||
            !vaccineId ||
            !vaccinationDate ||
            !Number.isInteger(doseNumber) ||
            doseNumber < 1
        ) {

            showMessage(
                recordMessage,
                "Please enter all required vaccination details.",
                "error"
            );

            return;
        }

        if (nextDoseDate && nextDoseDate < vaccinationDate) {

            showMessage(
                recordMessage,
                "Next dose date cannot be earlier than vaccination date.",
                "error"
            );

            return;
        }


        if (appointmentId) {

            const selectedAppointment = completedAppointments.find(
                item => String(item.id) === appointmentId
            );

            if (
                !selectedAppointment ||
                selectedAppointment.patient_id !== patientId ||
                String(selectedAppointment.vaccine_id) !== vaccineId
            ) {

                showMessage(
                    recordMessage,
                    "The selected appointment does not match the patient and vaccine.",
                    "error"
                );

                return;
            }
        }


        const recordData = {

            patient_id: patientId,

            vaccine_id: Number(vaccineId),

            appointment_id: appointmentId
                ? Number(appointmentId)
                : null,

            dose_number: doseNumber,

            vaccination_date: vaccinationDate,

            next_dose_date: nextDoseDate || null,

            batch_number: batchNumber || null,

            notes: notes || null,

            administered_by: currentUserId
        };


        const saveButton =
            document.getElementById("save-record-btn");

        saveButton.disabled = true;
        saveButton.textContent = "Saving...";


        const { error } = await supabase
            .from("vaccination_records")
            .insert(recordData);


        saveButton.disabled = false;
        saveButton.textContent = "Save Vaccination Record";


        if (error) {

            console.error("Vaccination record save error:", error);

            showMessage(
                recordMessage,
                error.message,
                "error"
            );

            return;
        }


        showMessage(
            recordMessage,
            "Vaccination record saved successfully.",
            "success"
        );

        recordForm.reset();

        document.getElementById("dose-number").value = "1";

        await loadVaccinationRecords();
    });


    // =====================================
    // VACCINATION HISTORY
    // =====================================

    async function loadVaccinationRecords() {

        recordTable.innerHTML =
            '<tr><td colspan="7">Loading vaccination records...</td></tr>';

        const { data, error } = await supabase
            .from("vaccination_records")
            .select(`
                id,
                dose_number,
                vaccination_date,
                next_dose_date,
                batch_number,
                notes,
                profiles!vaccination_records_patient_id_fkey(full_name),
                vaccines(name)
            `)
            .order("vaccination_date", { ascending: false });

        if (error) {

            console.error("Vaccination history loading error:", error);

            recordTable.innerHTML =
                '<tr><td colspan="7">Unable to load vaccination records.</td></tr>';

            showMessage(
                recordMessage,
                error.message,
                "error"
            );

            return;
        }

        recordTable.innerHTML = "";

        if (!data || data.length === 0) {

            recordTable.innerHTML =
                '<tr><td colspan="7">No vaccination records found.</td></tr>';

            return;
        }

        data.forEach(record => {

            const row = document.createElement("tr");

            const values = [
                record.profiles?.full_name || "Unknown",
                record.vaccines?.name || "Unknown",
                "Dose " + record.dose_number,
                formatDate(record.vaccination_date),
                formatDate(record.next_dose_date),
                record.batch_number || "-",
                record.notes || "-"
            ];

            values.forEach(value => {

                const cell = document.createElement("td");

                cell.textContent = value;

                row.appendChild(cell);
            });

            recordTable.appendChild(row);
        });
    }


    // =====================================
    // REFRESH
    // =====================================

    document.getElementById("refresh-btn").addEventListener(
        "click",
        async () => {

            await Promise.all([
                loadAppointments(),
                loadVaccines(),
                loadRecordOptions(),
                loadVaccinationRecords()
            ]);
        }
    );


    // =====================================
    // LOGOUT
    // =====================================

    document.getElementById("logout-btn").addEventListener(
        "click",
        async () => {

            const { error } = await supabase.auth.signOut();

            if (error) {

                alert("Unable to logout: " + error.message);

                return;
            }

            window.location.href = "login.html";
        }
    );


    // =====================================
    // INITIAL DATA LOADING
    // =====================================

    await Promise.all([
        loadAppointments(),
        loadVaccines(),
        loadRecordOptions(),
        loadVaccinationRecords()
    ]);

});
