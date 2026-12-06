import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

function pickBestEnglishVoice(voices) {
  if (!Array.isArray(voices) || voices.length === 0) return null

  const englishVoices = voices.filter(
    (v) => v.lang && v.lang.toLowerCase().startsWith('en')
  )
  const pool = englishVoices.length > 0 ? englishVoices : voices

  const scored = pool.map((voice) => {
    const name = (voice.name || '').toLowerCase()
    const lang = (voice.lang || '').toLowerCase()
    let score = 0

    if (lang === 'en-us' || lang === 'en_us') score += 30
    else if (lang === 'en-gb' || lang === 'en_gb') score += 25
    else if (lang.startsWith('en')) score += 15

    if (name.includes('natural')) score += 40
    if (name.includes('google us english') || name.includes('google uk english'))
      score += 35
    if (
      name.includes('aria') ||
      name.includes('jenny') ||
      name.includes('guy') ||
      name.includes('samantha') ||
      name.includes('daniel')
    )
      score += 25
    if (voice.default) score += 10
    if (name.includes('zira') || name.includes('david')) score += 8

    return { voice, score }
  })

  scored.sort((a, b) => b.score - a.score)
  return scored[0]?.voice || null
}

export function useSpeechSynthesis() {
  const isSupported =
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof window.SpeechSynthesisUtterance !== 'undefined'

  const [voices, setVoices] = useState(() =>
    isSupported ? window.speechSynthesis.getVoices() : []
  )
  const [isSpeaking, setIsSpeaking] = useState(false)
  const [speechNotice, setSpeechNotice] = useState('')
  const utteranceRef = useRef(null)
  const activeIdRef = useRef(0)

  useEffect(() => {
    if (!isSupported) return
    const synth = window.speechSynthesis

    const refreshVoices = () => {
      const available = synth.getVoices()
      if (available.length > 0) {
        setVoices(available)
      }
    }

    refreshVoices()
    synth.addEventListener?.('voiceschanged', refreshVoices)
    return () => {
      synth.removeEventListener?.('voiceschanged', refreshVoices)
    }
  }, [isSupported])

  const selectedVoice = pickBestEnglishVoice(voices)

  const stop = useCallback(() => {
    activeIdRef.current += 1
    if (isSupported) {
      window.speechSynthesis.cancel()
    }
    utteranceRef.current = null
    setIsSpeaking(false)
  }, [isSupported])

  const speak = useCallback(
    (text) => {
      const cleaned = (text || '').trim()
      if (!cleaned) return false
      if (!isSupported) {
        setSpeechNotice(
          'Text-to-speech is not supported in this browser. Please read the question above.'
        )
        return false
      }

      const synth = window.speechSynthesis
      const speakId = activeIdRef.current + 1
      activeIdRef.current = speakId
      setSpeechNotice('')

      synth.cancel()

      const utterance = new window.SpeechSynthesisUtterance(cleaned)
      const voice = pickBestEnglishVoice(synth.getVoices())
      if (voice) {
        utterance.voice = voice
        utterance.lang = voice.lang || 'en-US'
      } else {
        utterance.lang = 'en-US'
      }
      utterance.rate = 0.98
      utterance.pitch = 1.0

      utterance.onstart = () => {
        if (activeIdRef.current === speakId) {
          setIsSpeaking(true)
        }
      }
      utterance.onend = () => {
        if (activeIdRef.current === speakId) {
          utteranceRef.current = null
          setIsSpeaking(false)
        }
      }
      utterance.onerror = (event) => {
        if (activeIdRef.current !== speakId) return
        utteranceRef.current = null
        setIsSpeaking(false)
        const errCode = event?.error || ''
        if (errCode === 'not-allowed') {
          setSpeechNotice(
            'Browser autoplay prevented automatic question audio. Click "Replay Question" to hear it aloud.'
          )
        } else if (errCode && errCode !== 'canceled' && errCode !== 'interrupted') {
          setSpeechNotice(
            'Question audio playback encountered an issue. You can click "Replay Question" or read the question text.'
          )
        }
      }

      utteranceRef.current = utterance
      try {
        synth.speak(utterance)
        return true
      } catch {
        setIsSpeaking(false)
        setSpeechNotice(
          'Could not start audio playback. Click "Replay Question" to try again.'
        )
        return false
      }
    },
    [isSupported]
  )

  useEffect(() => {
    return () => {
      activeIdRef.current += 1
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel()
      }
    }
  }, [])

  const clearSpeechNotice = useCallback(() => setSpeechNotice(''), [])

  return useMemo(
    () => ({
      isSupported,
      isSpeaking,
      selectedVoiceName: selectedVoice?.name || 'Default English',
      speechNotice,
      clearSpeechNotice,
      speak,
      stop,
    }),
    [
      isSupported,
      isSpeaking,
      selectedVoice?.name,
      speechNotice,
      clearSpeechNotice,
      speak,
      stop,
    ]
  )
}
