import "./globals.css";

export const metadata = {
  title: 'TypeForge - AI Based Text Skill Enhancer',
  description: 'An AI-powered typing and text refinement platform',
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
