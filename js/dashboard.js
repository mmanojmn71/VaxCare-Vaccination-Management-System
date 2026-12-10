
async function loadDashboard() {
    const { data: { user }, error } =
        await window.supabaseClient.auth.getUser();

    if (error || !user) {
        window.location.replace("login.html");
        return;
    }

    const { data: profile, error: profileError } =
        await window.supabaseClient
            .from("profiles")
            .select("full_name, role")
            .eq("id", user.id)
            .single();

    if (profileError || !profile) {
        document.getElementById("welcome").textContent =
            "Your profile could not be loaded.";
        return;
    }

    if (profile.role !== "patient") {
        document.getElementById("welcome").textContent =
            "This account does not have patient access.";
        await window.supabaseClient.auth.signOut();
        window.location.replace("login.html");
        return;
    }

    document.getElementById("welcome").textContent =
        "Welcome, " + profile.full_name + "!";
}

document.getElementById("logoutButton").addEventListener(
    "click",
    async function () {
        const { error } = await window.supabaseClient.auth.signOut();

        if (error) {
            alert(error.message);
            return;
        }

        window.location.replace("login.html");
    }
);

loadDashboard();
