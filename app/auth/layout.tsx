import { AuthShell } from "./_components/auth-shell"

export default function AuthLayout({ children }: LayoutProps<"/auth">) {
  return <AuthShell>{children}</AuthShell>
}
