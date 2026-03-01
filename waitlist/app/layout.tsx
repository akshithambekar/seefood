import type { Metadata } from 'next'
import { Geist, Instrument_Serif } from 'next/font/google'
import './globals.css'

const geist = Geist({
  subsets: ['latin'],
  variable: '--font-geist',
})

const serif = Instrument_Serif({
  weight: '400',
  style: ['normal', 'italic'],
  subsets: ['latin'],
  variable: '--font-serif',
})

export const metadata: Metadata = {
  title: 'SeeFood — Join the Waitlist',
  description:
    'AI-powered food ordering that finds, orders, and pays for your meal automatically. Join the waitlist.',
  openGraph: {
    title: 'SeeFood — AI-Powered Food Ordering',
    description: 'Order food hands-free. AI finds it, orders it, pays for it. You just eat.',
    type: 'website',
  },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body
        className={`${geist.variable} ${serif.variable}`}
        style={{ fontFamily: 'var(--font-geist), system-ui, sans-serif', background: '#f9faf8', color: '#1a1a1a' }}
      >
        {children}
      </body>
    </html>
  )
}
