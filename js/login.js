
const loginForm = document.getElementById("loginForm");
const message = document.getElementById("message");
const loginButton = document.getElementById("loginButton");

loginForm.addEventListener("submit", async function (event) {
    event.preventDefault();

    const email = document.getElementById("email").value.trim();
    const password = document.getElementById("password").value;

    message.textContent = "";
    message.className = "";

    loginButton.disabled = true;
    loginButton.textContent = "Logging in...";

    try {
        // Step 1: Authenticate user
        const { data: authData, error: authError } =
            await window.supabaseClient.auth.signInWithPassword({
                email,
                password
            });

        if (authError) throw authError;

        const user = authData.user;

        // Step 2: Get user's role from profiles table
        const { data: profile, error: profileError } =
            await window.supabaseClient
                .from("profiles")
                .select("role")
                .eq("id", user.id)
                .single();

        if (profileError || !profile) {
            await window.supabaseClient.auth.signOut();
            throw new Error("Unable to verify your account role. Please contact the administrator.");
        }

        // Step 3: Redirect according to role
        if (profile.role === "admin") {
            message.textContent = "Admin login successful!";
            message.className = "success";

            window.location.href = "admin.html";

        } else if (profile.role === "patient") {
            message.textContent = "Patient login successful!";
            message.className = "success";

            window.location.href = "dashboard.html";

        } else {
            await window.supabaseClient.auth.signOut();
            throw new Error("You do not have permission to access this application.");
        }

    } catch (error) {
        message.textContent = error.message;
        message.className = "error";
    } finally {
        loginButton.disabled = false;
        loginButton.textContent = "Login";
    }
});
