
document.addEventListener("DOMContentLoaded", async () => {

    const vaccineContainer = document.getElementById("vaccine-list");

    if (!vaccineContainer) {
        return;
    }

    vaccineContainer.innerHTML =
        '<p class="loading-message">Loading vaccines...</p>';

    // Check Supabase connection
    if (!window.supabaseClient) {
        vaccineContainer.innerHTML =
            '<p class="error-message">Database connection is unavailable.</p>';

        console.error("Supabase client not found.");
        return;
    }

    // Fetch active vaccines
    const { data, error } = await window.supabaseClient
        .from("vaccines")
        .select("id, name, description, eligible_group, dose_information")
        .eq("is_active", true)
        .order("id", { ascending: true });

    if (error) {
        console.error("Error loading vaccines:", error);

        vaccineContainer.innerHTML =
            '<p class="error-message">Unable to load vaccines. Please refresh the page.</p>';

        return;
    }

    if (!data || data.length === 0) {
        vaccineContainer.innerHTML =
            '<p class="empty-message">No vaccines are currently available.</p>';

        return;
    }

    // Clear loading message
    vaccineContainer.innerHTML = "";

    // Create vaccine cards
    data.forEach((vaccine) => {

        const card = document.createElement("article");
        card.className = "vaccine-card";

        const name = document.createElement("h3");
        name.textContent = vaccine.name;

        const description = document.createElement("p");
        description.textContent = vaccine.description;

        const eligible = document.createElement("p");
        eligible.className = "vaccine-detail";
        eligible.textContent =
            "Eligible group: " +
            (vaccine.eligible_group || "Not specified");

        const dose = document.createElement("p");
        dose.className = "vaccine-detail";
        dose.textContent =
            "Dose information: " +
            (vaccine.dose_information || "Not specified");

        card.appendChild(name);
        card.appendChild(description);
        card.appendChild(eligible);
        card.appendChild(dose);

        vaccineContainer.appendChild(card);

    });

});
