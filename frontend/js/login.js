document.addEventListener("DOMContentLoaded", () => {
    const form = document.getElementById("login-form");
    const errorElement = document.getElementById("login-error");
    const submitButton = document.getElementById("login-submit");

    form.addEventListener("submit", async event => {
        event.preventDefault();
        errorElement.hidden = true;
        errorElement.textContent = "";
        submitButton.disabled = true;
        submitButton.textContent = "Signing in...";

        const login = form.elements.login.value.trim();
        const password = form.elements.password.value;

        try {
            const response = await fetch(`${API_BASE_URL}/auth/login`, {
                method: "POST",
                credentials: "include",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ login, password })
            });

            const payload = await response.json().catch(() => ({}));
            if (!response.ok) {
                throw new Error(payload.detail || "Unable to sign in. Check your credentials.");
            }

            window.location.replace("index.html");
        } catch (error) {
            errorElement.textContent = error.message || "Connection error. Please try again.";
            errorElement.hidden = false;
        } finally {
            submitButton.disabled = false;
            submitButton.textContent = "Sign in";
        }
    });
});
