
document.addEventListener("DOMContentLoaded", async () => {

    const supabase = window.supabaseClient;

    const recordsTable = document.getElementById("records-table");
    const message = document.getElementById("message");

    document.getElementById("current-year").textContent =
        new Date().getFullYear();

    if (!supabase) {
        alert("Database connection failed.");
        return;
    }

    function showMessage(text, type) {
        message.textContent = text;
        message.className = type;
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


    // Check logged-in user
    const { data: userData, error: userError } =
        await supabase.auth.getUser();

    if (userError || !userData.user) {
        window.location.href = "login.html";
        return;
    }

    const userId = userData.user.id;


    // Check patient profile
    const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("full_name, role")
        .eq("id", userId)
        .single();

    if (profileError || !profile || profile.role !== "patient") {
        alert("Patient access required.");
        window.location.href = "dashboard.html";
        return;
    }

    document.getElementById("patient-name").textContent =
        "Welcome, " + (profile.full_name || "Patient");


    // Load vaccination records
    async function loadRecords() {

        recordsTable.innerHTML =
            '<tr><td colspan="6">Loading records...</td></tr>';

        showMessage("", "");

        const { data, error } = await supabase
            .from("vaccination_records")
            .select(`
                id,
                vaccine_id,
                dose_number,
                vaccination_date,
                next_dose_date,
                batch_number,
                vaccines(name)
            `)
            .eq("patient_id", userId)
            .order("vaccination_date", { ascending: false });

        if (error) {

            console.error("Record loading error:", error);

            recordsTable.innerHTML =
                '<tr><td colspan="6">Unable to load records.</td></tr>';

            showMessage(error.message, "message-error");

            return;
        }

        recordsTable.innerHTML = "";

        const records = data || [];

        const today = new Date();
        today.setHours(0, 0, 0, 0);

        const upcomingRecords = records.filter(record => {

            if (!record.next_dose_date) return false;

            const nextDate = new Date(
                record.next_dose_date + "T00:00:00"
            );

            return nextDate >= today;
        });

        const uniqueVaccines = new Set(
            records.map(record => record.vaccine_id)
        );

        document.getElementById("total-doses").textContent =
            records.length;

        document.getElementById("total-vaccines").textContent =
            uniqueVaccines.size;

        document.getElementById("upcoming-doses").textContent =
            upcomingRecords.length;


        if (records.length === 0) {

            recordsTable.innerHTML =
                '<tr><td colspan="6">No vaccination records available yet.</td></tr>';

            return;
        }


        records.forEach(record => {

            const row = document.createElement("tr");

            const nextDate = record.next_dose_date
                ? new Date(record.next_dose_date + "T00:00:00")
                : null;

            let statusText = "Taken";
            let statusClass = "taken";

            if (nextDate && nextDate >= today) {
                statusText = "Upcoming dose";
                statusClass = "upcoming";
            } else if (nextDate && nextDate < today) {
                statusText = "Next dose overdue";
                statusClass = "upcoming";
            }

            const values = [
                record.vaccines?.name || "Unknown vaccine",
                "Dose " + record.dose_number,
                formatDate(record.vaccination_date),
                formatDate(record.next_dose_date),
                record.batch_number || "-"
            ];

            values.forEach(value => {

                const cell = document.createElement("td");

                cell.textContent = value;

                row.appendChild(cell);
            });

            const statusCell = document.createElement("td");

            const statusBadge = document.createElement("span");

            statusBadge.className = "status " + statusClass;
            statusBadge.textContent = statusText;

            statusCell.appendChild(statusBadge);

            row.appendChild(statusCell);

            recordsTable.appendChild(row);
        });
    }


    // Refresh records
    document.getElementById("refresh-btn").addEventListener(
        "click",
        loadRecords
    );


    // Logout
    document.getElementById("logout-btn").addEventListener(
        "click",
        async () => {

            const { error } = await supabase.auth.signOut();

            if (error) {
                alert(error.message);
                return;
            }

            window.location.href = "login.html";
        }
    );


    // Initial loading
    await loadRecords();

});
