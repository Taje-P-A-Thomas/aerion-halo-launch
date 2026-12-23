'use client'

import { useEffect, useRef, useState } from 'react'

// Optional PayPal checkout (sandbox). It only exists when the public client ID
// is set in the environment; without it the site books exactly as before.
const CLIENT_ID = process.env.NEXT_PUBLIC_PAYPAL_CLIENT_ID || ''
export const paypalEnabled = CLIENT_ID.trim().length > 0

/* eslint-disable @typescript-eslint/no-explicit-any */
declare global {
  interface Window {
    paypal?: any
  }
}

let sdk: Promise<any> | null = null

function loadSdk(): Promise<any> {
  if (typeof window === 'undefined') return Promise.reject(new Error('no window'))
  if (window.paypal) return Promise.resolve(window.paypal)
  if (!sdk) {
    sdk = new Promise((resolve, reject) => {
      const s = document.createElement('script')
      s.src = `https://www.paypal.com/sdk/js?client-id=${encodeURIComponent(CLIENT_ID)}&currency=USD&intent=capture`
      s.async = true
      s.dataset.paypalSdk = 'aerion-halo'
      s.onload = () => (window.paypal ? resolve(window.paypal) : reject(new Error('PayPal SDK missing')))
      s.onerror = () => reject(new Error('PayPal SDK failed to load'))
      document.head.appendChild(s)
    }).catch((e) => {
      sdk = null
      document.querySelector('script[data-paypal-sdk]')?.remove()
      throw e
    })
  }
  return sdk
}

type Props = {
  amount: number // whole US dollars
  description: string
  // Runs before the order is created; return false to stop (e.g. sold out).
  beforeCreate?: () => Promise<boolean>
  // Runs after a completed capture with the PayPal order id.
  onPaid: (orderId: string) => Promise<void> | void
  onError?: () => void
  onCancel?: () => void
  loadingText: string
  failedText: string
}

export default function PayPalButtons({ amount, description, beforeCreate, onPaid, onError, onCancel, loadingText, failedText }: Props) {
  const box = useRef<HTMLDivElement>(null)
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading')
  const cb = useRef({ amount, description, beforeCreate, onPaid, onError, onCancel })
  cb.current = { amount, description, beforeCreate, onPaid, onError, onCancel }

  useEffect(() => {
    let buttons: any = null
    let alive = true
    let stopped = false
    loadSdk()
      .then((paypal) => {
        if (!alive || !box.current) return
        buttons = paypal.Buttons({
          style: { shape: 'pill', layout: 'vertical', label: 'pay', height: 48, color: 'white' },
          createOrder: async (_data: unknown, actions: any) => {
            stopped = false
            const go = cb.current.beforeCreate ? await cb.current.beforeCreate() : true
            if (!go) {
              stopped = true
              throw new Error('stopped')
            }
            return actions.order.create({
              intent: 'CAPTURE',
              purchase_units: [{ description: cb.current.description.slice(0, 127), amount: { currency_code: 'USD', value: cb.current.amount.toFixed(2) } }],
            })
          },
          onApprove: async (_data: unknown, actions: any) => {
            const details = await actions.order.capture()
            if (details?.status !== 'COMPLETED' || typeof details.id !== 'string') throw new Error('Capture not completed')
            await cb.current.onPaid(details.id)
          },
          onCancel: () => cb.current.onCancel?.(),
          onError: () => {
            if (!stopped) cb.current.onError?.()
          },
        })
        return buttons.render(box.current).then(() => alive && setStatus('ready'))
      })
      .catch(() => alive && setStatus('failed'))
    return () => {
      alive = false
      try {
        buttons?.close?.()
      } catch {}
    }
  }, [])

  return (
    <div>
      {status === 'loading' && <p className="py-3 text-sm text-haze" role="status">{loadingText}</p>}
      {status === 'failed' && <p className="rounded-2xl border border-rose-400/30 bg-rose-500/10 p-3 text-sm text-rose-200">{failedText}</p>}
      <div ref={box} id="paypal-buttons" className="paypal-buttons" data-testid="paypal-buttons" />
    </div>
  )
}
