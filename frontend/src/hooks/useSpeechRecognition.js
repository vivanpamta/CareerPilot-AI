import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

function getSpeechRecognitionConstructor() {
  if (typeof window === 'undefined') return null
  return window.SpeechRecognition || window.webkitSpeechRecognition || null
}

function mapRecognitionError(code) {
  switch (code) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'Microphone permission was denied. Allow microphone access in your browser settings or type your answer below.'
    case 'audio-capture':
      return 'No microphone was detected or it is busy in another application. Check your mic or type your answer below.'
    case 'no-speech':
      return 'No speech was detected during listening. Click the microphone to speak again, or type your response below.'
    case 'network':
      return 'Browser speech recognition needs an active connection to the browser speech service. Check connectivity or use typing below.'
    case 'aborted':
      return ''
    default:
      return 'Speech recognition paused unexpectedly. You can resume speaking or edit/type your response below.'
  }
}

export function useSpeechRecognition() {
  const SpeechRecognitionAPI = getSpeechRecognitionConstructor()
  const isSupported = Boolean(SpeechRecognitionAPI)

  const [isListening, setIsListening] = useState(false)
  const [interimTranscript, setInterimTranscript] = useState('')
  const [error, setError] = useState('')
  const [elapsedSeconds, setElapsedSeconds] = useState(0)

  const recognitionRef = useRef(null)
  const baseTextRef = useRef('')
  const sessionFinalRef = useRef('')
  const timerRef = useRef(null)

  const stopTimer = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current)
      timerRef.current = null
    }
  }, [])

  const stopListening = useCallback(() => {
    stopTimer()
    setInterimTranscript('')
    const rec = recognitionRef.current
    if (rec) {
      try {
        rec.stop()
      } catch {
        // Ignore stop errors if already stopped
      }
    }
    setIsListening(false)
  }, [stopTimer])

  const abortListening = useCallback(() => {
    stopTimer()
    setInterimTranscript('')
    const rec = recognitionRef.current
    if (rec) {
      recognitionRef.current = null
      try {
        rec.onresult = null
        rec.onerror = null
        rec.onend = null
        rec.abort()
      } catch {
        // Ignore abort errors
      }
    }
    setIsListening(false)
  }, [stopTimer])

  const startListening = useCallback(
    (currentAnswerText, onCommitTranscript) => {
      const API = getSpeechRecognitionConstructor()
      if (!API) {
        setError(
          'Speech recognition is not supported in this browser. Please type your answer below.'
        )
        return false
      }

      abortListening()
      setError('')
      setInterimTranscript('')
      setElapsedSeconds(0)

      baseTextRef.current = (currentAnswerText || '').trim()
      sessionFinalRef.current = ''

      const recognition = new API()
      recognition.lang = 'en-US'
      recognition.continuous = true
      recognition.interimResults = true
      recognition.maxAlternatives = 1

      recognition.onresult = (event) => {
        let interim = ''
        let newlyFinalized = false

        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const result = event.results[i]
          const transcript = result[0]?.transcript || ''
          if (result.isFinal) {
            const trimmed = transcript.trim()
            if (trimmed) {
              sessionFinalRef.current = sessionFinalRef.current
                ? `${sessionFinalRef.current} ${trimmed}`
                : trimmed
              newlyFinalized = true
            }
          } else {
            interim += transcript
          }
        }

        setInterimTranscript(interim.trim())

        if (newlyFinalized && typeof onCommitTranscript === 'function') {
          const combined = [baseTextRef.current, sessionFinalRef.current]
            .filter(Boolean)
            .join(' ')
          onCommitTranscript(combined)
        }
      }

      recognition.onerror = (event) => {
        const message = mapRecognitionError(event?.error)
        if (message) {
          setError(message)
        }
        stopTimer()
        setInterimTranscript('')
        setIsListening(false)
      }

      recognition.onend = () => {
        stopTimer()
        setInterimTranscript('')
        setIsListening(false)
        if (recognitionRef.current === recognition) {
          recognitionRef.current = null
        }
      }

      recognitionRef.current = recognition
      try {
        recognition.start()
        setIsListening(true)
        timerRef.current = setInterval(() => {
          setElapsedSeconds((prev) => prev + 1)
        }, 1000)
        return true
      } catch {
        setError(
          'Unable to start microphone listening. Please verify microphone permissions or type your answer.'
        )
        setIsListening(false)
        recognitionRef.current = null
        return false
      }
    },
    [abortListening, stopTimer]
  )

  useEffect(() => {
    return () => {
      abortListening()
    }
  }, [abortListening])

  const clearError = useCallback(() => setError(''), [])

  return useMemo(
    () => ({
      isSupported,
      isListening,
      interimTranscript,
      elapsedSeconds,
      error,
      clearError,
      startListening,
      stopListening,
      abortListening,
    }),
    [
      isSupported,
      isListening,
      interimTranscript,
      elapsedSeconds,
      error,
      clearError,
      startListening,
      stopListening,
      abortListening,
    ]
  )
}
