import { useCallback, useEffect, useRef, useState } from 'react'
import {
  Bot,
  Loader2,
  MessageSquarePlus,
  Send,
  Sparkles,
  Trash2,
  User as UserIcon,
} from 'lucide-react'
import {
  createChatConversation,
  deleteChatConversation,
  fetchChatConversation,
  fetchChatConversations,
  getApiErrorMessage,
  sendChatMessage,
} from '../api/client'
import { CareerSubNav } from '../components/CareerSubNav'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { WorkspaceShell } from '../components/WorkspaceShell'
import { AlertBanner, Card } from '../components/ui/PagePrimitives'

const STARTER_PROMPTS = [
  'Which job role is most suitable for me?',
  'What should I learn next?',
  'How can I improve my resume?',
  'What should I focus on this week?',
  'How can I improve my interview performance?',
]

export function CareerChat() {
  const messagesEndRef = useRef(null)

  const [conversations, setConversations] = useState([])
  const [activeConv, setActiveConv] = useState(null)
  const [messageInput, setMessageInput] = useState('')
  const [followUps, setFollowUps] = useState([])
  const [referencedAreas, setReferencedAreas] = useState([])

  const [isLoadingInit, setIsLoadingInit] = useState(true)
  const [isCreating, setIsCreating] = useState(false)
  const [isSending, setIsSending] = useState(false)
  const [pendingDeleteConv, setPendingDeleteConv] = useState(null)
  const [deletingId, setDeletingId] = useState(null)
  const [errorMessage, setErrorMessage] = useState('')

  const refreshConversations = useCallback(async () => {
    const list = await fetchChatConversations()
    setConversations(list)
    return list
  }, [])

  useEffect(() => {
    let active = true
    fetchChatConversations()
      .then(async (list) => {
        if (!active) return
        setConversations(list)
        if (list.length > 0) {
          const detail = await fetchChatConversation(list[0].id)
          if (active) setActiveConv(detail)
        }
      })
      .catch((err) => {
        if (!active) return
        setErrorMessage(
          getApiErrorMessage(err, 'Failed to load chat conversations.')
        )
      })
      .finally(() => {
        if (active) setIsLoadingInit(false)
      })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [activeConv?.messages?.length, isSending])

  const handleNewConversation = async () => {
    setErrorMessage('')
    setIsCreating(true)
    try {
      const created = await createChatConversation()
      setActiveConv(created)
      setFollowUps([])
      setReferencedAreas([])
      await refreshConversations()
    } catch (err) {
      setErrorMessage(
        getApiErrorMessage(err, 'Could not start a new conversation.')
      )
    } finally {
      setIsCreating(false)
    }
  }

  const handleSelectConversation = async (convId) => {
    setErrorMessage('')
    setFollowUps([])
    setReferencedAreas([])
    try {
      const detail = await fetchChatConversation(convId)
      setActiveConv(detail)
    } catch (err) {
      setErrorMessage(
        getApiErrorMessage(err, 'Could not load selected conversation.')
      )
    }
  }

  const requestDeleteConversation = (event, conv) => {
    event.stopPropagation()
    setPendingDeleteConv(conv)
  }

  const confirmDeleteConversation = async () => {
    if (!pendingDeleteConv) return
    const convId = pendingDeleteConv.id
    setErrorMessage('')
    setDeletingId(convId)
    try {
      await deleteChatConversation(convId)
      const remaining = conversations.filter((c) => c.id !== convId)
      setConversations(remaining)
      if (activeConv?.id === convId) {
        if (remaining.length > 0) {
          const nextDetail = await fetchChatConversation(remaining[0].id)
          setActiveConv(nextDetail)
        } else {
          setActiveConv(null)
        }
      }
      setPendingDeleteConv(null)
    } catch (err) {
      setErrorMessage(
        getApiErrorMessage(err, 'Failed to delete conversation.')
      )
    } finally {
      setDeletingId(null)
    }
  }

  const sendMessageText = async (rawText) => {
    const cleaned = rawText.trim()
    setErrorMessage('')
    if (!cleaned) {
      setErrorMessage('Please enter a message before sending.')
      return
    }
    if (cleaned.length > 2000) {
      setErrorMessage('Message cannot exceed 2000 characters.')
      return
    }

    setIsSending(true)
    try {
      let targetConvId = activeConv?.id
      if (!targetConvId) {
        const created = await createChatConversation()
        targetConvId = created.id
        setActiveConv(created)
      }

      const res = await sendChatMessage(targetConvId, cleaned)
      setMessageInput('')
      setReferencedAreas(res.referenced_profile_areas || [])
      setFollowUps(res.suggested_follow_ups || [])

      setActiveConv((prev) => {
        const prevMessages = prev?.id === targetConvId ? prev.messages || [] : []
        return {
          ...res.conversation,
          messages: [...prevMessages, res.user_message, res.assistant_message],
        }
      })
      await refreshConversations()
    } catch (err) {
      setErrorMessage(
        getApiErrorMessage(err, 'Failed to get a response from Career Assistant.')
      )
    } finally {
      setIsSending(false)
    }
  }

  const handleSubmit = (event) => {
    event.preventDefault()
    sendMessageText(messageInput)
  }

  return (
    <WorkspaceShell subtitle="AI Career Chat Assistant">
      <CareerSubNav />

      <AlertBanner type="error" message={errorMessage} />

      <div className="grid gap-6 lg:grid-cols-12">
        <Card padding="p-4" className="lg:col-span-4">
          <button
            type="button"
            onClick={handleNewConversation}
            disabled={isCreating || isSending}
            className="cp-btn-primary mb-4 flex w-full items-center justify-center gap-2 px-4 py-2.5 text-xs"
          >
            {isCreating ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <MessageSquarePlus className="h-4 w-4" />
            )}
            <span>New Conversation</span>
          </button>

          <h2 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
            Conversations
          </h2>

          {isLoadingInit ? (
            <div className="flex items-center gap-2 py-4 text-xs text-[var(--text-muted)]">
              <Loader2 className="h-4 w-4 animate-spin text-indigo-500" />
              <span>Loading conversations...</span>
            </div>
          ) : conversations.length === 0 ? (
            <p className="py-3 text-xs text-[var(--text-muted)]">
              No conversations yet. Send a message or start a new chat.
            </p>
          ) : (
            <ul className="space-y-2">
              {conversations.map((conv) => {
                const isSelected = activeConv?.id === conv.id
                return (
                  <li key={conv.id}>
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => handleSelectConversation(conv.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault()
                          handleSelectConversation(conv.id)
                        }
                      }}
                      className={`flex cursor-pointer items-center justify-between gap-2 rounded-xl border px-3 py-2.5 transition ${
                        isSelected
                          ? 'border-indigo-500 bg-[var(--accent-soft)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-hover)]'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-[var(--text-primary)]">
                          {conv.title}
                        </p>
                        <p className="text-[11px] text-[var(--text-muted)]">
                          {conv.message_count} messages
                        </p>
                      </div>

                      <button
                        type="button"
                        aria-label={`Delete conversation ${conv.title}`}
                        disabled={deletingId === conv.id}
                        onClick={(e) => requestDeleteConversation(e, conv)}
                        className="rounded-lg p-1 text-[var(--text-muted)] transition hover:bg-rose-500/10 hover:text-rose-600 dark:hover:text-rose-400 disabled:opacity-50"
                      >
                        {deletingId === conv.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </Card>

        <section className="cp-card flex min-h-[540px] flex-col overflow-hidden lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-5 py-4">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent-text)]">
                <Bot className="h-5 w-5" />
              </div>
              <div>
                <h1 className="text-sm font-bold text-[var(--text-primary)]">
                  {activeConv?.title || 'AI Career Assistant'}
                </h1>
                <p className="text-[11px] text-[var(--text-muted)]">
                  Grounded in your CareerPilot AI profile data
                </p>
              </div>
            </div>

            {referencedAreas.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {referencedAreas.map((area, idx) => (
                  <span
                    key={`ref-${idx}`}
                    className="rounded-full border border-indigo-500/25 bg-[var(--accent-soft)] px-2.5 py-0.5 text-[10px] font-semibold text-[var(--accent-text)]"
                  >
                    Used: {area}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="flex-1 space-y-4 overflow-y-auto p-5">
            {!activeConv || activeConv.messages.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center py-8 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent-text)]">
                  <Sparkles className="h-6 w-6" />
                </div>
                <h2 className="mt-4 text-base font-bold text-[var(--text-primary)]">
                  Ask Anything About Your Career Preparation
                </h2>
                <p className="mt-1.5 max-w-md text-xs leading-relaxed text-[var(--text-muted)]">
                  Your assistant reads your saved resume analysis, job matches,
                  skill gaps, roadmap progress, and mock interview feedback.
                </p>

                <div className="mt-6 flex max-w-xl flex-wrap justify-center gap-2">
                  {STARTER_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      disabled={isSending}
                      onClick={() => sendMessageText(prompt)}
                      className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3.5 py-2 text-xs font-medium text-[var(--text-secondary)] transition hover:border-indigo-500/50 hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] disabled:opacity-50"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <>
                {activeConv.messages.map((msg) => {
                  const isUser = msg.role === 'user'
                  return (
                    <div
                      key={msg.id}
                      className={`flex gap-3 ${
                        isUser ? 'justify-end' : 'justify-start'
                      }`}
                    >
                      {!isUser && (
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent-text)]">
                          <Bot className="h-4 w-4" />
                        </div>
                      )}

                      <div
                        className={`max-w-[82%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap shadow-xs ${
                          isUser
                            ? 'bg-gradient-to-br from-indigo-600 to-violet-600 text-white'
                            : 'border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-primary)]'
                        }`}
                      >
                        {msg.content}
                      </div>

                      {isUser && (
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
                          <UserIcon className="h-4 w-4" />
                        </div>
                      )}
                    </div>
                  )
                })}

                {isSending && (
                  <div className="flex items-center gap-3">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent-text)]">
                      <Bot className="h-4 w-4" />
                    </div>
                    <div className="cp-card-subtle flex items-center gap-2 px-4 py-3 text-xs text-[var(--text-muted)]">
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-500" />
                      <span>Thinking based on your career profile...</span>
                    </div>
                  </div>
                )}

                {!isSending && followUps.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-2">
                    {followUps.map((q, idx) => (
                      <button
                        key={`fu-${idx}`}
                        type="button"
                        onClick={() => sendMessageText(q)}
                        className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-1.5 text-xs font-medium text-[var(--accent-text)] transition hover:border-indigo-500 hover:bg-[var(--accent-soft)]"
                      >
                        {q}
                      </button>
                    ))}
                  </div>
                )}
              </>
            )}
            <div ref={messagesEndRef} />
          </div>

          <form
            onSubmit={handleSubmit}
            className="border-t border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4"
          >
            <div className="flex flex-col gap-2 sm:flex-row sm:gap-2.5">
              <input
                id="career-chat-input"
                type="text"
                maxLength={2000}
                value={messageInput}
                onChange={(e) => setMessageInput(e.target.value)}
                disabled={isSending}
                placeholder="Ask about your career path, resume, skill gaps, or interview readiness..."
                className="cp-input min-w-0 flex-1 px-4 py-2.5 disabled:opacity-60"
              />
              <button
                type="submit"
                disabled={isSending || !messageInput.trim()}
                className="cp-btn-primary inline-flex shrink-0 items-center justify-center gap-2 px-4 py-2.5 text-sm"
              >
                {isSending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
                <span>Send</span>
              </button>
            </div>
            <p className="mt-1.5 text-right text-[11px] text-[var(--text-muted)]">
              {messageInput.length}/2000 characters
            </p>
          </form>
        </section>
      </div>

      <ConfirmDialog
        isOpen={Boolean(pendingDeleteConv)}
        title="Delete Conversation?"
        message={`Are you sure you want to delete "${pendingDeleteConv?.title || ''}" and all its messages?`}
        confirmLabel="Delete Conversation"
        isProcessing={Boolean(deletingId)}
        onConfirm={confirmDeleteConversation}
        onCancel={() => setPendingDeleteConv(null)}
      />
    </WorkspaceShell>
  )
}
