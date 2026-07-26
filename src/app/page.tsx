'use client'

import { useState, useEffect, useRef } from 'react'
import { supabase, Message, DailyArchive } from '@/lib/supabase'

export default function Home() {
  const [messages, setMessages] = useState<Message[]>([])
  const [archives, setArchives] = useState<DailyArchive[]>([])
  const [newMessage, setNewMessage] = useState('')
  const [user, setUser] = useState<any>(null)
  const [view, setView] = useState<'chat' | 'archive'>('chat')
  const [loading, setLoading] = useState(true)
  const messagesEndRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    checkUser()
    fetchMessages()
    fetchArchives()

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null)
      setLoading(false)
    })

    const channel = supabase
      .channel('messages')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, (payload) => {
        setMessages((prev) => [...prev, payload.new as Message])
      })
      .subscribe()

    return () => {
      subscription.unsubscribe()
      supabase.removeChannel(channel)
    }
  }, [])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  async function checkUser() {
    const { data: { user } } = await supabase.auth.getUser()
    setUser(user)

    if (user) {
      const { data: profile } = await supabase
        .from('profiles')
        .select('id')
        .eq('id', user.id)
        .single()

      if (!profile) {
        const { error } = await supabase.from('profiles').insert({
          id: user.id,
          username: user.email?.split('@')[0] || `user_${user.id.slice(0, 8)}`,
        })

        if (error) {
          console.error('Failed to create profile:', error)
        }
      }
    }

    setLoading(false)
  }

  async function fetchMessages() {
    const { data: messages } = await supabase
      .from('messages')
      .select('*')
      .eq('channel_id', 'general')
      .order('created_at', { ascending: true })
      .limit(50)

    if (!messages) return

    const userIds = [...new Set(messages.map((m) => m.user_id).filter(Boolean))]
    const { data: profiles } = userIds.length
      ? await supabase.from('profiles').select('id, username').in('id', userIds)
      : { data: [] as { id: string; username: string }[] }

    const profileMap = Object.fromEntries((profiles ?? []).map((p) => [p.id, p]))
    setMessages(messages.map((m) => ({ ...m, profiles: profileMap[m.user_id] })))
  }

  async function fetchArchives() {
    const { data } = await supabase
      .from('daily_archives')
      .select('*')
      .eq('channel_id', 'general')
      .order('archive_date', { ascending: false })
      .limit(7)
    if (data) setArchives(data)
  }

  async function sendMessage(e: React.FormEvent) {
    e.preventDefault()
    if (!newMessage.trim() || !user) return

    const { error } = await supabase.from('messages').insert({
      content: newMessage,
      user_id: user.id,
      channel_id: 'general',
    })

    if (error) {
      console.error('Failed to send message:', error)
      alert('Failed to send message. Please try again.')
      return
    }

    setNewMessage('')
  }

  async function signIn() {
    await supabase.auth.signInWithOAuth({
      provider: 'github',
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    })
  }

  async function signOut() {
    await supabase.auth.signOut()
    setUser(null)
  }

  if (loading) {
    return (
      <div className="h-screen flex items-center justify-center bg-cream text-earth">
        Loading...
      </div>
    )
  }

  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) {
    return (
      <div className="h-screen flex items-center justify-center bg-cream">
        <div className="text-center p-8 bg-sand-light rounded-xl shadow-sm max-w-md border border-clay-light">
          <h1 className="text-2xl font-bold mb-4 text-primary">Archivist</h1>
          <p className="text-umber mb-4">
            Set up your environment variables to get started:
          </p>
          <div className="text-left bg-secondary p-4 rounded-lg text-sm font-mono text-bark">
            <div>NEXT_PUBLIC_SUPABASE_URL=...</div>
            <div>NEXT_PUBLIC_SUPABASE_ANON_KEY=...</div>
            <div>OPENAI_API_KEY=...</div>
          </div>
          <p className="text-muted text-sm mt-4">
            See README.md for setup instructions
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex h-screen bg-cream">
      {/* Sidebar */}
      <div className="w-60 bg-secondary border-r border-clay flex flex-col">
        <div className="p-5 border-b border-clay font-semibold text-xl text-primary tracking-tight">
          Archivist
        </div>
        <div className="p-4 flex-1">
          <div className="text-xs uppercase text-muted mb-3 tracking-wide">Channels</div>
          <div className="px-4 py-2.5 rounded-[10px] bg-accent text-bark cursor-pointer text-sm">
            # general
          </div>
        </div>
        <div className="p-4 border-t border-clay">
          {user ? (
            <div>
              <div className="text-sm mb-2 text-umber">{user.email}</div>
              <button onClick={signOut} className="text-xs text-muted hover:text-earth">
                Sign out
              </button>
            </div>
          ) : (
            <button
              onClick={signIn}
              className="w-full py-2.5 bg-primary text-white rounded-lg hover:bg-[#B4725B] text-sm font-medium"
            >
              Sign in with GitHub
            </button>
          )}
        </div>
      </div>

      {/* Main */}
      <div className="flex-1 flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 bg-sand-light border-b border-clay-light flex justify-between items-center">
          <h1 className="text-lg font-semibold text-earth"># general</h1>
          <div className="flex gap-2">
            <button
              onClick={() => setView('chat')}
              className={`px-5 py-2 rounded-lg text-sm border ${
                view === 'chat'
                  ? 'bg-primary text-white border-primary'
                  : 'bg-transparent text-umber border-clay'
              }`}
            >
              Chat
            </button>
            <button
              onClick={() => setView('archive')}
              className={`px-5 py-2 rounded-lg text-sm border ${
                view === 'archive'
                  ? 'bg-primary text-white border-primary'
                  : 'bg-transparent text-umber border-clay'
              }`}
            >
              Archive
            </button>
          </div>
        </div>

        {/* Chat View */}
        {view === 'chat' && (
          <div className="flex-1 overflow-y-auto p-6 bg-cream">
            {messages.map((msg) => (
              <div key={msg.id} className="flex gap-3 mb-5">
                <div className="w-10 h-10 rounded-full bg-secondary flex items-center justify-center font-semibold text-sm text-primary flex-shrink-0">
                  {(msg.profiles?.username || 'U')[0].toUpperCase()}
                </div>
                <div>
                  <div className="flex gap-2 items-baseline mb-1">
                    <span className="font-semibold text-sm text-primary">
                      {msg.profiles?.username || 'User'}
                    </span>
                    <span className="text-xs text-muted">
                      {new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                  <div className="text-sm text-loam leading-relaxed">{msg.content}</div>
                </div>
              </div>
            ))}
            <div ref={messagesEndRef} />
          </div>
        )}

        {/* Archive View */}
        {view === 'archive' && (
          <div className="flex-1 overflow-y-auto p-6 bg-cream">
            {archives.length === 0 ? (
              <div className="text-center text-muted mt-10">
                No archives yet. Daily summaries will appear here.
              </div>
            ) : (
              archives.map((archive) => (
                <div key={archive.id} className="bg-sand-light rounded-xl p-5 mb-4 border border-clay-light">
                  <div className="text-xs text-muted mb-2">
                    {new Date(archive.archive_date).toLocaleDateString('en-US', {
                      weekday: 'long', month: 'long', day: 'numeric', year: 'numeric'
                    })}
                  </div>
                  <div className="font-semibold mb-3 text-earth">Daily Summary: #general</div>
                  <div className="text-sm mb-3 text-loam">{archive.summary}</div>
                  {archive.key_points && (
                    <ul className="text-sm space-y-1 mb-3 text-loam">
                      {archive.key_points.map((point, i) => (
                        <li key={i} className="flex gap-2">
                          <span className="text-primary font-bold">•</span>
                          <span>{point}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                  <div className="text-xs text-muted pt-3 border-t border-clay-light">
                    {archive.message_count} messages
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* Input */}
        {view === 'chat' && (
          <form onSubmit={sendMessage} className="p-4 bg-sand-light border-t border-clay-light">
            <div className="flex gap-3">
              <input
                type="text"
                value={newMessage}
                onChange={(e) => setNewMessage(e.target.value)}
                placeholder={user ? 'Message #general' : 'Sign in to send messages'}
                disabled={!user}
                className="flex-1 px-4 py-3 border border-clay rounded-[10px] text-sm bg-secondary text-loam focus:outline-none focus:border-primary disabled:opacity-50"
              />
              <button
                type="submit"
                disabled={!user}
                className="px-6 py-3 bg-primary text-white rounded-[10px] font-medium disabled:opacity-50 hover:bg-[#B4725B]"
              >
                Send
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}
