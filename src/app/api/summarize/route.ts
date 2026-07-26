import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

export async function POST(request: NextRequest) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

  if (!supabaseUrl || !supabaseKey) {
    return NextResponse.json({ error: 'Server configuration error: missing Supabase credentials' }, { status: 500 })
  }

  const supabase = createClient(supabaseUrl, supabaseKey)
  try {
    const { channel_id = 'general', date } = await request.json()
    
    const targetDate = date || new Date().toISOString().split('T')[0]
    const startOfDay = `${targetDate}T00:00:00.000Z`
    const endOfDay = `${targetDate}T23:59:59.999Z`

    const { data: messages } = await supabase
      .from('messages')
      .select('content, created_at, profiles(username)')
      .eq('channel_id', channel_id)
      .gte('created_at', startOfDay)
      .lte('created_at', endOfDay)
      .order('created_at', { ascending: true })

    if (!messages || messages.length === 0) {
      return NextResponse.json({ error: 'No messages found for this date' }, { status: 404 })
    }

    const conversation = messages
      .map((m: any) => `${m.profiles?.username || 'User'}: ${m.content}`)
      .join('\n')

    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${process.env.OPENAI_API_KEY}`,
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        messages: [
          {
            role: 'system',
            content: `You are a helpful assistant that summarizes team chat conversations. 
            Create a concise summary and extract 3-5 key points. 
            Focus on decisions made, action items, and important information.
            Return JSON: { "summary": "...", "key_points": ["...", "..."] }`
          },
          { role: 'user', content: `Summarize this conversation:\n\n${conversation}` }
        ],
        response_format: { type: 'json_object' }
      }),
    })

    const aiResponse = await response.json()
    const result = JSON.parse(aiResponse.choices[0].message.content)

    const { error } = await supabase
      .from('daily_archives')
      .upsert({
        channel_id,
        archive_date: targetDate,
        summary: result.summary,
        key_points: result.key_points,
        message_count: messages.length,
      }, { onConflict: 'channel_id,archive_date' })

    if (error) throw error

    return NextResponse.json({ 
      success: true, 
      summary: result.summary, 
      key_points: result.key_points,
      message_count: messages.length 
    })
  } catch (error: any) {
    console.error('Summary error:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
