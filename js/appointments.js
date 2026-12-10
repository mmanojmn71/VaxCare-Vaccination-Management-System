
document.addEventListener("DOMContentLoaded", async () => {

    const supabase = window.supabaseClient;

    const form = document.getElementById("appointment-form");
    const vaccineSelect = document.getElementById("vaccine");
    const dateInput = document.getElementById("appointment-date");
    const timeInput = document.getElementById("appointment-time");
    const message = document.getElementById("message");
    const bookButton = document.getElementById("book-btn");
    const appointmentList = document.getElementById("appointment-list");
    const logoutButton = document.getElementById("logout-btn");

    document.getElementById("current-year").textContent =
        new Date().getFullYear();

    function showMessage(text, type) {
        message.textContent = text;
        message.className = "message " + type;
    }

    // Check Supabase connection
    if (!supabase) {
        showMessage("Database connection failed. Please refresh the page.", "error");
        return;
    }

    // Check logged-in patient
    const { data: userData, error: userError } =
        await supabase.auth.getUser();

    if (userError || !userData.user) {
        window.location.href = "login.html";
        return;
    }

    const user = userData.user;

    // Check that the user has a patient profile
    const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .single();

    if (profileError || !profile || profile.role !== "patient") {
        showMessage("Patient access is required to book an appointment.", "error");
        return;
    }

    // Set today's date as the minimum booking date
    const today = new Date();
    const localToday =
        today.getFullYear() + "-" +
        String(today.getMonth() + 1).padStart(2, "0") + "-" +
        String(today.getDate()).padStart(2, "0");

    dateInput.min = localToday;

    // Load active vaccines
    async function loadVaccines() {

        const { data, error } = await supabase
            .from("vaccines")
            .select("id, name")
            .eq("is_active", true)
            .order("name");

        if (error) {
            console.error("Vaccine loading error:", error);
            vaccineSelect.innerHTML =
                '<option value="">Unable to load vaccines</option>';
            return;
        }

        vaccineSelect.innerHTML =
            '<option value="">Choose a vaccine</option>';

        data.forEach(vaccine => {
            const option = document.createElement("option");
            option.value = vaccine.id;
            option.textContent = vaccine.name;
            vaccineSelect.appendChild(option);
        });
    }

    // Display patient's appointments
    async function loadAppointments() {

        appointmentList.innerHTML = "<p>Loading appointments...</p>";

        const { data, error } = await supabase
            .from("appointments")
            .select(`
                id,
                appointment_date,
                appointment_time,
                status,
                vaccines (name)
            `)
            .eq("patient_id", user.id)
            .order("appointment_date", { ascending: false });

        if (error) {
            console.error("Appointment loading error:", error);
            appointmentList.innerHTML =
                '<p class="empty-message">Unable to load appointments.</p>';
            return;
        }

        appointmentList.innerHTML = "";

        if (!data || data.length === 0) {
            appointmentList.innerHTML =
                '<p class="empty-message">You have not booked any appointments yet.</p>';
            return;
        }

        data.forEach(appointment => {

            const card = document.createElement("div");
            card.className = "appointment-item";

            const heading = document.createElement("h3");
            heading.textContent =
                appointment.vaccines?.name || "Vaccine";

            const date = document.createElement("p");
            const [year, month, day] =
                appointment.appointment_date.split("-");

            date.textContent =
                "Date: " + new Date(
                    Number(year),
                    Number(month) - 1,
                    Number(day)
                ).toLocaleDateString("en-IN");

            const time = document.createElement("p");
            const [hours, minutes] =
                appointment.appointment_time.split(":");

            const timeDate = new Date();
            timeDate.setHours(Number(hours), Number(minutes), 0, 0);

            time.textContent =
                "Time: " + timeDate.toLocaleTimeString("en-IN", {
                    hour: "2-digit",
                    minute: "2-digit",
                    hour12: true
                });

            const status = document.createElement("span");
            status.className = "status";
            status.textContent = appointment.status;

            card.append(heading, date, time, status);
            appointmentList.appendChild(card);
        });
    }

    // Book appointment
    form.addEventListener("submit", async (event) => {

        event.preventDefault();

        message.className = "message";

        const vaccineId = vaccineSelect.value;
        const appointmentDate = dateInput.value;
        const appointmentTime = timeInput.value;

        if (!vaccineId || !appointmentDate || !appointmentTime) {
            showMessage("Please fill in all appointment details.", "error");
            return;
        }

        if (appointmentDate < localToday) {
            showMessage("Please select today or a future date.", "error");
            return;
        }

        bookButton.disabled = true;
        bookButton.textContent = "Booking...";

        const { error } = await supabase
            .from("appointments")
            .insert({
                patient_id: user.id,
                vaccine_id: Number(vaccineId),
                appointment_date: appointmentDate,
                appointment_time: appointmentTime,
                status: "pending"
            });

        bookButton.disabled = false;
        bookButton.textContent = "Book Appointment";

        if (error) {
            console.error("Booking error:", error);
            showMessage(
                "Unable to book appointment. " + error.message,
                "error"
            );
            return;
        }

        showMessage(
            "Appointment booked successfully! Your current status is Pending.",
            "success"
        );

        form.reset();

        // Restore today's minimum date after reset
        dateInput.min = localToday;

        await loadAppointments();
    });

    // Logout
    logoutButton.addEventListener("click", async () => {
        const { error } = await supabase.auth.signOut();

        if (error) {
            showMessage("Unable to log out. Please try again.", "error");
            return;
        }

        window.location.href = "login.html";
    });

    await loadVaccines();
    await loadAppointments();

});
