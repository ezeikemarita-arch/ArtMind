import { useEffect, useState } from "react";
import { Alert, Button, Col, Container, Form, Row, Spinner } from "react-bootstrap";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { apiRequest } from "../api.js";

const copy = {
  login: {
    eyebrow: "Welcome back",
    title: "Sign in to ArtMind",
    text: "Save favourites, revisit discoveries, and pick up where you left off.",
    submit: "Sign in",
  },
  register: {
    eyebrow: "Join ArtMind",
    title: "Create your account",
    text: "Build a personal collection and get art recommendations shaped by your taste.",
    submit: "Create account",
  },
  forgot: {
    eyebrow: "Account help",
    title: "Reset your password",
    text: "Enter your email and we'll send a password reset link.",
    submit: "Send reset link",
  },
  reset: {
    eyebrow: "Secure your account",
    title: "Choose a new password",
    text: "Use a password you haven't used before. You'll be able to sign in right after.",
    submit: "Save password",
  },
};

export default function AuthPage({ mode = "login", resetToken = "", user, onAuthenticated }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const next = searchParams.get("next") || "/";
  const active = copy[mode] || copy.login;

  useEffect(() => {
    setError("");
    setMessage("");
    setPassword("");
  }, [mode]);

  useEffect(() => {
    if (user && (mode === "login" || mode === "register")) {
      navigate(next, { replace: true });
    }
  }, [user, mode, navigate, next]);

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
        await onAuthenticated(result.user, next);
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
        navigate("/signin", { replace: true });
      }
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <Container className="auth-page">
      <Row className="auth-page-grid g-4 align-items-stretch">
        <Col lg={6}>
          <div className="auth-showcase">
            <p className="eyebrow">ArtMind</p>
            <h1>{active.title}</h1>
            <p className="auth-showcase-text">{active.text}</p>
            <div className="auth-showcase-points" aria-label="Highlights">
              <div className="auth-showcase-point">
                <span className="auth-showcase-mark" aria-hidden="true"></span>
                <div>
                  <strong>Save what moves you</strong>
                  <p>Keep favourite paintings in one personal space.</p>
                </div>
              </div>
              <div className="auth-showcase-point">
                <span className="auth-showcase-mark" aria-hidden="true"></span>
                <div>
                  <strong>Discover with intention</strong>
                  <p>Explore by colour, style, subject, and visual mood.</p>
                </div>
              </div>
              <div className="auth-showcase-point">
                <span className="auth-showcase-mark" aria-hidden="true"></span>
                <div>
                  <strong>Pick up where you left off</strong>
                  <p>Your dashboard and recent views stay close at hand.</p>
                </div>
              </div>
            </div>
          </div>
        </Col>
        <Col lg={6}>
          <div className="auth-card">
            <p className="eyebrow mb-2">{active.eyebrow}</p>
            <h2 className="auth-card-title">{mode === "login" ? "Sign in" : mode === "register" ? "Create account" : mode === "forgot" ? "Password reset" : "New password"}</h2>
            <p className="auth-card-subtitle">
              {mode === "login" ? "Use your ArtMind account to continue." : mode === "register" ? "It only takes a moment." : mode === "forgot" ? "We'll email you a reset link if the account exists." : "Enter your new password below."}
            </p>

            {error && <Alert variant="danger" className="mb-3">{error}</Alert>}
            {message && <Alert variant="success" className="mb-3">{message}</Alert>}

            <Form onSubmit={submit} className="auth-form">
              {mode === "register" && (
                <Form.Group className="mb-3" controlId="auth-name">
                  <Form.Label>Name</Form.Label>
                  <Form.Control autoComplete="name" maxLength={120} onChange={(e) => setName(e.target.value)} required value={name} placeholder="Your name" />
                </Form.Group>
              )}

              {(mode === "register" || mode === "login" || mode === "forgot") && (
                <Form.Group className="mb-3" controlId="auth-email">
                  <Form.Label>Email</Form.Label>
                  <Form.Control autoComplete="email" maxLength={255} onChange={(e) => setEmail(e.target.value)} required type="email" value={email} placeholder="you@example.com" />
                </Form.Group>
              )}

              {(mode === "register" || mode === "login" || mode === "reset") && (
                <Form.Group className="mb-3" controlId="auth-password">
                  <div className="d-flex justify-content-between align-items-center gap-2">
                    <Form.Label className="mb-0">{mode === "reset" ? "New password" : "Password"}</Form.Label>
                    {mode === "login" && <Link className="auth-inline-link" to="/forgot-password">Forgot password?</Link>}
                  </div>
                  <Form.Control autoComplete={mode === "login" ? "current-password" : "new-password"} minLength={10} onChange={(e) => setPassword(e.target.value)} required type="password" value={password} placeholder={mode === "login" ? "Enter your password" : "At least 10 characters"} className="mt-2" />
                  {mode !== "login" && <Form.Text className="text-muted">Use at least 10 characters.</Form.Text>}
                </Form.Group>
              )}

              <Button className="w-100 auth-submit" disabled={loading} type="submit">
                {loading ? <><Spinner size="sm" animation="border" className="me-2" />Please wait...</> : active.submit}
              </Button>
            </Form>

            <div className="auth-alt">
              {mode === "login" && (
                <p>New to ArtMind? <Link to={`/register${next !== "/" ? `?next=${encodeURIComponent(next)}` : ""}`}>Create an account</Link></p>
              )}
              {mode === "register" && (
                <p>Already have an account? <Link to={`/signin${next !== "/" ? `?next=${encodeURIComponent(next)}` : ""}`}>Sign in</Link></p>
              )}
              {(mode === "forgot" || mode === "reset") && (
                <p><Link to="/signin">Back to sign in</Link></p>
              )}
            </div>
          </div>
        </Col>
      </Row>
    </Container>
  );
}
