'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter, usePathname } from 'next/navigation'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Sheet, SheetContent, SheetTrigger } from '@/components/ui/sheet'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { useAuth } from '@/hooks/use-auth'
import {
  LayoutDashboard, Building2, Users, ClipboardCheck,
  FileText, UserPlus, Star, Settings, Menu, Moon, Sun,
  LogOut, ChevronLeft, Shield, Mic, BarChart3,
} from 'lucide-react'
import { useTheme } from 'next-themes'

// NOTE: Meetings, Spaces, and Recordings have been removed
const sidebarItems = [
  { name: 'Dashboard', href: '/shura', icon: LayoutDashboard },
  { name: 'Mosque Visits', href: '/shura/visits', icon: ClipboardCheck, badge: '3' },
  { name: 'Lectures', href: '/shura/lectures', icon: Mic },
  { name: 'Registrations', href: '/shura/registrations', icon: FileText, badge: '4' },
  { name: 'Assessments', href: '/shura/assessments', icon: Star },
  { name: 'Imam Appointments', href: '/shura/imam-appointments', icon: UserPlus, badge: '2' },
  { name: 'Shura Members', href: '/shura/members', icon: Users },
  { name: 'Mosques', href: '/shura/mosques', icon: Building2 },
  { name: 'Reports', href: '/shura/reports', icon: BarChart3 },
  { name: 'Settings', href: '/shura/settings', icon: Settings },
]

function SidebarContent({ pathname }: { pathname: string }) {
  const { theme, setTheme } = useTheme()
  const { profile, signOut } = useAuth()
  const router = useRouter()

  async function handleSignOut() {
    await signOut()
    router.push('/sign-in')
  }

  const initials = profile?.full_name
    ?.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2) ?? '?'

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center gap-2 border-b border-sidebar-border px-6">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-sidebar-primary/20">
          <Shield className="h-5 w-5 text-sidebar-primary" />
        </div>
        <div className="flex flex-col">
          <span className="font-semibold text-sm">Shura Council</span>
          <span className="text-xs text-sidebar-foreground/60">Management Panel</span>
        </div>
      </div>

      <ScrollArea className="flex-1 px-3 py-4">
        <nav className="space-y-1">
          {sidebarItems.map((item) => {
            const isActive = pathname === item.href ||
              (item.href !== '/shura' && pathname.startsWith(item.href))
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  'flex items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-sidebar-accent text-sidebar-accent-foreground'
                    : 'text-sidebar-foreground/70 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground'
                )}
              >
                <span className="flex items-center gap-3">
                  <item.icon className="h-5 w-5" />
                  {item.name}
                </span>
                {item.badge && (
                  <Badge variant="secondary" className="h-5 px-1.5 text-xs">
                    {item.badge}
                  </Badge>
                )}
              </Link>
            )
          })}
        </nav>
      </ScrollArea>

      <div className="border-t border-sidebar-border p-4 space-y-2">
        {profile && (
          <div className="flex items-center gap-2 px-2 py-1.5 mb-2">
            <Avatar className="h-7 w-7">
              <AvatarFallback className="text-xs bg-sidebar-accent">{initials}</AvatarFallback>
            </Avatar>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-medium truncate">{profile.full_name}</p>
              <p className="text-xs text-sidebar-foreground/50 capitalize">{profile.role}</p>
            </div>
          </div>
        )}

        <Button
          variant="ghost" size="sm"
          className="w-full justify-start text-sidebar-foreground/70 hover:text-sidebar-foreground hover:bg-sidebar-accent/50"
          onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
        >
          {theme === 'dark' ? <Sun className="mr-2 h-4 w-4" /> : <Moon className="mr-2 h-4 w-4" />}
          {theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
        </Button>
        <Link href="/">
          <Button variant="ghost" size="sm" className="w-full justify-start text-sidebar-foreground/70 hover:text-sidebar-foreground hover:bg-sidebar-accent/50">
            <ChevronLeft className="mr-2 h-4 w-4" />Back to Site
          </Button>
        </Link>
        <Button
          variant="ghost" size="sm"
          className="w-full justify-start text-destructive hover:text-destructive hover:bg-destructive/10"
          onClick={handleSignOut}
        >
          <LogOut className="mr-2 h-4 w-4" />Sign Out
        </Button>
      </div>
    </div>
  )
}

export default function ShuraLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const [sidebarOpen, setSidebarOpen] = useState(false)

  return (
    <div className="flex min-h-screen bg-background">
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-sidebar text-sidebar-foreground">
        <SidebarContent pathname={pathname} />
      </aside>
      <Sheet open={sidebarOpen} onOpenChange={setSidebarOpen}>
        <SheetContent side="left" className="w-64 p-0 bg-sidebar text-sidebar-foreground">
          <SidebarContent pathname={pathname} />
        </SheetContent>
      </Sheet>
      <div className="flex-1 lg:pl-64">
        <header className="sticky top-0 z-40 flex h-16 items-center gap-4 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 px-4 lg:hidden">
          <Sheet open={sidebarOpen} onOpenChange={setSidebarOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon">
                <Menu className="h-5 w-5" />
              </Button>
            </SheetTrigger>
          </Sheet>
          <div className="flex items-center gap-2">
            <Shield className="h-5 w-5 text-primary" />
            <span className="font-semibold">Shura Council</span>
          </div>
        </header>
        <main className="flex-1">{children}</main>
      </div>
    </div>
  )
}
