import { useState } from "react";
import { Alert, Button, Form, Modal, Spinner } from "react-bootstrap";
import { apiRequest } from "../api.js";

const headings = {
  login: "Welcome back",
  register: "Create an account",
  forgot: "Reset your password",
  reset: "Choose a new password",
};

export default function AuthModal({
  mode: initialMode,
  resetToken,
  onAuthenticated,
  onClose,
}) {
  const [mode, setMode] = useState(initialMode);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setError("");
    setMessage("");
    setLoading(true);

    try {
      if (mode === "login" || mode === "register") {
        const path = mode === "login" ? "/api/auth/login" : "/api/auth/register";
        const result = await apiRequest(path, {
          method: "POST",
          body: JSON.stringify({ name, email, password }),
        });
        await onAuthenticated(result.user);
        onClose();
        return;
      }

      if (mode === "forgot") {
        const result = await apiRequest("/api/auth/password-reset/request", {
          method: "POST",
          body: JSON.stringify({ email }),
        });
        setMessage(result.message);
      } else {
        const result = await apiRequest("/api/auth/password-reset/complete", {
          method: "POST",
          body: JSON.stringify({ token: resetToken, password }),
        });
        setMessage(result.message);
        setPassword("");
        setMode("login");
        window.history.replaceState({}, "", window.location.pathname);
      }
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <Modal show onHide={onClose} centered>
      <Modal.Header closeButton>
        <Modal.Title>{headings[mode]}</Modal.Title>
      </Modal.Header>
      <Modal.Body>
        {error && <Alert variant="danger">{error}</Alert>}
        {message && <Alert variant="success">{message}</Alert>}
        <Form onSubmit={submit}>
          {mode === "register" && (
            <Form.Group className="mb-3" controlId="auth-name">
              <Form.Label>Name</Form.Label>
              <Form.Control
                autoComplete="name"
                maxLength={120}
                onChange={(event) => setName(event.target.value)}
                required
                value={name}
              />
            </Form.Group>
          )}

          {(mode === "register" || mode === "login" || mode === "forgot") && (
            <Form.Group className="mb-3" controlId="auth-email">
              <Form.Label>Email</Form.Label>
              <Form.Control
                autoComplete="email"
                maxLength={255}
                onChange={(event) => setEmail(event.target.value)}
                required
                type="email"
                value={email}
              />
            </Form.Group>
          )}

          {(mode === "register" || mode === "login" || mode === "reset") && (
            <Form.Group className="mb-3" controlId="auth-password">
              <Form.Label>{mode === "reset" ? "New password" : "Password"}</Form.Label>
              <Form.Control
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                minLength={10}
                onChange={(event) => setPassword(event.target.value)}
                required
                type="password"
                value={password}
              />
              {mode !== "login" && (
                <Form.Text>Use at least 10 characters.</Form.Text>
              )}
            </Form.Group>
          )}

          <Button className="w-100" disabled={loading} type="submit">
            {loading ? <Spinner size="sm" /> : mode === "forgot" ? "Send reset link" : mode === "reset" ? "Save password" : mode === "register" ? "Create account" : "Sign in"}
          </Button>
        </Form>

        <div className="auth-links">
          {mode === "login" && (
            <>
              <Button variant="link" onClick={() => setMode("forgot")}>Forgot password?</Button>
              <Button variant="link" onClick={() => setMode("register")}>Create an account</Button>
            </>
          )}
          {mode === "register" && (
            <Button variant="link" onClick={() => setMode("login")}>Already registered? Sign in</Button>
          )}
          {mode === "forgot" && (
            <Button variant="link" onClick={() => setMode("login")}>Back to sign in</Button>
          )}
          {mode === "reset" && (
            <Button variant="link" onClick={() => setMode("login")}>Back to sign in</Button>
          )}
        </div>
      </Modal.Body>
    </Modal>
  );
}
