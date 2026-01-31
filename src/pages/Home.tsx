import { useState, useEffect, useRef } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import {
  MessageSquare,
  Plus,
  Settings,
  Send,
  Loader2,
  User,
  Bot,
  Search,
  Clock
} from 'lucide-react'
import { callAIAgent } from '@/utils/aiAgent'
import type { NormalizedAgentResponse } from '@/utils/aiAgent'

// Agent ID from workflow
const AGENT_ID = '697d7befd36f070193f5cc42'

// TypeScript interfaces matching ACTUAL response schema
interface SupportAgentResult {
  answer: string
  sources: any[]
  confidence: number
  follow_up_suggestions: string[]
}

interface SupportAgentResponse extends NormalizedAgentResponse {
  result: SupportAgentResult
}

interface Message {
  id: string
  role: 'user' | 'agent'
  content: string
  timestamp: Date
  confidence?: number
  sources?: any[]
  suggestions?: string[]
}

interface Conversation {
  id: string
  title: string
  lastMessage: string
  timestamp: Date
  messages: Message[]
}

// Suggested questions for welcome state
const SUGGESTED_QUESTIONS = [
  "How do I reset my password?",
  "What are your business hours?",
  "How can I contact support?",
  "Tell me about your pricing plans"
]

// Generate unique ID
function generateId() {
  return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
}

// Format timestamp
function formatTimestamp(date: Date): string {
  const now = new Date()
  const diff = now.getTime() - date.getTime()
  const minutes = Math.floor(diff / 60000)
  const hours = Math.floor(diff / 3600000)
  const days = Math.floor(diff / 86400000)

  if (minutes < 1) return 'Just now'
  if (minutes < 60) return `${minutes}m ago`
  if (hours < 24) return `${hours}h ago`
  if (days < 7) return `${days}d ago`
  return date.toLocaleDateString()
}

// ConversationItem component
function ConversationItem({
  conversation,
  isActive,
  onClick
}: {
  conversation: Conversation
  isActive: boolean
  onClick: () => void
}) {
  return (
    <div
      onClick={onClick}
      className={`p-3 cursor-pointer transition-colors border-l-2 ${
        isActive
          ? 'bg-blue-50 border-blue-500'
          : 'hover:bg-gray-50 border-transparent'
      }`}
    >
      <div className="flex items-start gap-2">
        <MessageSquare className="h-4 w-4 text-gray-400 mt-1 flex-shrink-0" />
        <div className="flex-1 min-w-0">
          <div className="text-sm font-medium text-gray-900 truncate">
            {conversation.title}
          </div>
          <div className="text-xs text-gray-500 truncate mt-1">
            {conversation.lastMessage}
          </div>
          <div className="flex items-center gap-1 mt-1">
            <Clock className="h-3 w-3 text-gray-400" />
            <span className="text-xs text-gray-400">
              {formatTimestamp(conversation.timestamp)}
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}

// MessageBubble component
function MessageBubble({ message }: { message: Message }) {
  const isUser = message.role === 'user'

  return (
    <div className={`flex gap-3 ${isUser ? 'flex-row-reverse' : 'flex-row'}`}>
      <Avatar className={`h-8 w-8 flex-shrink-0 ${isUser ? 'bg-blue-500' : 'bg-gray-200'}`}>
        <AvatarFallback>
          {isUser ? (
            <User className="h-4 w-4 text-white" />
          ) : (
            <Bot className="h-4 w-4 text-gray-600" />
          )}
        </AvatarFallback>
      </Avatar>

      <div className={`flex flex-col max-w-[70%] ${isUser ? 'items-end' : 'items-start'}`}>
        <div
          className={`px-4 py-2 rounded-2xl ${
            isUser
              ? 'bg-blue-500 text-white rounded-tr-sm'
              : 'bg-white border border-gray-200 text-gray-900 rounded-tl-sm'
          }`}
        >
          <div className="text-sm whitespace-pre-wrap">{message.content}</div>
        </div>

        <div className="flex items-center gap-2 mt-1 px-1">
          <span className="text-xs text-gray-400">
            {formatTimestamp(message.timestamp)}
          </span>
          {!isUser && message.confidence !== undefined && message.confidence < 0.7 && (
            <Badge variant="outline" className="text-xs py-0">
              Low confidence
            </Badge>
          )}
        </div>

        {!isUser && message.sources && message.sources.length > 0 && (
          <div className="mt-2 text-xs text-gray-500 bg-gray-50 px-3 py-2 rounded-lg">
            <div className="font-medium mb-1">Sources:</div>
            <div>{message.sources.length} reference(s) found</div>
          </div>
        )}

        {!isUser && message.suggestions && message.suggestions.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-2">
            {message.suggestions.map((suggestion, idx) => (
              <div
                key={idx}
                className="text-xs bg-blue-50 text-blue-700 px-3 py-1.5 rounded-full border border-blue-200"
              >
                {suggestion}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

// TypingIndicator component
function TypingIndicator() {
  return (
    <div className="flex gap-3">
      <Avatar className="h-8 w-8 flex-shrink-0 bg-gray-200">
        <AvatarFallback>
          <Bot className="h-4 w-4 text-gray-600" />
        </AvatarFallback>
      </Avatar>
      <div className="bg-white border border-gray-200 px-4 py-3 rounded-2xl rounded-tl-sm">
        <div className="flex gap-1">
          <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
          <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
          <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
        </div>
      </div>
    </div>
  )
}

// WelcomeScreen component
function WelcomeScreen({ onSuggestionClick }: { onSuggestionClick: (question: string) => void }) {
  return (
    <div className="flex-1 flex items-center justify-center p-8">
      <div className="max-w-2xl w-full text-center">
        <div className="inline-flex items-center justify-center w-16 h-16 bg-blue-500 rounded-full mb-6">
          <MessageSquare className="h-8 w-8 text-white" />
        </div>
        <h2 className="text-3xl font-bold text-gray-900 mb-2">
          Welcome to Customer Support
        </h2>
        <p className="text-gray-600 mb-8">
          How can we help you today? Ask a question or choose from our suggestions below.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {SUGGESTED_QUESTIONS.map((question, idx) => (
            <button
              key={idx}
              onClick={() => onSuggestionClick(question)}
              className="px-6 py-4 bg-white border-2 border-gray-200 rounded-xl hover:border-blue-500 hover:bg-blue-50 transition-all text-left group"
            >
              <div className="flex items-start gap-3">
                <MessageSquare className="h-5 w-5 text-gray-400 group-hover:text-blue-500 mt-0.5 flex-shrink-0" />
                <span className="text-sm text-gray-700 group-hover:text-blue-700">
                  {question}
                </span>
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

// Main Home component
export default function Home() {
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null)
  const [inputValue, setInputValue] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  // Load conversations from localStorage on mount
  useEffect(() => {
    const stored = localStorage.getItem('support-conversations')
    if (stored) {
      try {
        const parsed = JSON.parse(stored)
        const restored = parsed.map((conv: any) => ({
          ...conv,
          timestamp: new Date(conv.timestamp),
          messages: conv.messages.map((msg: any) => ({
            ...msg,
            timestamp: new Date(msg.timestamp)
          }))
        }))
        setConversations(restored)
      } catch (error) {
        console.error('Failed to load conversations:', error)
      }
    }
  }, [])

  // Save conversations to localStorage whenever they change
  useEffect(() => {
    if (conversations.length > 0) {
      localStorage.setItem('support-conversations', JSON.stringify(conversations))
    }
  }, [conversations])

  // Auto-scroll to bottom when messages change
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [conversations, activeConversationId, isLoading])

  const activeConversation = conversations.find(c => c.id === activeConversationId)

  const createNewChat = () => {
    const newConv: Conversation = {
      id: generateId(),
      title: 'New Conversation',
      lastMessage: '',
      timestamp: new Date(),
      messages: []
    }
    setConversations(prev => [newConv, ...prev])
    setActiveConversationId(newConv.id)
  }

  const sendMessage = async (text: string) => {
    if (!text.trim()) return

    const messageText = text.trim()
    setInputValue('')

    // Create or get active conversation
    let convId = activeConversationId
    if (!convId) {
      const newConv: Conversation = {
        id: generateId(),
        title: messageText.substring(0, 50),
        lastMessage: messageText,
        timestamp: new Date(),
        messages: []
      }
      setConversations(prev => [newConv, ...prev])
      convId = newConv.id
      setActiveConversationId(convId)
    }

    // Add user message
    const userMessage: Message = {
      id: generateId(),
      role: 'user',
      content: messageText,
      timestamp: new Date()
    }

    setConversations(prev =>
      prev.map(conv =>
        conv.id === convId
          ? {
              ...conv,
              messages: [...conv.messages, userMessage],
              lastMessage: messageText,
              timestamp: new Date()
            }
          : conv
      )
    )

    // Call AI agent
    setIsLoading(true)
    try {
      const result = await callAIAgent(messageText, AGENT_ID)

      if (result.success && result.response) {
        const agentResponse = result.response as SupportAgentResponse

        // Extract answer from result
        const answerText = agentResponse.result?.answer ||
                          agentResponse.message ||
                          'I apologize, but I could not generate a response.'

        const agentMessage: Message = {
          id: generateId(),
          role: 'agent',
          content: answerText,
          timestamp: new Date(),
          confidence: agentResponse.result?.confidence,
          sources: agentResponse.result?.sources,
          suggestions: agentResponse.result?.follow_up_suggestions
        }

        setConversations(prev =>
          prev.map(conv =>
            conv.id === convId
              ? {
                  ...conv,
                  messages: [...conv.messages, agentMessage],
                  lastMessage: answerText.substring(0, 50),
                  timestamp: new Date()
                }
              : conv
          )
        )
      } else {
        // Error handling
        const errorMessage: Message = {
          id: generateId(),
          role: 'agent',
          content: 'Sorry, I encountered an error processing your request. Please try again.',
          timestamp: new Date()
        }

        setConversations(prev =>
          prev.map(conv =>
            conv.id === convId
              ? {
                  ...conv,
                  messages: [...conv.messages, errorMessage],
                  lastMessage: 'Error',
                  timestamp: new Date()
                }
              : conv
          )
        )
      }
    } catch (error) {
      console.error('Error calling agent:', error)

      const errorMessage: Message = {
        id: generateId(),
        role: 'agent',
        content: 'Sorry, I encountered a network error. Please check your connection and try again.',
        timestamp: new Date()
      }

      setConversations(prev =>
        prev.map(conv =>
          conv.id === convId
            ? {
                ...conv,
                messages: [...conv.messages, errorMessage],
                lastMessage: 'Network error',
                timestamp: new Date()
              }
            : conv
        )
      )
    } finally {
      setIsLoading(false)
    }
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    sendMessage(inputValue)
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      sendMessage(inputValue)
    }
  }

  const handleSuggestionClick = (question: string) => {
    setInputValue(question)
    setTimeout(() => {
      sendMessage(question)
    }, 100)
  }

  const filteredConversations = conversations.filter(conv =>
    conv.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    conv.lastMessage.toLowerCase().includes(searchQuery.toLowerCase())
  )

  return (
    <div className="h-screen flex bg-gray-50">
      {/* Sidebar - Conversation History */}
      <div className="w-80 bg-white border-r border-gray-200 flex flex-col">
        {/* Sidebar Header */}
        <div className="p-4 border-b border-gray-200">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <MessageSquare className="h-6 w-6 text-blue-500" />
              <h1 className="text-lg font-bold text-gray-900">Support</h1>
            </div>
            <Button
              size="sm"
              onClick={createNewChat}
              className="bg-blue-500 hover:bg-blue-600"
            >
              <Plus className="h-4 w-4" />
            </Button>
          </div>

          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
            <Input
              type="text"
              placeholder="Search conversations..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 bg-gray-50 border-gray-200"
            />
          </div>
        </div>

        {/* Conversations List */}
        <ScrollArea className="flex-1">
          {filteredConversations.length === 0 ? (
            <div className="p-8 text-center">
              <MessageSquare className="h-12 w-12 text-gray-300 mx-auto mb-2" />
              <p className="text-sm text-gray-500">
                {searchQuery ? 'No conversations found' : 'No conversations yet'}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-gray-100">
              {filteredConversations.map(conv => (
                <ConversationItem
                  key={conv.id}
                  conversation={conv}
                  isActive={conv.id === activeConversationId}
                  onClick={() => setActiveConversationId(conv.id)}
                />
              ))}
            </div>
          )}
        </ScrollArea>
      </div>

      {/* Main Chat Area */}
      <div className="flex-1 flex flex-col">
        {/* Header */}
        <div className="h-16 bg-white border-b border-gray-200 px-6 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-blue-600 rounded-lg flex items-center justify-center">
              <Bot className="h-6 w-6 text-white" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-gray-900">Customer Support Agent</h2>
              <p className="text-xs text-gray-500">Always here to help</p>
            </div>
          </div>

          <Button variant="ghost" size="icon">
            <Settings className="h-5 w-5 text-gray-600" />
          </Button>
        </div>

        {/* Messages Area */}
        {!activeConversation || activeConversation.messages.length === 0 ? (
          <WelcomeScreen onSuggestionClick={handleSuggestionClick} />
        ) : (
          <ScrollArea className="flex-1 p-6">
            <div className="max-w-4xl mx-auto space-y-6">
              {activeConversation.messages.map(message => (
                <MessageBubble key={message.id} message={message} />
              ))}

              {isLoading && <TypingIndicator />}

              <div ref={messagesEndRef} />
            </div>
          </ScrollArea>
        )}

        {/* Input Area */}
        <div className="bg-white border-t border-gray-200 p-4">
          <form onSubmit={handleSubmit} className="max-w-4xl mx-auto">
            <div className="flex items-end gap-3">
              <div className="flex-1 relative">
                <textarea
                  ref={textareaRef}
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="Ask your question..."
                  disabled={isLoading}
                  rows={1}
                  className="w-full px-4 py-3 pr-12 border border-gray-300 rounded-xl resize-none focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:bg-gray-50 disabled:cursor-not-allowed"
                  style={{
                    minHeight: '48px',
                    maxHeight: '120px',
                    height: 'auto'
                  }}
                  onInput={(e) => {
                    const target = e.target as HTMLTextAreaElement
                    target.style.height = 'auto'
                    target.style.height = target.scrollHeight + 'px'
                  }}
                />
              </div>

              <Button
                type="submit"
                disabled={!inputValue.trim() || isLoading}
                className="h-12 w-12 flex-shrink-0 bg-blue-500 hover:bg-blue-600 disabled:opacity-50"
              >
                {isLoading ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : (
                  <Send className="h-5 w-5" />
                )}
              </Button>
            </div>

            <p className="text-xs text-gray-500 mt-2 text-center">
              Press Enter to send, Shift+Enter for new line
            </p>
          </form>
        </div>
      </div>
    </div>
  )
}
