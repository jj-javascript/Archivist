import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'Archivist',
  description: 'Internal communications platform with daily AI summaries',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
