document.addEventListener("DOMContentLoaded", async () => {
    try {
        const authenticated = await AUTH_READY;
        if (!authenticated) return;

        const response = await apiFetch(`${API_BASE_URL}/auth/me`);
        if (!response.ok) throw new Error("Could not load account information.");
        const user = await response.json();

        document.getElementById("settings-user-name").textContent = user.name;
        document.getElementById("settings-user-login").textContent = user.login;
        document.getElementById("settings-user-role").textContent = user.role;

        document.getElementById("logout-button")?.addEventListener("click", async () => {
            const button = document.getElementById("logout-button");
            button.disabled = true;
            button.textContent = "Signing out...";
            try {
                await fetch(`${API_BASE_URL}/auth/logout`, {
                    method: "POST",
                    credentials: "include"
                });
            } finally {
                window.location.replace("login.html");
            }
        });
    } catch (error) {
        console.error(error);
    }
});
