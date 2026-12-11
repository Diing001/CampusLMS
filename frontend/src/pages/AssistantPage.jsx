import { useCallback, useEffect, useRef, useState } from 'react'
import api, { getErrorMessage } from '../api/client'

const suggestions = [
  'Help me understand a difficult course topic',
  'Help me plan a research project',
  'How can I evaluate whether a source is credible?',
]

export default function AssistantPage() {
  const [messages, setMessages] = useState([])
  const [conversations, setConversations] = useState([])
  const [conversationId, setConversationId] = useState('')
  const [input, setInput] = useState('')
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)
  const [historyLoading, setHistoryLoading] = useState(true)
  const [historyError, setHistoryError] = useState('')
  const conversationEnd = useRef(null)

  const fetchConversations = useCallback(async () => {
    const { data } = await api.get('/chat/conversations')
    return data.conversations
  }, [])

  const fetchConversation = useCallback(async (id) => {
    const { data } = await api.get(`/chat/conversations/${id}`)
    return data.conversation
  }, [])

  useEffect(() => {
    let active = true
    fetchConversations()
      .then(async (loadedConversations) => {
        if (!active) return
        setConversations(loadedConversations)
        const latestConversation = loadedConversations[0]
        if (!latestConversation) {
          setConversationId('')
          setMessages([])
          return
        }

        const conversation = await fetchConversation(latestConversation.id)
        if (active) {
          setConversationId(conversation.id)
          setMessages(conversation.messages)
        }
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
  }, [fetchConversations, fetchConversation])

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
      const { data } = await api.post('/chat', {
        conversationId: conversationId || undefined,
        messages: conversation.slice(-12),
      })
      setMessages((current) => [...current, { role: 'assistant', content: data.answer }])
      setConversationId(data.conversation.id)
      setConversations((current) => [
        data.conversation,
        ...current.filter((savedConversation) => savedConversation.id !== data.conversation.id),
      ])
    } catch (requestError) {
      setError(getErrorMessage(requestError))
    } finally {
      setSending(false)
    }
  }

  async function loadConversations() {
    setHistoryLoading(true)
    setHistoryError('')
    try {
      const loadedConversations = await fetchConversations()
      setConversations(loadedConversations)
      const selectedConversation = loadedConversations.find((item) => item.id === conversationId)
        || loadedConversations[0]
      if (!selectedConversation) {
        setConversationId('')
        setMessages([])
        return
      }

      const conversation = await fetchConversation(selectedConversation.id)
      setConversationId(conversation.id)
      setMessages(conversation.messages)
    } catch (requestError) {
      setHistoryError(getErrorMessage(requestError))
    } finally {
      setHistoryLoading(false)
    }
  }

  async function selectConversation(event) {
    const selectedId = event.target.value
    if (!selectedId || selectedId === conversationId) return

    setHistoryLoading(true)
    setHistoryError('')
    setError('')
    try {
      const conversation = await fetchConversation(selectedId)
      setConversationId(conversation.id)
      setMessages(conversation.messages)
      setInput('')
    } catch (requestError) {
      setHistoryError(getErrorMessage(requestError))
    } finally {
      setHistoryLoading(false)
    }
  }

  async function startNewConversation() {
    setHistoryLoading(true)
    setHistoryError('')
    setError('')
    try {
      const { data } = await api.post('/chat/conversations')
      setConversations((current) => [data.conversation, ...current])
      setConversationId(data.conversation.id)
      setMessages([])
      setInput('')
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
        <div className="assistant-history-toolbar">
          <label htmlFor="assistant-conversation">Saved conversations</label>
          <select
            id="assistant-conversation"
            value={conversationId}
            onChange={selectConversation}
            disabled={historyLoading || conversations.length === 0}
          >
            <option value="" disabled>
              {conversations.length ? 'Choose a conversation' : 'No saved conversations yet'}
            </option>
            {conversations.map((conversation) => (
              <option key={conversation.id} value={conversation.id}>{conversation.title}</option>
            ))}
          </select>
          <button
            className="button button-secondary"
            type="button"
            onClick={startNewConversation}
            disabled={historyLoading || sending}
          >
            New conversation
          </button>
        </div>
        <div className="assistant-messages" aria-live="polite">
          {historyLoading ? (
            <div className="assistant-history-status" role="status">Loading conversation…</div>
          ) : historyError ? (
            <div className="assistant-history-error" role="alert">
              <span>Could not load your conversations: {historyError}</span>
              <button type="button" onClick={loadConversations}>Try again</button>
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
