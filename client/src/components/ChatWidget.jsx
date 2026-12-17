import { useEffect, useRef, useState } from "react";
import { Badge, Button, Form, Offcanvas, Spinner } from "react-bootstrap";
import { Link } from "react-router-dom";
import { apiRequest, paintingImageUrl } from "../api.js";
import { trackEvent } from "../analytics.js";
import { IconArrowRight } from "./Icons.jsx";

const welcomeMessage = {
  id: "welcome",
  role: "assistant",
  content: "Hello! I can help you explore painting styles, artists, techniques, and works in the ArtMind catalogue.",
};
const starterPrompts = [
  "Find oil paintings with nature themes",
  "Show me blue landscape paintings",
  "Explain the impasto technique",
];

function getChatTopic(message) {
  if (/\b(dashboard|navigate|navigation|open|go to|where can i)\b/i.test(message)) {
    return "navigation";
  }
  if (/\b(technique|brush|paint|glazing|impasto|underpainting)\b/i.test(message)) {
    return "technique";
  }
  if (/\b(artist|painter|who painted|who is)\b/i.test(message)) return "artist";
  if (/\b(style|impressionism|realism|baroque|abstract|renaissance|cubism)\b/i.test(message)) {
    return "style";
  }
  if (/\b(find|show|search|recommend|similar|painting|artwork|gallery)\b/i.test(message)) {
    return "find_artwork";
  }
  return "other";
}

function createAnonymousId() {
  return window.crypto?.randomUUID ? window.crypto.randomUUID() : "";
}

export default function ChatWidget() {
  const [isOpen, setIsOpen] = useState(false);
  const [anonymousId] = useState(createAnonymousId);
  const [sessionId, setSessionId] = useState("");
  const [messages, setMessages] = useState([welcomeMessage]);
  const [draft, setDraft] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState("");
  const messageEndRef = useRef(null);

  useEffect(() => {
    messageEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, isSending]);

  async function sendMessage(event, prompt) {
    event?.preventDefault();
    const content = (prompt ?? draft).trim();
    if (!content || isSending) return;
    if (!anonymousId) {
      setError("This browser cannot create a secure chat session. Please use an up-to-date browser.");
      return;
    }

    setError("");
    setDraft("");
    setIsSending(true);
    setMessages((current) => [
      ...current,
      { id: window.crypto.randomUUID(), role: "user", content },
    ]);

    const history = messages
      .filter((message) => message.id !== "welcome")
      .slice(-8)
      .map(({ role, content: messageContent }) => ({ role, content: messageContent }));

    try {
      const result = await apiRequest("/api/chat", {
        method: "POST",
        body: JSON.stringify({
          anonymousId,
          sessionId,
          message: content,
          history,
        }),
      });
      void trackEvent("chat_topic", { topic: getChatTopic(content) });
      setSessionId(result.sessionId);
      setMessages((current) => [
        ...current,
        {
          id: window.crypto.randomUUID(),
          role: "assistant",
          content: result.answer,
          paintings: result.paintings,
          links: result.links,
          usedFallback: result.usedFallback,
        },
      ]);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setIsSending(false);
    }
  }

  function startNewConversation() {
    setSessionId("");
    setMessages([welcomeMessage]);
    setDraft("");
    setError("");
  }

  return (
    <>
      <Button
        className="chat-launcher"
        aria-label={isOpen ? "Close ArtMind assistant" : "Open ArtMind assistant"}
        aria-expanded={isOpen}
        onClick={() => setIsOpen(true)}
      >
        Ask ArtMind
      </Button>

      <Offcanvas
        show={isOpen}
        onHide={() => setIsOpen(false)}
        placement="end"
        className="chat-panel"
        aria-labelledby="artmind-chat-title"
      >
        <Offcanvas.Header closeButton>
          <div>
            <Offcanvas.Title id="artmind-chat-title">ArtMind assistant</Offcanvas.Title>
            <p className="chat-subtitle">Answers grounded in the painting catalogue</p>
          </div>
        </Offcanvas.Header>
        <Offcanvas.Body className="chat-body">
          <div className="chat-messages" aria-live="polite">
            {messages.map((message) => (
              <div
                className={`chat-message chat-message-${message.role}`}
                key={message.id}
              >
                <p>{message.content}</p>
                {message.usedFallback && (
                  <Badge bg="secondary" className="chat-fallback-badge">
                    Catalogue fallback
                  </Badge>
                )}
                {message.paintings?.length > 0 && (
                  <div className="chat-painting-results">
                    {message.paintings.map((painting) => (
                      <Link
                        className="chat-painting-link"
                        key={painting.id}
                        to={`/paintings/${painting.id}`}
                        onClick={() => setIsOpen(false)}
                      >
                        {painting.image_url && (
                          <img
                            src={paintingImageUrl(painting.image_url)}
                            alt=""
                            loading="lazy"
                          />
                        )}
                        <span>
                          <strong>{painting.title}</strong>
                          {painting.artist_name && <small>{painting.artist_name}</small>}
                        </span>
                      </Link>
                    ))}
                  </div>
                )}
                {message.links?.length > 0 && (
                  <div className="chat-navigation-links">
                    {message.links.map((link) => (
                      <Link
                        className="chat-navigation-link"
                        key={link.path}
                        onClick={() => setIsOpen(false)}
                        to={link.path}
                      >
                        <span>{link.label}</span>
                        <IconArrowRight size={14} className="chat-link-arrow" />
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            ))}
            {isSending && (
              <div className="chat-loading" role="status">
                <Spinner animation="border" size="sm" />
                <span>Searching the catalogue...</span>
              </div>
            )}
            <div ref={messageEndRef} />
          </div>

          {messages.length === 1 && (
            <div className="chat-starter-prompts" aria-label="Suggested questions">
              {starterPrompts.map((prompt) => (
                <Button
                  key={prompt}
                  variant="outline-secondary"
                  size="sm"
                  disabled={isSending}
                  onClick={() => void sendMessage(null, prompt)}
                >
                  {prompt}
                </Button>
              ))}
            </div>
          )}

          {error && <div className="chat-error" role="alert">{error}</div>}

          <Form className="chat-form" onSubmit={(event) => void sendMessage(event)}>
            <Form.Label htmlFor="artmind-chat-input" className="visually-hidden">
              Ask about painting styles, artists, techniques, or catalogue works
            </Form.Label>
            <Form.Control
              id="artmind-chat-input"
              as="textarea"
              rows={2}
              maxLength={500}
              placeholder="Ask about paintings or art..."
              value={draft}
              disabled={isSending}
              onChange={(event) => setDraft(event.target.value)}
            />
            <div className="chat-form-actions">
              <Button
                variant="link"
                size="sm"
                className="chat-new-button"
                onClick={startNewConversation}
                disabled={isSending}
              >
                New chat
              </Button>
              <Button type="submit" disabled={isSending || !draft.trim()}>
                Send
              </Button>
            </div>
          </Form>
        </Offcanvas.Body>
      </Offcanvas>
    </>
  );
}
