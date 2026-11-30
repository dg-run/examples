import { useCallback, useEffect, useRef, useState } from 'react'

type Status = 'idle' | 'starting' | 'scanning' | 'error'

interface Controls {
  stop(): void
}

function cameraError(e: unknown): string {
  const name = (e as { name?: string } | null)?.name
  switch (name) {
    case 'NotAllowedError':
    case 'SecurityError':
      return 'Camera permission was denied. Allow the camera in your browser settings, or type the code below.'
    case 'NotFoundError':
    case 'OverconstrainedError':
      return 'No usable camera was found on this device. Type the code below.'
    case 'NotReadableError':
      return 'The camera is busy in another app. Close it and try again, or type the code below.'
    case 'NotSupportedError':
      return 'This browser cannot open a camera for scanning. Type the code below.'
    default:
      return 'The camera could not start. Type the code below instead.'
  }
}

/**
 * Opens the rear camera and decodes barcodes and QR codes with @zxing/browser, which works in every modern browser
 * (the native BarcodeDetector API is not available on Safari/iOS). The camera stays open and keeps scanning; a code
 * is announced once until it leaves the frame. Camera access needs HTTPS or localhost; the marketplace always serves
 * apps over HTTPS.
 */
export function useScanner(onCode: (code: string) => void) {
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const controlsRef = useRef<Controls | null>(null)
  const startingRef = useRef(false)
  const aliveRef = useRef(true)
  const lastCodeRef = useRef('')
  const lastSeenRef = useRef(0)
  const onCodeRef = useRef(onCode)
  onCodeRef.current = onCode

  const [status, setStatus] = useState<Status>('idle')
  const [error, setError] = useState('')

  const stop = useCallback(() => {
    try {
      controlsRef.current?.stop()
    } catch {
      // the stream is already gone
    }
    controlsRef.current = null
    startingRef.current = false
    lastCodeRef.current = ''
    lastSeenRef.current = 0
    setStatus('idle')
  }, [])

  const start = useCallback(async () => {
    if (startingRef.current || controlsRef.current) return
    setError('')
    if (!navigator.mediaDevices?.getUserMedia) {
      setStatus('error')
      setError('Camera access is not available here. Open the app over HTTPS (or localhost), or type the code below.')
      return
    }
    const video = videoRef.current
    if (!video) return

    startingRef.current = true
    setStatus('starting')
    try {
      // The decoder is the largest dependency. The effect below preloads it; this await resolves from that cache.
      const [{ BrowserMultiFormatReader }, { DecodeHintType }] = await Promise.all([
        import('@zxing/browser'),
        import('@zxing/library'),
      ])
      if (!aliveRef.current) {
        startingRef.current = false
        return
      }
      lastCodeRef.current = ''
      lastSeenRef.current = 0
      // No POSSIBLE_FORMATS: MultiFormatReader tries every 1D and 2D format, including QR, Data Matrix and Aztec.
      // TRY_HARDER scans the whole frame and retries rotated images, which matters for codes held at an angle.
      const hints = new Map()
      hints.set(DecodeHintType.TRY_HARDER, true)
      const reader = new BrowserMultiFormatReader(hints, {
        delayBetweenScanAttempts: 200,
        delayBetweenScanSuccess: 300,
      })
      let fatal = false
      const onResult = (result: { getText(): string } | undefined, err?: unknown) => {
        if (fatal) return
        if (err) {
          const kind = (err as { getKind?: () => string }).getKind?.()
          // These three are the normal "no code in this frame" results; keep scanning.
          if (kind === 'NotFoundException' || kind === 'ChecksumException' || kind === 'FormatException') return
          fatal = true
          try {
            controlsRef.current?.stop()
          } catch {
            // the stream is already gone
          }
          controlsRef.current = null
          startingRef.current = false
          setStatus('error')
          setError('The camera is running, but the video frames could not be read. Try again, or type the code below.')
          return
        }
        if (!result) return
        const text = result.getText().trim()
        if (!text) return
        const now = Date.now()
        // Keep the camera open: announce a code once, then again only after it has been out of view for a moment.
        if (text === lastCodeRef.current && now - lastSeenRef.current < 1500) {
          lastSeenRef.current = now
          return
        }
        lastCodeRef.current = text
        lastSeenRef.current = now
        onCodeRef.current(text)
      }
      // Ask for more than the default 640x480: small or curved barcodes need the extra pixels.
      let controls
      try {
        controls = await reader.decodeFromConstraints(
          {
            video: {
              facingMode: { ideal: 'environment' },
              width: { ideal: 1280 },
              height: { ideal: 720 },
            },
          },
          video,
          onResult,
        )
      } catch (e) {
        // A picky browser may reject the resolution or the rear-camera preference; any camera is better than none.
        if ((e as { name?: string } | null)?.name !== 'OverconstrainedError') throw e
        controls = await reader.decodeFromConstraints({ video: true }, video, onResult)
      }
      if (!aliveRef.current) {
        controls.stop()
        return
      }
      if (fatal) {
        controls.stop()
        controlsRef.current = null
        startingRef.current = false
        return
      }
      controlsRef.current = controls
      startingRef.current = false
      setStatus('scanning')
    } catch (e) {
      if (!aliveRef.current) return
      controlsRef.current = null
      startingRef.current = false
      setStatus('error')
      setError(cameraError(e))
    }
  }, [])

  useEffect(() => {
    aliveRef.current = true
    return () => {
      aliveRef.current = false
      startingRef.current = false
      try {
        controlsRef.current?.stop()
      } catch {
        // the page is going away
      }
      controlsRef.current = null
    }
  }, [])

  useEffect(() => {
    // Warm the decoder chunk while the scan tab is open: a cold download must not delay the first camera start.
    void Promise.all([import('@zxing/browser'), import('@zxing/library')]).catch(() => {})
  }, [])

  return { videoRef, status, error, start, stop }
}
