import { Button } from '@/components/ui/button'

// Temporary scaffold page. Replaced by the real landing page in P-1.1.
export function HomePlaceholder() {
  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col justify-center gap-6 px-4">
      <p className="text-sm font-medium text-accent">Landed</p>
      <h1 className="text-4xl font-semibold sm:text-5xl">Land, then build credit.</h1>
      <p className="text-muted-foreground">
        The money and credit starter for newcomers to Canada.
      </p>
      <div>
        <Button>Get started</Button>
      </div>
    </main>
  )
}
