"use client"

import { useAuth } from '@/hooks/use-auth'
import { ProfileForm } from '@/components/profile/profile-form'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card'
import { User, Settings, Shield, Bell, Key, CreditCard, ChevronRight } from 'lucide-react'
import { Skeleton } from '@/components/ui/skeleton'
import { Header } from '@/components/header'
import { Separator } from '@/components/ui/separator'
import { cn } from '@/lib/utils'

export default function ProfilePage() {
  const { user, profile, loading } = useAuth()

  if (loading) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <main className="container max-w-7xl mx-auto py-10 px-4">
          <div className="space-y-8">
            <div className="flex flex-col gap-2">
              <Skeleton className="h-10 w-48" />
              <Skeleton className="h-4 w-72" />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-[240px_1fr] gap-8">
              <div className="space-y-2">
                {[1, 2, 3, 4, 5].map((i) => (
                  <Skeleton key={i} className="h-10 w-full" />
                ))}
              </div>
              <Skeleton className="h-[400px] w-full" />
            </div>
          </div>
        </main>
      </div>
    )
  }

  const sidebarItems = [
    { id: 'profile', label: 'My Profile', icon: User, active: true },
    { id: 'security', label: 'Security', icon: Key },
    { id: 'notifications', label: 'Notifications', icon: Bell },
    { id: 'preferences', label: 'Preferences', icon: Settings },
  ]

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="container max-w-7xl mx-auto py-10 px-4">
        <div className="space-y-8">
          {/* Page Header */}
          <div className="flex flex-col gap-1.5">
            <h1 className="text-3xl font-bold tracking-tight">Account Settings</h1>
            <p className="text-muted-foreground">Manage your account settings and preferences.</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-[240px_1fr] gap-8">
            {/* Sidebar Navigation */}
            <aside className="space-y-1">
              {sidebarItems.map((item) => (
                <button
                  key={item.id}
                  className={cn(
                    "w-full flex items-center justify-between px-3 py-2 text-sm font-medium rounded-md transition-colors",
                    item.active 
                      ? "bg-primary/10 text-primary" 
                      : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  )}
                >
                  <div className="flex items-center gap-3">
                    <item.icon className="h-4 w-4" />
                    {item.label}
                  </div>
                  {item.active && <ChevronRight className="h-4 w-4" />}
                </button>
              ))}
            </aside>

            {/* Main Content Area */}
            <section className="space-y-6">
              {/* Profile Card */}
              <div className="bg-card rounded-xl border border-border shadow-sm overflow-hidden">
                <div className="p-1 px-4 bg-gradient-to-r from-primary/10 via-primary/5 to-transparent border-b">
                  <div className="flex items-center gap-2 h-10">
                    <Shield className="h-4 w-4 text-primary" />
                    <span className="text-xs font-semibold text-primary uppercase tracking-wider">
                      {profile?.role || 'Member'} Account
                    </span>
                  </div>
                </div>
                <div className="p-6 sm:p-8">
                  <ProfileForm />
                </div>
              </div>
            </section>
          </div>
        </div>
      </main>
    </div>
  )
}
