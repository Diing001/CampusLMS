import { useEffect, useState } from 'react'
import api, { getErrorMessage } from '../api/client'
import { useAuth } from '../auth/useAuth'

function formatDate(value) {
  if (!value) return ''
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))
}

export default function DiscussionPage() {
  const { user } = useAuth()
  const [posts, setPosts] = useState([])
  const [form, setForm] = useState({ title: '', body: '' })
  const [replyForms, setReplyForms] = useState({})
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    api.get('/discussions/posts')
      .then(({ data }) => {
        if (active) setPosts(data.posts)
      })
      .catch((requestError) => {
        if (active) setError(getErrorMessage(requestError))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [])

  async function createPost(event) {
    event.preventDefault()
    setSaving(true)
    setError('')
    try {
      const { data } = await api.post('/discussions/posts', form)
      setPosts((current) => [data.post, ...current])
      setForm({ title: '', body: '' })
    } catch (requestError) {
      setError(getErrorMessage(requestError))
    } finally {
      setSaving(false)
    }
  }

  async function addReply(event, postId) {
    event.preventDefault()
    const body = replyForms[postId]?.trim()
    if (!body) return
    setSaving(true)
    setError('')
    try {
      const { data } = await api.post(`/discussions/posts/${postId}/replies`, { body })
      setPosts((current) => current.map((post) => post.id === postId ? data.post : post))
      setReplyForms((current) => ({ ...current, [postId]: '' }))
    } catch (requestError) {
      setError(getErrorMessage(requestError))
    } finally {
      setSaving(false)
    }
  }

  async function deletePost(postId) {
    setError('')
    try {
      await api.delete(`/discussions/posts/${postId}`)
      setPosts((current) => current.filter((post) => post.id !== postId))
    } catch (requestError) {
      setError(getErrorMessage(requestError))
    }
  }

  return (
    <div className="page-stack student-page discussion-page">
      <section className="page-intro">
        <div>
          <span className="eyebrow">STUDENT COMMUNITY</span>
          <h1>Discussion Group</h1>
          <p>Ask questions, share explanations, and help classmates understand difficult topics.</p>
        </div>
      </section>

      {error && <div className="form-alert" role="alert">{error}</div>}
      <form className="panel discussion-composer" onSubmit={createPost}>
        <div className="panel-heading">
          <div><span className="eyebrow">START A DISCUSSION</span><h3>Share a topic</h3></div>
        </div>
        <div className="discussion-composer-fields">
          <label>Topic title<input value={form.title} onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))} maxLength={120} required placeholder="What would you like to discuss?" /></label>
          <label>Message<textarea value={form.body} onChange={(event) => setForm((current) => ({ ...current, body: event.target.value }))} maxLength={4000} rows={4} required placeholder="Explain what you need help understanding..." /></label>
        </div>
        <div className="learning-editor-actions"><button className="button button-primary" disabled={saving}>{saving ? 'Posting...' : 'Post discussion'}</button></div>
      </form>

      <section className="panel discussion-list" aria-label="Student discussions">
        <div className="panel-heading">
          <div><span className="eyebrow">COMMUNITY CONVERSATIONS</span><h3>Latest discussions</h3></div>
          <span className="count-chip">{posts.length}</span>
        </div>
        {loading ? (
          <div className="table-message"><span className="spinner" /> Loading discussions</div>
        ) : posts.length === 0 ? (
          <div className="empty-state compact-empty">
            <div className="empty-mark">＋</div>
            <strong>No discussions yet</strong>
            <span>Start the first conversation and invite classmates to respond.</span>
          </div>
        ) : (
          <div className="discussion-post-list">
            {posts.map((post) => (
              <article className="discussion-post" key={post.id}>
                <div className="discussion-post-heading">
                  <div className="discussion-author">
                    <span className="discussion-avatar">{post.author.name.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()}</span>
                    <div><strong>{post.author.name}</strong><span>{formatDate(post.createdAt)}</span></div>
                  </div>
                  {post.author.id === user?.id && <button className="row-action row-action-danger" type="button" onClick={() => deletePost(post.id)}>Remove</button>}
                </div>
                <h3>{post.title}</h3>
                <p className="discussion-body">{post.body}</p>
                {post.replies.length > 0 && (
                  <div className="discussion-replies">
                    {post.replies.map((reply) => (
                      <div className="discussion-reply" key={reply.id}>
                        <strong>{reply.author.name}</strong>
                        <span>{formatDate(reply.createdAt)}</span>
                        <p>{reply.body}</p>
                      </div>
                    ))}
                  </div>
                )}
                <form className="discussion-reply-form" onSubmit={(event) => addReply(event, post.id)}>
                  <input
                    value={replyForms[post.id] || ''}
                    onChange={(event) => setReplyForms((current) => ({ ...current, [post.id]: event.target.value }))}
                    maxLength={2000}
                    required
                    placeholder="Write a helpful reply..."
                    aria-label={`Reply to ${post.title}`}
                  />
                  <button className="button button-secondary" type="submit" disabled={saving}>Reply</button>
                </form>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
