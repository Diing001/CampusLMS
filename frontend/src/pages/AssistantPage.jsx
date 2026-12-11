import { useCallback, useEffect, useRef, useState } from 'react'
import api, { getErrorMessage } from '../api/client'

const suggestions = [
  'Help me understand a difficult course topic',
  'Help me plan a research project',
  'How can I evaluate whether a source is credible?',
]

export default function AssistantPage() {
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState('')
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)
  const [historyLoading, setHistoryLoading] = useState(true)
  const [historyError, setHistoryError] = useState('')
  const conversationEnd = useRef(null)

  const fetchHistory = useCallback(async () => {
    const { data } = await api.get('/chat/history')
    return data.messages
  }, [])

  useEffect(() => {
    let active = true
    fetchHistory()
      .then((loadedMessages) => {
        if (active) setMessages(loadedMessages)
      })
      .catch((requestError) => {
        if (active) setHistoryError(getErrorMessage(requestError))
      })
      .finally(() => {
        if (active) setHistoryLoading(false)
      })

    return () => {
      active = false
    }
  }, [fetchHistory])

  useEffect(() => {
    conversationEnd.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages, sending])

  async function sendMessage(event) {
    event.preventDefault()
    const content = input.trim()
    if (!content || sending || historyLoading || historyError) return

    const conversation = [...messages, { role: 'user', content }]
    setMessages(conversation)
    setInput('')
    setError('')
    setSending(true)

    try {
      const { data } = await api.post('/chat', { messages: conversation.slice(-12) })
      setMessages((current) => [...current, { role: 'assistant', content: data.answer }])
    } catch (requestError) {
      setError(getErrorMessage(requestError))
    } finally {
      setSending(false)
    }
  }

  async function loadHistory() {
    setHistoryLoading(true)
    setHistoryError('')
    try {
      setMessages(await fetchHistory())
    } catch (requestError) {
      setHistoryError(getErrorMessage(requestError))
    } finally {
      setHistoryLoading(false)
    }
  }

  function setSuggestion(suggestion) {
    setInput(suggestion)
  }

  return (
    <div className="page-stack assistant-page">
      <section className="page-intro assistant-intro">
        <div>
          <span className="eyebrow">YOUR LEARNING COMPANION</span>
          <h1>Inua AI</h1>
          <p>Ask about your campus courses or get help exploring a research topic.</p>
        </div>
      </section>

      <section className="assistant-panel" aria-label="AI chat">
        <div className="assistant-messages" aria-live="polite">
          {historyLoading ? (
            <div className="assistant-history-status" role="status">Loading your recent conversation…</div>
          ) : historyError ? (
            <div className="assistant-history-error" role="alert">
              <span>Could not load your recent conversation: {historyError}</span>
              <button type="button" onClick={loadHistory}>Try again</button>
            </div>
          ) : messages.length === 0 ? (
            <div className="assistant-welcome">
              <span className="assistant-mark" aria-hidden="true">✦</span>
              <h2>What would you like to learn?</h2>
              <p>I can help explain topics, plan research, and find relevant information about your courses.</p>
              <div className="assistant-suggestions">
                {suggestions.map((suggestion) => (
                  <button key={suggestion} type="button" onClick={() => setSuggestion(suggestion)}>
                    {suggestion}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((message, index) => (
              <div className={`assistant-message assistant-message-${message.role}`} key={`${index}-${message.role}`}>
                <span className="assistant-message-label">{message.role === 'user' ? 'You' : 'Inua AI'}</span>
                <p>{message.content}</p>
              </div>
            ))
          )}
          {sending && <div className="assistant-thinking" role="status"><span className="spinner" /> Thinking…</div>}
          {error && <div className="assistant-error" role="alert">{error}</div>}
          <div ref={conversationEnd} />
        </div>

        <form className="assistant-composer" onSubmit={sendMessage}>
          <label className="sr-only" htmlFor="assistant-prompt">Your message</label>
          <textarea
            id="assistant-prompt"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault()
                event.currentTarget.form.requestSubmit()
              }
            }}
            placeholder="Ask a question or explore an idea…"
            maxLength={2500}
            rows={2}
            disabled={sending || historyLoading || Boolean(historyError)}
          />
          <button className="button button-primary" type="submit" disabled={sending || historyLoading || Boolean(historyError) || !input.trim()}>
            {historyLoading ? 'Loading…' : sending ? 'Sending…' : 'Send'}
          </button>
          <span className="assistant-disclaimer">AI can make mistakes. Verify important facts and sources.</span>
        </form>
      </section>
    </div>
  )
}
