import { NextResponse } from 'next/server'
import Stripe from 'stripe'
import { serverLogger } from '@/app/lib/logger'

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: '2025-02-24.acacia',
})

function normalizeCurrency(value: unknown): 'myr' | 'usd' {
  const currency = String(value || 'myr').trim().toLowerCase()
  return currency === 'usd' ? 'usd' : 'myr'
}

export async function POST(request: Request) {
  try {
    const { serviceId, serviceType, title, price, currency } = await request.json()
    const selectedCurrency = normalizeCurrency(currency)
    const amount = Number(price)

    if (!Number.isFinite(amount) || amount <= 0) {
      return NextResponse.json({ error: 'Invalid price' }, { status: 400 })
    }

    const session = await stripe.checkout.sessions.create({
      payment_method_types: ['card'],
      line_items: [
        {
          price_data: {
            currency: selectedCurrency,
            product_data: {
              name: title,
              metadata: {
                serviceId,
                serviceType,
              },
            },
            unit_amount: Math.round(amount * 100),
          },
          quantity: 1,
        },
      ],
      mode: 'payment',
      success_url: `${process.env.NEXT_PUBLIC_URL}/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${process.env.NEXT_PUBLIC_URL}/services/${serviceType}/${serviceId}?canceled=true`,
      metadata: {
        serviceId,
        serviceType,
        title,
        currency: selectedCurrency,
      },
    })

    return NextResponse.json({ url: session.url })
  } catch (err: unknown) {
    serverLogger.error('Create checkout session error:', err)
    const message = err instanceof Error ? err.message : 'Failed to create checkout session'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
