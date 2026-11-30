import { AuthForm } from '@/components/auth-form'

export default function LoginPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="w-full max-w-md space-y-6 rounded-lg border p-8 shadow-sm bg-card">
        <div className="text-center space-y-2">
          <h1 className="text-2xl font-bold tracking-tight">Welcome</h1>
          <p className="text-sm text-muted-foreground">
            Sign in or create an account to get started
          </p>
        </div>

        <AuthForm />
      </div>
    </div>
  )
}
