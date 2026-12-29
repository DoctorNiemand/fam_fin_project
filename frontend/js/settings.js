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
        document.getElementById("change-password-username").value = user.login;

        document.getElementById("settings-logout-button")?.addEventListener("click", async () => {
            const button = document.getElementById("settings-logout-button");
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

function setupPasswordForm() {
    const form = document.getElementById("change-password-form");
    const status = document.getElementById("change-password-status");
    const button = form.querySelector('button[type="submit"]');

    const showStatus = (message, isError) => {
        status.textContent = message;
        status.classList.toggle("error", isError);
        status.hidden = false;
    };

    form.addEventListener("submit", async event => {
        event.preventDefault();
        const currentPassword = document.getElementById("current-password").value;
        const newPassword = document.getElementById("new-password").value;

        if (newPassword !== document.getElementById("repeat-password").value) {
            showStatus("The new passwords don't match.", true);
            return;
        }

        button.disabled = true;
        status.hidden = true;

        try {
            const response = await apiFetch(`${API_BASE_URL}/auth/change-password`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    current_password: currentPassword,
                    new_password: newPassword
                })
            });
            const payload = await response.json().catch(() => null);

            if (!response.ok) {
                throw new Error(getApiErrorMessage(payload, "Could not change the password."));
            }

            form.reset();
            showStatus("Password changed. Your other devices have been signed out.", false);
        } catch (error) {
            console.error(error);
            showStatus(error.message, true);
        } finally {
            button.disabled = false;
        }
    });
}

document.addEventListener("DOMContentLoaded", setupPasswordForm);
